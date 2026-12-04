'use strict';

/**
 * test_veriscope_verify_cli.js
 * ============================
 * Standalone zero-dependency Node.js CLI verification test suite for bin/veriscope-verify.js.
 * Tests RFC 8785 JCS, explicit --pubkey, --allow-unpinned, and all 7 tampering/spoofing attacks.
 */

const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const cliPath = path.join(__dirname, '..', 'bin', 'veriscope-verify.js');
const { jcsCanonicalize } = require(cliPath);

console.log('=== VeriScope v3.0 Offline Verifier CLI Test Suite (veriscope-verify.js) ===');

function sha256(bufOrStr) {
  return crypto.createHash('sha256').update(bufOrStr).digest('hex');
}

function makeKeypair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const pubHex = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex');
  return { publicKey, privateKey, pubHex };
}

function signVsk(privateKey, bufOrStr) {
  const buf = Buffer.isBuffer(bufOrStr) ? bufOrStr : Buffer.from(bufOrStr, 'utf8');
  return 'vsk_sig:' + crypto.sign(null, buf, privateKey).toString('hex');
}

function buildSignedTestBundle(kp, opts = {}) {
  const docText = opts.docText || 'VeriScope v3.0 offline verification test essay with explicit boundaries.';
  const docSha = sha256(Buffer.from(docText, 'utf8'));
  const canonSha = 'a'.repeat(64);
  const ts = '2026-12-04T09:00:00Z';
  const sid = 'vsk_sess_node_cli_test_01';

  const slice16 = sha256(Buffer.from('VS-PHIL-001', 'utf8')).slice(0, 16);
  const n3Msg = `VERISCOPE_ATTESTATION:v2:ed25519-v1:VS-PHIL-001:${canonSha}:${docSha}:${slice16}:${ts}`;

  const p1 = '{"query": "Kant"}';
  const r1 = '{"status": "ok"}';
  const h1 = sha256(Buffer.from(`${'0'.repeat(64)}|1|veriscope_research|${p1}|${r1}`, 'utf8'));
  const p2 = '{"entry_ids": ["VS-PHIL-001"]}';
  const r2 = '{"valid_entries_count": 1}';
  const h2 = sha256(Buffer.from(`${h1}|2|veriscope_compile_doc|${p2}|${r2}`, 'utf8'));
  const sessSlice = sha256(Buffer.from('SESSION_STEPS:2', 'utf8')).slice(0, 16);
  const sessMsg = `VERISCOPE_ATTESTATION:v2:ed25519-v1:REPLAY:${sid}:${h2}:${h2}:${sessSlice}:${ts}`;

  const manifestBody = {
    schema_version: 'veriscope-audit-lean-v1.0',
    premise_nodes: [
      {
        entry_id: 'VS-PHIL-001',
        headword_zh: '康德先验哲学',
        headword_en: 'Transcendental Idealism',
        discipline_code: 'PHIL-SEP',
        scholars_list: ['Immanuel Kant'],
        owrv_state: 'VERIFIED_IN_CANON',
        fidelity_state: 'ALIGNED',
        physical_canons_count: 1,
        core_axioms_summary: 'Synthetic a priori boundary.',
        dialectical_failure_boundary: 'Post-Kantian critique of thing-in-itself.',
      },
    ],
    cross_tradition_tension_pairs: [],
    unattested_external_dependencies: opts.externalCount ? [{ citation: 'Rawls (1971)', kind: 'AUTHOR_YEAR_CITATION', state: 'EXTERNAL_UNATTESTED_AXIOM' }] : [],
    reflexive_tradeoff_check: {
      has_explicit_tradeoff: true,
      hedging_warning: false,
      matched_signals: ['失效边界'],
      hollow_hedging_hits: [],
      advisory: null,
    },
  };
  manifestBody.manifest_sha256 = sha256(Buffer.from(jcsCanonicalize(manifestBody), 'utf8'));

  const extCount = opts.externalCount || 0;
  const distCount = opts.distortedCount || 0;
  const cov = Number((1 / (1 + extCount)).toFixed(4));
  const state = distCount > 0 ? 'FLAGGED_FIDELITY_DRIFT' : extCount > 0 ? 'VERIFIED_WITH_EXTERNAL_AXIOMS' : 'VERIFIED_ALL_CANON';

  const unsigned = {
    schema_version: 'veriproof/3.0',
    generated_at_utc: ts,
    doc_sha256: docSha,
    session_id: sid,
    signing_key_id: opts.keyId || 'test-custom-ed25519',
    public_key_hex: kp.pubHex,
    owrv_verdict: {
      state,
      grounding_coverage_ratio: cov,
      verified_in_canon_count: 1,
      external_unattested_count: extCount,
      distorted_drift_count: distCount,
      hard_veto_count: 0,
      epistemic_boundary_note: 'Test OWRV boundary note.',
    },
    verified_canons: [
      {
        entry_id: 'VS-PHIL-001',
        headword_zh: '康德先验哲学',
        discipline: 'PHIL-SEP',
        bib_title: 'Critique of Pure Reason',
        sha256_verified: true,
        canon_sha256: canonSha,
        virtual_canon_path: '/api/cyclopedia/canons/TW_RARE_00042',
        n3_attestation: {
          signed_message: n3Msg,
          signature: signVsk(kp.privateKey, n3Msg),
          log_index: 1,
        },
      },
    ],
    external_unattested_axioms: manifestBody.unattested_external_dependencies,
    hard_vetoes: [],
    concept_fidelity_audit: {
      aligned_count: distCount > 0 ? 0 : 1,
      extended_count: 0,
      distorted_count: distCount,
      findings: [],
    },
    premise_dependency_manifest: manifestBody,
    replay_trace: {
      session_id: sid,
      final_tree_hash: h2,
      session_signature: {
        signed_message: sessMsg,
        signature: signVsk(kp.privateKey, sessMsg),
        kid: 'ed25519-v1',
        log_index: 2,
      },
      steps: [
        {
          step_index: 1,
          tool_name: 'veriscope_research',
          evidence_hashes: [canonSha],
          prev_step_hash: '0'.repeat(64),
          step_hash: h1,
          params_sanitized_json: p1,
          result_summary_json: r1,
        },
        {
          step_index: 2,
          tool_name: 'veriscope_compile_doc',
          evidence_hashes: [docSha],
          prev_step_hash: h1,
          step_hash: h2,
          params_sanitized_json: p2,
          result_summary_json: r2,
        },
      ],
    },
  };

  const jcsBytes = Buffer.from(jcsCanonicalize(unsigned), 'utf8');
  return {
    docText,
    bundle: {
      ...unsigned,
      bundle_jcs_sha256: sha256(jcsBytes),
      bundle_jcs_signature: signVsk(kp.privateKey, jcsBytes),
    },
  };
}

function runCli(args) {
  const res = spawnSync(process.execPath, [cliPath, ...args, '--json'], { encoding: 'utf8' });
  const parsed = JSON.parse(res.stdout);
  return { code: res.status, report: parsed };
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'veriscope-verify-cli-'));
try {
  const kp = makeKeypair();
  const { bundle, docText } = buildSignedTestBundle(kp, { externalCount: 1 });
  const bFile = path.join(tmpDir, 'valid.veriproof.json');
  const dFile = path.join(tmpDir, 'article.md');
  fs.writeFileSync(bFile, JSON.stringify(bundle, null, 2), 'utf8');
  fs.writeFileSync(dFile, docText, 'utf8');

  // Attack #5: Self-signed key rejected by default with Exit Code 3
  const rDefault = runCli([bFile, '--doc', dFile]);
  assert.strictEqual(rDefault.code, 3);
  assert.strictEqual(rDefault.report.verified, false);
  assert.strictEqual(rDefault.report.checks.key_pinned_trusted, false);
  assert.strictEqual(rDefault.report.trust_status, 'UNPINNED_SELF_SIGNED_KEY');
  console.log('  [PASS] Attack #5: Self-signed attacker bundle rejected with Exit Code 3 (UNPINNED_SELF_SIGNED_KEY)');

  // Positive: Explicit --pubkey passes with Exit Code 0
  const rExplicit = runCli([bFile, '--doc', dFile, '--pubkey', kp.pubHex]);
  assert.strictEqual(rExplicit.code, 0);
  assert.strictEqual(rExplicit.report.verified, true);
  assert.strictEqual(rExplicit.report.key_trust_source, 'explicit_cli_pubkey');
  console.log('  [PASS] Positive: Explicit --pubkey verified all 7 checks with Exit Code 0');

  // Debug override: --allow-unpinned passes with warning
  const rUnpinned = runCli([bFile, '--doc', dFile, '--allow-unpinned']);
  assert.strictEqual(rUnpinned.code, 0);
  assert.strictEqual(rUnpinned.report.key_trust_source, 'unpinned_bundle_key_unsafe');
  assert(rUnpinned.report.warnings.length > 0);
  console.log('  [PASS] Debug mode: --allow-unpinned warns and verifies');

  // Attack #1: 1-byte doc tamper -> Exit Code 1
  const badDoc = path.join(tmpDir, 'bad_article.md');
  fs.writeFileSync(badDoc, docText + '.', 'utf8');
  const r1 = runCli([bFile, '--doc', badDoc, '--pubkey', kp.pubHex]);
  assert.strictEqual(r1.code, 1);
  assert.strictEqual(r1.report.checks.doc_sha256_matched, false);
  console.log('  [PASS] Attack #1: 1-byte doc tamper caught (Exit Code 1)');

  // Attack #2: 1-byte canon_sha256 tamper -> Exit Code 1
  const b2 = JSON.parse(JSON.stringify(bundle));
  b2.verified_canons[0].canon_sha256 = 'b' + b2.verified_canons[0].canon_sha256.slice(1);
  const f2 = path.join(tmpDir, 'tamper_canon.veriproof.json');
  fs.writeFileSync(f2, JSON.stringify(b2), 'utf8');
  const r2 = runCli([f2, '--pubkey', kp.pubHex]);
  assert.strictEqual(r2.code, 1);
  assert.strictEqual(r2.report.checks.jcs_ed25519_signature_valid, false);
  assert.strictEqual(r2.report.checks.n3_receipts_all_valid, false);
  console.log('  [PASS] Attack #2: canon_sha256 tamper caught (Exit Code 1)');

  // Attack #3: manifest / fidelity tamper -> Exit Code 1
  const b3 = JSON.parse(JSON.stringify(bundle));
  b3.premise_dependency_manifest.premise_nodes[0].headword_zh += '!';
  const f3 = path.join(tmpDir, 'tamper_manifest.veriproof.json');
  fs.writeFileSync(f3, JSON.stringify(b3), 'utf8');
  const r3 = runCli([f3, '--pubkey', kp.pubHex]);
  assert.strictEqual(r3.code, 1);
  assert.strictEqual(r3.report.checks.jcs_ed25519_signature_valid, false);
  console.log('  [PASS] Attack #3: premise_dependency_manifest tamper caught (Exit Code 1)');

  // Attack #4: replay_trace middle step_hash tamper -> Exit Code 1
  const b4 = JSON.parse(JSON.stringify(bundle));
  b4.replay_trace.steps[0].step_hash = 'f'.repeat(64);
  const f4 = path.join(tmpDir, 'tamper_replay.veriproof.json');
  fs.writeFileSync(f4, JSON.stringify(b4), 'utf8');
  const r4 = runCli([f4, '--pubkey', kp.pubHex]);
  assert.strictEqual(r4.code, 1);
  assert.strictEqual(r4.report.checks.replay_hash_chain_valid, false);
  console.log('  [PASS] Attack #4: replay_trace step_hash tamper caught (Exit Code 1)');

  // Attack #6: Sec11 host drive injection -> Exit Code 1
  const b6 = JSON.parse(JSON.stringify(bundle));
  b6.owrv_verdict.epistemic_boundary_note = 'Host leak F:\\SuShuLou\\book.pdf';
  const f6 = path.join(tmpDir, 'sec11_leak.veriproof.json');
  fs.writeFileSync(f6, JSON.stringify(b6), 'utf8');
  const r6 = runCli([f6, '--pubkey', kp.pubHex]);
  assert.strictEqual(r6.code, 1);
  assert.strictEqual(r6.report.checks.sec11_host_leak_free, false);
  console.log('  [PASS] Attack #6: Sec11 host path leak caught (Exit Code 1)');

  // Attack #7: --min-coverage 0.8 & --fail-on-drift -> Exit Code 2
  const r7a = runCli([bFile, '--pubkey', kp.pubHex, '--min-coverage', '0.8']);
  assert.strictEqual(r7a.code, 2);
  assert.strictEqual(r7a.report.checks.epistemic_policy_passed, false);

  const driftBuilt = buildSignedTestBundle(kp, { externalCount: 0, distortedCount: 1 });
  const f7b = path.join(tmpDir, 'drift.veriproof.json');
  fs.writeFileSync(f7b, JSON.stringify(driftBuilt.bundle), 'utf8');
  const r7b = runCli([f7b, '--pubkey', kp.pubHex, '--fail-on-drift']);
  assert.strictEqual(r7b.code, 2);
  assert.strictEqual(r7b.report.checks.epistemic_policy_passed, false);
  console.log('  [PASS] Attack #7: Policy thresholds (--min-coverage / --fail-on-drift) return Exit Code 2');

  console.log('\nALL VERISCOPE-VERIFY NODE.JS CLI TESTS PASS!');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
