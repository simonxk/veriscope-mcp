#!/usr/bin/env node
'use strict';

/**
 * veriscope-verify.js
 * ===================
 * VeriScope v3.0 Zero-Dependency, Zero-DB, Zero-Network Offline Proof Verifier (.veriproof.json).
 * Uses ONLY Node.js built-ins (node:crypto, node:fs, node:path, node:process) and an embedded
 * RFC 8785 JCS canonicalizer.
 *
 * Security Invariant (Anti-Self-Signed Spoofing):
 * - Pins official VeriScope root Ed25519 public key(s) matching .well-known/veriscope-keys.json.
 * - By default (without --pubkey or --allow-unpinned), rejects any bundle whose public_key_hex
 *   is not in the pinned official root key set with Exit Code 3 (UNPINNED_SELF_SIGNED_KEY),
 *   even if the bundle is mathematically self-consistent under its own embedded public_key_hex.
 *
 * Unified Exit Code Contract (100% identical to Python veriscope_verify.py):
 *   0 = VERIFIED_PASS
 *   1 = CRYPTO_OR_INTEGRITY_FAIL
 *   2 = POLICY_THRESHOLD_FAIL
 *   3 = UNTRUSTED_KEY_FAIL (UNPINNED_SELF_SIGNED_KEY)
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const process = require('node:process');

const VERIPROOF_SCHEMA_VERSION = 'veriproof/3.0';

const PINNED_OFFICIAL_ROOT_KEYS = [
  {
    key_id: 'veriscope-ed25519-v2-2026',
    algorithm: 'Ed25519',
    public_key_hex: 'be55d985d725ec36594b32ed9d81226fcdb8be12a6da02fbdf231c3aa38f1f93',
    fingerprint_sha256: 'aa87d0cff6aa7f8fad101f2441f911070bb6f80ff361873e442422e430f73363',
    status: 'ACTIVE',
  },
];

const EXIT_VERIFIED_PASS = 0;
const EXIT_CRYPTO_OR_INTEGRITY_FAIL = 1;
const EXIT_POLICY_THRESHOLD_FAIL = 2;
const EXIT_UNTRUSTED_KEY_FAIL = 3;

const VALID_OWRV_STATES = new Set([
  'VERIFIED_ALL_CANON',
  'VERIFIED_WITH_EXTERNAL_AXIOMS',
  'FLAGGED_FIDELITY_DRIFT',
  'REJECTED_HARD_VETO',
]);

const SHA256_HEX_RE = /^[0-9a-f]{64}$/;
const SIG_VSK_RE = /^vsk_sig:[0-9a-f]{128}$/;
const VIRTUAL_CANON_PATH_RE = /^\/api\/cyclopedia\/canons\/(?:TW_RARE|WORLD_CANON)_[A-Za-z0-9_\-]+$/;
const N3_TAIL_RE = /^[0-9a-f]{16}:\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

const SEC11_WIN_DRIVE_RE = /(?<![A-Za-z0-9_])[A-Za-z]:(?:\/|\\)/;
const SEC11_UNIX_HOME_RE = /(?<![A-Za-z0-9_])\/(?:Users|home)\/[^\s"'<>|]+/;
const SEC11_SENSITIVE_KW_RE = /(?:\bzlib\b|\bz-lib\b|\bpilimi\b|\bsushulou\b|台图特藏|臺圖特藏|G18\s*(?:台湾|臺灣)(?:图书馆|圖書館))/i;

const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

// ── RFC 8785 JCS (JSON Canonicalization Scheme) ──────────────────────────────

function jcsEscapeString(str) {
  let out = '"';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const code = str.charCodeAt(i);
    if (ch === '"') out += '\\"';
    else if (ch === '\\') out += '\\\\';
    else if (ch === '\b') out += '\\b';
    else if (ch === '\f') out += '\\f';
    else if (ch === '\n') out += '\\n';
    else if (ch === '\r') out += '\\r';
    else if (ch === '\t') out += '\\t';
    else if (code < 0x20) out += '\\u' + code.toString(16).padStart(4, '0');
    else out += ch;
  }
  out += '"';
  return out;
}

function jcsCanonicalize(value) {
  if (value === null) return 'null';
  const t = typeof value;
  if (t === 'boolean') return value ? 'true' : 'false';
  if (t === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error(`RFC 8785 JCS forbids non-finite number: ${value}`);
    }
    if (Object.is(value, -0) || value === 0) return '0';
    return String(value);
  }
  if (t === 'string') return jcsEscapeString(value);
  if (Array.isArray(value)) {
    return '[' + value.map((item) => jcsCanonicalize(item)).join(',') + ']';
  }
  if (t === 'object') {
    // RFC 8785 §3.2.3: JS default Array.prototype.sort compares UTF-16 code units.
    const keys = Object.keys(value)
      .filter((k) => value[k] !== undefined)
      .sort();
    const parts = keys.map((k) => `${jcsEscapeString(k)}:${jcsCanonicalize(value[k])}`);
    return '{' + parts.join(',') + '}';
  }
  throw new Error(`Unsupported type for RFC 8785 JCS: ${t}`);
}

function sha256Hex(bufOrStr) {
  return crypto.createHash('sha256').update(bufOrStr).digest('hex');
}

function ed25519Verify(pubHex, messageBuf, signatureStr) {
  if (typeof pubHex !== 'string' || !SHA256_HEX_RE.test(pubHex.toLowerCase())) {
    return false;
  }
  if (typeof signatureStr !== 'string' || !SIG_VSK_RE.test(signatureStr)) {
    return false;
  }
  const sigHex = signatureStr.slice('vsk_sig:'.length);
  try {
    const spkiDer = Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(pubHex, 'hex')]);
    const keyObj = crypto.createPublicKey({ key: spkiDer, format: 'der', type: 'spki' });
    return crypto.verify(null, messageBuf, keyObj, Buffer.from(sigHex, 'hex'));
  } catch {
    return false;
  }
}

function loadExplicitPubkeys(pubkeySpec) {
  const spec = String(pubkeySpec || '').trim();
  if (!spec) return [];
  if (SHA256_HEX_RE.test(spec.toLowerCase())) {
    return [spec.toLowerCase()];
  }
  if (!fs.existsSync(spec) || !fs.statSync(spec).isFile()) {
    throw new Error(`Explicit --pubkey is neither a 64-hex Ed25519 key nor an existing file: ${spec}`);
  }
  const data = JSON.parse(fs.readFileSync(spec, 'utf8'));
  const revoked = new Set(
    (Array.isArray(data.revoked_keys) ? data.revoked_keys : []).map((x) =>
      String(x && typeof x === 'object' ? x.public_key_hex : x).trim().toLowerCase()
    )
  );
  const found = [];
  for (const section of ['keys', 'trust_anchors']) {
    const arr = Array.isArray(data[section]) ? data[section] : [];
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      if (String(item.status || 'ACTIVE').toUpperCase() === 'REVOKED') continue;
      const hx = String(item.public_key_hex || '').trim().toLowerCase();
      if (SHA256_HEX_RE.test(hx) && !revoked.has(hx) && !found.includes(hx)) {
        found.push(hx);
      }
    }
  }
  if (found.length === 0 && typeof data.public_key_hex === 'string') {
    const hx = data.public_key_hex.trim().toLowerCase();
    if (SHA256_HEX_RE.test(hx)) found.push(hx);
  }
  if (found.length === 0) {
    throw new Error(`No valid Ed25519 public_key_hex found in ${spec}`);
  }
  return found;
}

function checkSec11(bundle, rawJsonText) {
  const leaks = [];
  if (bundle && typeof bundle === 'object' && Array.isArray(bundle.verified_canons)) {
    for (let i = 0; i < bundle.verified_canons.length; i++) {
      const vc = bundle.verified_canons[i];
      if (!vc || typeof vc !== 'object') continue;
      const vpath = vc.virtual_canon_path;
      if (vpath !== null && vpath !== undefined) {
        if (typeof vpath !== 'string' || !VIRTUAL_CANON_PATH_RE.test(vpath)) {
          leaks.push(`invalid_virtual_canon_path[${i}]`);
        }
      }
    }
  }

  let canonicalView = '';
  try {
    canonicalView = jcsCanonicalize(bundle);
  } catch {
    canonicalView = '';
  }

  for (const view of [rawJsonText, canonicalView]) {
    if (!view) continue;
    const mWin = SEC11_WIN_DRIVE_RE.exec(view);
    if (mWin) leaks.push(`win_drive_path:${view.slice(mWin.index, mWin.index + 18)}`);
    const mUnix = SEC11_UNIX_HOME_RE.exec(view);
    if (mUnix) leaks.push(`unix_home_path:${mUnix[0].slice(0, 24)}`);
    const mKw = SEC11_SENSITIVE_KW_RE.exec(view);
    if (mKw) leaks.push(`sensitive_keyword:${mKw[0]}`);
    if (leaks.length > 0) break;
  }

  return { ok: leaks.length === 0, leaks };
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function validateSchema(bundle) {
  const errs = [];
  if (!isPlainObject(bundle)) {
    return { ok: false, errs: ['bundle root must be a JSON object'] };
  }
  if (bundle.schema_version !== VERIPROOF_SCHEMA_VERSION) {
    errs.push(`schema_version must be '${VERIPROOF_SCHEMA_VERSION}'`);
  }
  const requiredKeys = [
    'schema_version',
    'generated_at_utc',
    'doc_sha256',
    'signing_key_id',
    'public_key_hex',
    'owrv_verdict',
    'verified_canons',
    'external_unattested_axioms',
    'hard_vetoes',
    'concept_fidelity_audit',
    'premise_dependency_manifest',
    'bundle_jcs_sha256',
    'bundle_jcs_signature',
  ];
  for (const k of requiredKeys) {
    if (!(k in bundle)) errs.push(`missing required field: ${k}`);
  }
  for (const hk of ['doc_sha256', 'public_key_hex', 'bundle_jcs_sha256']) {
    const val = bundle[hk];
    if (typeof val !== 'string' || !SHA256_HEX_RE.test(val.toLowerCase())) {
      errs.push(`${hk} must be a 64-char hex string`);
    }
  }
  if (typeof bundle.bundle_jcs_signature !== 'string' || !SIG_VSK_RE.test(bundle.bundle_jcs_signature)) {
    errs.push('bundle_jcs_signature must match vsk_sig:<128-hex>');
  }

  const owrv = bundle.owrv_verdict;
  if (!isPlainObject(owrv)) {
    errs.push('owrv_verdict must be an object');
  } else {
    if (!VALID_OWRV_STATES.has(owrv.state)) {
      errs.push(`owrv_verdict.state invalid: ${owrv.state}`);
    }
    for (const nk of [
      'verified_in_canon_count',
      'external_unattested_count',
      'distorted_drift_count',
      'hard_veto_count',
    ]) {
      if (!Number.isInteger(owrv[nk]) || owrv[nk] < 0) {
        errs.push(`owrv_verdict.${nk} must be a non-negative integer`);
      }
    }
    if (
      typeof owrv.grounding_coverage_ratio !== 'number' ||
      !Number.isFinite(owrv.grounding_coverage_ratio) ||
      owrv.grounding_coverage_ratio < 0 ||
      owrv.grounding_coverage_ratio > 1
    ) {
      errs.push('owrv_verdict.grounding_coverage_ratio must be in [0.0, 1.0]');
    }
  }

  if (!Array.isArray(bundle.verified_canons)) errs.push('verified_canons must be a list');
  if (!Array.isArray(bundle.external_unattested_axioms)) errs.push('external_unattested_axioms must be a list');
  if (!Array.isArray(bundle.hard_vetoes)) errs.push('hard_vetoes must be a list');

  const cfa = bundle.concept_fidelity_audit;
  if (!isPlainObject(cfa) || !Array.isArray(cfa.findings)) {
    errs.push('concept_fidelity_audit must be an object with findings list');
  }

  const pdm = bundle.premise_dependency_manifest;
  if (!isPlainObject(pdm)) {
    errs.push('premise_dependency_manifest must be an object');
  } else {
    if (!Array.isArray(pdm.premise_nodes)) {
      errs.push('premise_dependency_manifest.premise_nodes must be a list');
    } else {
      for (let i = 0; i < pdm.premise_nodes.length; i++) {
        const node = pdm.premise_nodes[i];
        if (!isPlainObject(node)) {
          errs.push(`premise_nodes[${i}] must be an object`);
          continue;
        }
        if (!Array.isArray(node.scholars_list) || !node.scholars_list.every((s) => typeof s === 'string')) {
          errs.push(`premise_nodes[${i}].scholars_list must be List[str]`);
        }
      }
    }
    if (!Array.isArray(pdm.cross_tradition_tension_pairs)) {
      errs.push('premise_dependency_manifest.cross_tradition_tension_pairs must be a list');
    }
    if (!Array.isArray(pdm.unattested_external_dependencies)) {
      errs.push('premise_dependency_manifest.unattested_external_dependencies must be a list');
    }
    if (!isPlainObject(pdm.reflexive_tradeoff_check)) {
      errs.push('premise_dependency_manifest.reflexive_tradeoff_check must be an object');
    }
    if (typeof pdm.manifest_sha256 !== 'string' || !SHA256_HEX_RE.test(pdm.manifest_sha256.toLowerCase())) {
      errs.push('premise_dependency_manifest.manifest_sha256 must be 64-hex');
    }
  }

  return { ok: errs.length === 0, errs };
}

function verifyN3Binding(signedMessage, signatureStr, expectedConceptId, expectedCanonSha, expectedDocSha, trustedPubHex) {
  const prefix = 'VERISCOPE_ATTESTATION:v2:';
  if (typeof signedMessage !== 'string' || !signedMessage.startsWith(prefix)) {
    return { ok: false, reason: 'malformed_n3_prefix' };
  }
  const rest = signedMessage.slice(prefix.length);
  const colonIdx = rest.indexOf(':');
  if (colonIdx <= 0) {
    return { ok: false, reason: 'missing_kid' };
  }
  const afterKid = rest.slice(colonIdx + 1);
  const expectedBodyPrefix = `${expectedConceptId}:${expectedCanonSha.toLowerCase()}:${expectedDocSha.toLowerCase()}:`;
  if (!afterKid.startsWith(expectedBodyPrefix)) {
    return { ok: false, reason: 'n3_parameter_binding_mismatch' };
  }
  const tail = afterKid.slice(expectedBodyPrefix.length);
  if (!N3_TAIL_RE.test(tail)) {
    return { ok: false, reason: 'malformed_n3_tail' };
  }
  if (!ed25519Verify(trustedPubHex, Buffer.from(signedMessage, 'utf8'), signatureStr)) {
    return { ok: false, reason: 'n3_ed25519_signature_invalid' };
  }
  return { ok: true, reason: 'ok' };
}

function computeReplayStepHash(prevStepHash, stepIndex, toolName, paramsSanitizedJson, resultSummaryJson) {
  const payload = `${prevStepHash}|${stepIndex}|${toolName}|${paramsSanitizedJson}|${resultSummaryJson}`;
  return sha256Hex(Buffer.from(payload, 'utf8'));
}

function verifyReplayTrace(replayTrace, expectedSessionId, trustedPubHex) {
  if (replayTrace === null || replayTrace === undefined) {
    return { ok: null, errs: [] };
  }
  const errs = [];
  if (!isPlainObject(replayTrace)) {
    return { ok: false, errs: ['replay_trace must be an object or null'] };
  }
  const sid = String(replayTrace.session_id || expectedSessionId || '').trim();
  const steps = replayTrace.steps;
  const finalTreeHash = String(replayTrace.final_tree_hash || '').toLowerCase();
  if (!Array.isArray(steps) || !SHA256_HEX_RE.test(finalTreeHash)) {
    return { ok: false, errs: ['replay_trace missing valid steps list or 64-hex final_tree_hash'] };
  }

  let expectedPrev = '0'.repeat(64);
  for (let pos = 1; pos <= steps.length; pos++) {
    const st = steps[pos - 1];
    if (!isPlainObject(st)) {
      errs.push(`replay_trace.steps[${pos - 1}] must be an object`);
      continue;
    }
    const idx = st.step_index;
    const toolName = String(st.tool_name || '');
    const prevH = String(st.prev_step_hash || '').toLowerCase();
    const stepH = String(st.step_hash || '').toLowerCase();
    const pJson = st.params_sanitized_json;
    const rJson = st.result_summary_json;
    if (idx !== pos) {
      errs.push(`replay step_index non-monotonic at pos ${pos}: got ${idx}`);
    }
    if (prevH !== expectedPrev) {
      errs.push(`replay step ${idx}: prev_step_hash mismatch`);
    }
    if (typeof pJson !== 'string' || typeof rJson !== 'string') {
      errs.push(`replay step ${idx}: missing params_sanitized_json or result_summary_json`);
    } else {
      const recomputed = computeReplayStepHash(prevH, idx, toolName, pJson, rJson);
      if (recomputed !== stepH) {
        errs.push(`replay step ${idx}: step_hash mismatch`);
      }
    }
    expectedPrev = stepH;
  }

  if (steps.length > 0 && finalTreeHash !== expectedPrev) {
    errs.push('replay_trace.final_tree_hash mismatch with final step_hash');
  }

  const sessSig = replayTrace.session_signature;
  if (sessSig !== null && sessSig !== undefined) {
    if (!isPlainObject(sessSig) || !trustedPubHex) {
      errs.push('replay_trace.session_signature invalid or no trusted pubkey');
    } else {
      const sigRes = verifyN3Binding(
        String(sessSig.signed_message || ''),
        String(sessSig.signature || ''),
        `REPLAY:${sid}`,
        finalTreeHash,
        finalTreeHash,
        trustedPubHex
      );
      if (!sigRes.ok) {
        errs.push(`replay_trace.session_signature failed: ${sigRes.reason}`);
      }
    }
  }

  return { ok: errs.length === 0, errs };
}

function verifyProofBundleFile(bundlePath, options = {}) {
  const {
    docPath = null,
    pubkeySpec = null,
    allowUnpinned = false,
    minCoverage = null,
    failOnDrift = false,
  } = options;

  const errors = [];
  const warnings = [];

  if (!bundlePath || !fs.existsSync(bundlePath) || !fs.statSync(bundlePath).isFile()) {
    return {
      exitCode: EXIT_CRYPTO_OR_INTEGRITY_FAIL,
      report: {
        verified: false,
        exit_code: EXIT_CRYPTO_OR_INTEGRITY_FAIL,
        verdict_code: 'CRYPTO_OR_INTEGRITY_FAIL',
        trust_status: 'BUNDLE_FILE_NOT_FOUND',
        key_trust_source: 'none',
        checks: {},
        errors: [`Bundle file not found: ${bundlePath}`],
        warnings: [],
      },
    };
  }

  let rawText;
  let bundle;
  try {
    rawText = fs.readFileSync(bundlePath, 'utf8');
    bundle = JSON.parse(rawText);
  } catch (err) {
    return {
      exitCode: EXIT_CRYPTO_OR_INTEGRITY_FAIL,
      report: {
        verified: false,
        exit_code: EXIT_CRYPTO_OR_INTEGRITY_FAIL,
        verdict_code: 'CRYPTO_OR_INTEGRITY_FAIL',
        trust_status: 'INVALID_JSON',
        key_trust_source: 'none',
        checks: { schema_valid: false },
        errors: [`Failed to parse bundle JSON: ${err.message}`],
        warnings: [],
      },
    };
  }

  // Check 1: Schema validation
  const schemaRes = validateSchema(bundle);
  const schemaOk = schemaRes.ok;
  errors.push(...schemaRes.errs);

  // Check 7a: Sec11 host leak scan
  const sec11Res = isPlainObject(bundle) ? checkSec11(bundle, rawText) : { ok: false, leaks: ['not_object'] };
  const sec11Ok = sec11Res.ok;
  if (!sec11Ok) {
    errors.push(`Sec11 leak detected: ${JSON.stringify(sec11Res.leaks.slice(0, 5))}`);
  }

  // Check 2: Key trust pinning (Anti-Self-Signed Spoofing)
  const bundlePubHex = isPlainObject(bundle) ? String(bundle.public_key_hex || '').trim().toLowerCase() : '';
  let trustedPubHex = null;
  let keyPinnedTrusted = false;
  let keyTrustSource = 'pinned_official_root';
  let trustStatus = 'UNPINNED_SELF_SIGNED_KEY';

  if (pubkeySpec) {
    keyTrustSource = 'explicit_cli_pubkey';
    try {
      const explicitKeys = loadExplicitPubkeys(pubkeySpec);
      if (explicitKeys.includes(bundlePubHex)) {
        keyPinnedTrusted = true;
        trustedPubHex = bundlePubHex;
        trustStatus = 'TRUSTED_EXPLICIT_PUBKEY';
      } else {
        keyPinnedTrusted = false;
        trustStatus = 'UNPINNED_SELF_SIGNED_KEY';
        errors.push('Bundle public_key_hex does not match explicit --pubkey');
      }
    } catch (err) {
      keyPinnedTrusted = false;
      trustStatus = 'UNPINNED_SELF_SIGNED_KEY';
      errors.push(err.message);
    }
  } else if (allowUnpinned) {
    keyTrustSource = 'unpinned_bundle_key_unsafe';
    if (SHA256_HEX_RE.test(bundlePubHex)) {
      keyPinnedTrusted = true;
      trustedPubHex = bundlePubHex;
      trustStatus = 'UNPINNED_DEBUG_OVERRIDE';
      warnings.push(
        'SECURITY WARNING: --allow-unpinned enabled; trusting unpinned bundle public_key_hex (unsafe for production).'
      );
    } else {
      keyPinnedTrusted = false;
      trustStatus = 'UNPINNED_SELF_SIGNED_KEY';
      errors.push('Bundle public_key_hex invalid even under --allow-unpinned');
    }
  } else {
    keyTrustSource = 'pinned_official_root';
    const pinnedSet = new Set(
      PINNED_OFFICIAL_ROOT_KEYS.filter((k) => k.status !== 'REVOKED').map((k) => k.public_key_hex.toLowerCase())
    );
    if (pinnedSet.has(bundlePubHex)) {
      keyPinnedTrusted = true;
      trustedPubHex = bundlePubHex;
      trustStatus = 'TRUSTED_PINNED_OFFICIAL_ROOT';
    } else {
      keyPinnedTrusted = false;
      trustStatus = 'UNPINNED_SELF_SIGNED_KEY';
      errors.push(
        'UNPINNED_SELF_SIGNED_KEY: bundle public_key_hex is not in pinned official VeriScope root keys.'
      );
    }
  }

  // Check 3: RFC 8785 JCS + Ed25519 signature + manifest_sha256
  let jcsSigOk = false;
  if (schemaOk && trustedPubHex) {
    const stripped = {};
    for (const [k, v] of Object.entries(bundle)) {
      if (k !== 'bundle_jcs_sha256' && k !== 'bundle_jcs_signature') {
        stripped[k] = v;
      }
    }
    const jcsBytes = Buffer.from(jcsCanonicalize(stripped), 'utf8');
    const recalcSha = sha256Hex(jcsBytes);
    const storedSha = String(bundle.bundle_jcs_sha256 || '').toLowerCase();
    const storedSig = String(bundle.bundle_jcs_signature || '');
    const shaMatch = recalcSha === storedSha;
    const sigMatch = ed25519Verify(trustedPubHex, jcsBytes, storedSig);

    const pdm = bundle.premise_dependency_manifest || {};
    const pdmBody = {};
    for (const [k, v] of Object.entries(pdm)) {
      if (k !== 'manifest_sha256') pdmBody[k] = v;
    }
    const pdmShaMatch =
      sha256Hex(Buffer.from(jcsCanonicalize(pdmBody), 'utf8')) === String(pdm.manifest_sha256 || '').toLowerCase();

    if (!shaMatch) errors.push('bundle_jcs_sha256 mismatch');
    if (!sigMatch) errors.push('bundle_jcs_signature Ed25519 verification failed');
    if (!pdmShaMatch) errors.push('premise_dependency_manifest.manifest_sha256 mismatch');
    jcsSigOk = shaMatch && sigMatch && pdmShaMatch;
  }

  // Check 4: N-3 receipts binding & Ed25519 signature
  let n3AllOk = false;
  if (schemaOk && trustedPubHex) {
    const docSha = String(bundle.doc_sha256 || '').toLowerCase();
    const vcanons = Array.isArray(bundle.verified_canons) ? bundle.verified_canons : [];
    const n3Errs = [];
    for (let i = 0; i < vcanons.length; i++) {
      const vc = vcanons[i];
      if (!isPlainObject(vc)) {
        n3Errs.push(`verified_canons[${i}] not an object`);
        continue;
      }
      const eid = String(vc.entry_id || '');
      const cSha = String(vc.canon_sha256 || '').toLowerCase();
      const att = vc.n3_attestation;
      if (!SHA256_HEX_RE.test(cSha) || !isPlainObject(att)) {
        n3Errs.push(`verified_canons[${i}] missing valid canon_sha256 or n3_attestation`);
        continue;
      }
      const resN3 = verifyN3Binding(
        String(att.signed_message || ''),
        String(att.signature || ''),
        eid,
        cSha,
        docSha,
        trustedPubHex
      );
      if (!resN3.ok) {
        n3Errs.push(`verified_canons[${i}] (${eid}): ${resN3.reason}`);
      }
    }
    errors.push(...n3Errs);
    n3AllOk = n3Errs.length === 0;
  }

  // Check 5: Replay hash chain & session signature
  const replayRes = verifyReplayTrace(
    isPlainObject(bundle) ? bundle.replay_trace : null,
    isPlainObject(bundle) ? bundle.session_id : null,
    trustedPubHex
  );
  const replayOk = replayRes.ok;
  errors.push(...replayRes.errs);

  // Check 6: Document UTF-8 SHA-256 match
  let docMatched = null;
  if (docPath !== null && docPath !== undefined) {
    if (!fs.existsSync(docPath) || !fs.statSync(docPath).isFile()) {
      docMatched = false;
      errors.push(`Document file not found: ${docPath}`);
    } else {
      const actualDocSha = sha256Hex(fs.readFileSync(docPath));
      const expectedDocSha = isPlainObject(bundle) ? String(bundle.doc_sha256 || '').toLowerCase() : '';
      docMatched = actualDocSha === expectedDocSha;
      if (!docMatched) {
        errors.push(`doc_sha256 mismatch: expected ${expectedDocSha}, got ${actualDocSha}`);
      }
    }
  }

  // Check 7b: Epistemic policy
  const owrv = isPlainObject(bundle) && isPlainObject(bundle.owrv_verdict) ? bundle.owrv_verdict : {};
  const hardVetoCnt = Number.isInteger(owrv.hard_veto_count) ? owrv.hard_veto_count : 0;
  const distortedCnt = Number.isInteger(owrv.distorted_drift_count) ? owrv.distorted_drift_count : 0;
  const covRatio = typeof owrv.grounding_coverage_ratio === 'number' ? owrv.grounding_coverage_ratio : 0.0;

  let policyThresholdFailed = false;
  if (minCoverage !== null && minCoverage !== undefined && covRatio < Number(minCoverage)) {
    policyThresholdFailed = true;
    errors.push(`grounding_coverage_ratio ${covRatio.toFixed(4)} below --min-coverage ${Number(minCoverage).toFixed(4)}`);
  }
  if (failOnDrift && distortedCnt > 0) {
    policyThresholdFailed = true;
    errors.push(`distorted_drift_count=${distortedCnt} blocked by --fail-on-drift`);
  }
  if (hardVetoCnt > 0) {
    errors.push(`hard_veto_count=${hardVetoCnt} > 0`);
  }

  const epistemicPolicyPassed = hardVetoCnt === 0 && !policyThresholdFailed;

  const checks = {
    schema_valid: Boolean(schemaOk),
    key_pinned_trusted: Boolean(keyPinnedTrusted),
    jcs_ed25519_signature_valid: Boolean(jcsSigOk),
    n3_receipts_all_valid: Boolean(n3AllOk),
    replay_hash_chain_valid: replayOk,
    doc_sha256_matched: docMatched,
    sec11_host_leak_free: Boolean(sec11Ok),
    epistemic_policy_passed: Boolean(epistemicPolicyPassed),
  };

  let exitCode;
  let verdictCode;
  if (!schemaOk || !sec11Ok) {
    exitCode = EXIT_CRYPTO_OR_INTEGRITY_FAIL;
    verdictCode = 'CRYPTO_OR_INTEGRITY_FAIL';
  } else if (!keyPinnedTrusted) {
    exitCode = EXIT_UNTRUSTED_KEY_FAIL;
    verdictCode = 'UNTRUSTED_KEY_FAIL';
  } else if (!jcsSigOk || !n3AllOk || replayOk === false || docMatched === false || hardVetoCnt > 0) {
    exitCode = EXIT_CRYPTO_OR_INTEGRITY_FAIL;
    verdictCode = 'CRYPTO_OR_INTEGRITY_FAIL';
  } else if (policyThresholdFailed) {
    exitCode = EXIT_POLICY_THRESHOLD_FAIL;
    verdictCode = 'POLICY_THRESHOLD_FAIL';
  } else {
    exitCode = EXIT_VERIFIED_PASS;
    verdictCode = 'VERIFIED_PASS';
  }

  const report = {
    verified: exitCode === EXIT_VERIFIED_PASS,
    exit_code: exitCode,
    verdict_code: verdictCode,
    trust_status: trustStatus,
    key_trust_source: keyTrustSource,
    schema_version: isPlainObject(bundle) ? bundle.schema_version || null : null,
    signing_key_id: isPlainObject(bundle) ? bundle.signing_key_id || null : null,
    owrv_state: owrv.state || null,
    grounding_coverage_ratio: covRatio,
    verified_canons_count: isPlainObject(bundle) && Array.isArray(bundle.verified_canons) ? bundle.verified_canons.length : 0,
    checks,
    errors,
    warnings,
  };

  return { exitCode, report };
}

function parseCliArgs(argv) {
  const opts = {
    bundlePath: null,
    docPath: null,
    pubkeySpec: null,
    allowUnpinned: false,
    minCoverage: null,
    failOnDrift: false,
    jsonOutput: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      opts.help = true;
    } else if (arg === '--doc') {
      opts.docPath = argv[++i];
    } else if (arg.startsWith('--doc=')) {
      opts.docPath = arg.slice('--doc='.length);
    } else if (arg === '--pubkey') {
      opts.pubkeySpec = argv[++i];
    } else if (arg.startsWith('--pubkey=')) {
      opts.pubkeySpec = arg.slice('--pubkey='.length);
    } else if (arg === '--allow-unpinned') {
      opts.allowUnpinned = true;
    } else if (arg === '--min-coverage') {
      opts.minCoverage = parseFloat(argv[++i]);
    } else if (arg.startsWith('--min-coverage=')) {
      opts.minCoverage = parseFloat(arg.slice('--min-coverage='.length));
    } else if (arg === '--fail-on-drift') {
      opts.failOnDrift = true;
    } else if (arg === '--json') {
      opts.jsonOutput = true;
    } else if (!arg.startsWith('-') && opts.bundlePath === null) {
      opts.bundlePath = arg;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return opts;
}

function printUsage() {
  console.log(
    'Usage: veriscope-verify <bundle.veriproof.json> [--doc <article.md>] ' +
      '[--pubkey <veriscope-keys.json|hex>] [--allow-unpinned] [--min-coverage <0.0..1.0>] ' +
      '[--fail-on-drift] [--json]'
  );
}

if (require.main === module) {
  let opts;
  try {
    opts = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}`);
    printUsage();
    process.exit(EXIT_CRYPTO_OR_INTEGRITY_FAIL);
  }
  if (opts.help || !opts.bundlePath) {
    printUsage();
    process.exit(opts.help ? 0 : EXIT_CRYPTO_OR_INTEGRITY_FAIL);
  }
  const { exitCode, report } = verifyProofBundleFile(opts.bundlePath, opts);
  if (opts.jsonOutput) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    const tag = report.verified ? 'PASS' : 'FAIL';
    console.log(`[veriscope-verify] ${tag} (${report.verdict_code}, exit=${exitCode})`);
    console.log(`  trust_status     : ${report.trust_status} (${report.key_trust_source})`);
    console.log(`  owrv_state       : ${report.owrv_state} (coverage=${report.grounding_coverage_ratio})`);
    console.log(`  verified_canons  : ${report.verified_canons_count}`);
    for (const [k, v] of Object.entries(report.checks || {})) {
      console.log(`  check.${k.padEnd(29, ' ')}: ${v}`);
    }
    for (const w of report.warnings || []) console.log(`  WARN: ${w}`);
    for (const e of report.errors || []) console.log(`  ERR : ${e}`);
  }
  process.exit(exitCode);
}

module.exports = {
  VERIPROOF_SCHEMA_VERSION,
  PINNED_OFFICIAL_ROOT_KEYS,
  EXIT_VERIFIED_PASS,
  EXIT_CRYPTO_OR_INTEGRITY_FAIL,
  EXIT_POLICY_THRESHOLD_FAIL,
  EXIT_UNTRUSTED_KEY_FAIL,
  jcsCanonicalize,
  verifyProofBundleFile,
};
