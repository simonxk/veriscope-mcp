/**
 * MCP 2.0 (v2.2.0) Regression Test Suite (Node.js)
 * Verifies:
 * 1. initialize v2.2.0 & tools/resources/prompts capabilities
 * 2. 10-tool matrix with standard annotations & structuredContent
 * 3. veriscope:// resources, templates, showcase replay & -32002 error
 * 4. 3 thinking prompts (list + get)
 * 5. veriscope_compile_grounded_doc (valid/rejected handles, >50 limit, quote audit, doc_sha256)
 * 6. SECURITY_AUTH_IN_ARGS_FORBIDDEN & AUTH_REQUIRED_FOR_PAID_OR_ONLINE_MODE
 */

const assert = require('assert');
const path = require('path');
const { spawn } = require('child_process');
const {
  SERVER_VERSION,
  TOOLS,
  FRONTDOOR_TOOLS,
  compareFidelityOffline,
  auditPremisesOffline,
  compileGroundedDocOffline,
  computeDocumentSha256,
  listResources,
  listResourceTemplates,
  readResource,
  listPrompts,
  getPrompt,
  callTool
} = require('../bin/index.js');

async function runUnitChecks() {
  console.log('=== VeriScope MCP 2.0 (v3.0.0) Regression Suite (Node.js) ===');
  assert.strictEqual(SERVER_VERSION, '3.0.0');
  assert.strictEqual(TOOLS.length, 10, 'Must expose exact 10-tool MCP 2.0 v3.0.0 full-surface matrix (ghost compare_fidelity / audit_premises removed)');
  for (const t of TOOLS) {
    assert.ok(t.annotations && typeof t.annotations.readOnlyHint === 'boolean', `${t.name} missing annotations`);
    assert.ok(!t.description.includes('64-bit SHA-256'), `${t.name} contains 64-bit SHA-256 typo`);
  }
  console.log('  [PASS] 10 tools + annotations + zero SHA-256 misnomer');

  // Frontdoor contract: exactly 3 published tools, 100% overlap with glama.json
  assert.strictEqual(FRONTDOOR_TOOLS.length, 3, 'Frontdoor surface must expose exactly 3 tools');
  const frontdoorNames = FRONTDOOR_TOOLS.map(t => t.name).sort();
  assert.deepStrictEqual(frontdoorNames, ['veriscope_compile_doc', 'veriscope_research', 'veriscope_verify_citation']);
  assert.ok(!TOOLS.some(t => t.name === 'veriscope_compare_fidelity'), 'ghost tool veriscope_compare_fidelity must be gone');
  assert.ok(!TOOLS.some(t => t.name === 'veriscope_audit_premises'), 'ghost tool veriscope_audit_premises must be gone');
  console.log('  [PASS] frontdoor 3-tool contract + ghost tools removed');

  // Resources
  const resList = listResources();
  assert.strictEqual(resList.length, 3);
  assert.strictEqual(listResourceTemplates().length, 2);
  const charterRes = JSON.parse(readResource('veriscope://charter/seven-axes').text);
  assert.strictEqual(charterRes.charter_version, 'v1.2');
  assert.strictEqual(charterRes.axes.length, 7);
  const replayRes = JSON.parse(readResource('veriscope://replay/vsk_sess_showcase_001_algorithmic_cage').text);
  assert.strictEqual(replayRes.chain_integrity_verified, true);
  assert.strictEqual(replayRes.step_count, 6);
  assert.strictEqual(readResource('veriscope://entry/NONEXISTENT-999'), null);
  console.log('  [PASS] Resources & Showcase Replay 001');

  // Prompts
  assert.strictEqual(listPrompts().length, 3);
  const p = getPrompt('meso_dialectic_audit', { proposition: 'Algorithmic Bureaucracy' });
  assert.ok(p.messages[0].content.text.includes('veriscope_compile_grounded_doc'));
  console.log('  [PASS] 3 Thinking Prompts');

  // Epistemic Compiler
  const compiled = compileGroundedDocOffline({
    draft_text: 'Weber analyzed bureaucracy [[VS:VS-SOC-001]] alongside fake handle [[VS:FAKE-999]].',
    citation_style: 'markdown',
    session_id: 'vsk_sess_showcase_001_algorithmic_cage'
  });
  assert.strictEqual(compiled.valid_entries_count, 1);
  assert.strictEqual(compiled.rejected_entries_count, 1);
  assert.ok(compiled.compiled_document.includes('[1](VS-SOC-001)'));
  assert.ok(compiled.compiled_document.includes('[UNVERIFIED_HANDLE_BLOCKED: FAKE-999]'));
  const bodyPart = compiled.compiled_document.split('\n\n---\n[VeriScope Cognitive SSL v2 Attestation]')[0];
  assert.strictEqual(computeDocumentSha256(bodyPart), compiled.cognitive_ssl_v2.doc_sha256);

  const over50 = Array.from({ length: 51 }, (_, i) => `VS-FAKE-${i}`);
  const overRes = compileGroundedDocOffline({ entry_ids: over50 });
  assert.strictEqual(overRes.error_code, 'BATCH_LIMIT_EXCEEDED');
  console.log('  [PASS] Epistemic Handle Compiler + >50 batch guard');

  // Security guards
  const authInArgs = await callTool('veriscope_discover_concepts', { query: 'Weber', api_key: 'sk-leak' });
  assert.strictEqual(authInArgs.error_code, 'SECURITY_AUTH_IN_ARGS_FORBIDDEN');
  const hotGuard = await callTool('veriscope_refract_prism', { text: 'test', mode: 'hot_llm' });
  assert.strictEqual(hotGuard.error_code, 'AUTH_REQUIRED_FOR_PAID_OR_ONLINE_MODE');
  console.log('  [PASS] Security guards (auth-in-args & paid-mode gate)');

  // v2.3.0 Concept Fidelity Comparator + Humanities Audit.lean (OWRV)
  const fidRes = compareFidelityOffline({
    draft_text: 'Weber analyzed bureaucracy [[VS:VS-SOC-001]] with 宇宙能量 and 灵性觉醒.'
  });
  assert.strictEqual(fidRes.overall_status, 'DISTORTED_DRIFT');
  assert.strictEqual(fidRes.concept_fidelity_summary.distorted_count, 1);

  const audRes = auditPremisesOffline({
    draft_text: 'Weber [[VS:VS-SOC-001]] alongside Habermas (2024) and [[EXT:Smith, 2023]] and fake [[VS:FAKE-999]]. Failure boundary noted.'
  });
  assert.strictEqual(audRes.owrv_summary.verified_in_canon_count, 1);
  assert.strictEqual(audRes.owrv_summary.external_unattested_count, 2);
  assert.strictEqual(audRes.owrv_summary.hard_veto_count, 1);
  assert.ok(Array.isArray(audRes.premise_dependency_manifest.premise_nodes[0].scholars_list));
  assert.ok(compiled.owrv_summary && compiled.premise_dependency_manifest);
  console.log('  [PASS] v2.3.0 ConceptComparator + Humanities Audit.lean & 3-tier OWRV');
}

function runStdioChecks() {
  return new Promise((resolve, reject) => {
    const child = spawn('node', [path.join(__dirname, '..', 'bin', 'index.js')]);
    let buf = '';
    const resps = new Map();
    child.stdout.on('data', d => {
      buf += d.toString();
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const l of lines) {
        if (!l.trim()) continue;
        const msg = JSON.parse(l);
        if (msg.id !== undefined) resps.set(msg.id, msg);
      }
    });

    const send = (obj) => child.stdin.write(JSON.stringify(obj) + '\n');
    send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'resources/read', params: { uri: 'veriscope://entry/NONEXISTENT' } });
    send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'veriscope_discover_concepts', arguments: { query: '科层制', limit: 1 } } });

    setTimeout(() => {
      child.stdin.end();
      try {
        const r1 = resps.get(1);
        assert.strictEqual(r1.result.serverInfo.version, '3.0.0');
        assert.ok(r1.result.capabilities.resources);
        assert.ok(r1.result.capabilities.prompts);
        const r2 = resps.get(2);
        assert.strictEqual(r2.error.code, -32002);
        const r3 = resps.get(3);
        assert.ok(r3.result.structuredContent);
        console.log('  [PASS] stdio JSON-RPC 2.0 initialize/resources/structuredContent');
        resolve();
      } catch (e) {
        reject(e);
      }
    }, 600);
  });
}

runUnitChecks().then(runStdioChecks).then(() => {
  console.log('ALL NODE.JS MCP 2.0 REGRESSION TESTS PASS!');
  process.exit(0);
}).catch(err => {
  console.error(err);
  process.exit(1);
});
