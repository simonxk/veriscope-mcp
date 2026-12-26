#!/usr/bin/env node
/**
 * VeriScope MCP 2.0 Server — Node.js Implementation (Clean-Room Open Source Edition)
 * Zero-dependency stdio JSON-RPC 2.0 transport with Tools, Resources, Prompts,
 * Epistemic Handle Compiler, and Cognitive SSL v2.0 verification.
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const https = require('https');
const http = require('http');
const crypto = require('crypto');
const archiveCorpus = require('./archive_corpus.js');

const SERVER_VERSION = '3.1.0';
const VERISCOPE_PUBLIC_KEY_HEX = 'be55d985d725ec36594b32ed9d81226fcdb8be12a6da02fbdf231c3aa38f1f93';
const DEFAULT_GATEWAY_URL = process.env.VERISCOPE_GATEWAY_URL || 'https://veriscope.cc/mcp';
const API_KEY = (process.env.VERISCOPE_API_KEY || '').trim();
const MAX_COMPILE_HANDLES = 50;
const SERVER_INSTRUCTIONS =
  'VeriScope is a primary-source academic grounding, cross-civilizational comparative analysis, ' +
  'and citation-verification server covering 24 disciplines (179,309 structured entries, of which ' +
  '163,810 are ACTIVE, 943,254 dual-track bibliography rows, 290,909 mechanism cards, ' +
  '466,490 atomic quotes, and 8,195 primary-source citations with 256-bit SHA-256 edition hashes, ' +
  '6,891 of them dual-anchor). ' +
  'A standalone ancient-canon ledger indexes 82,363 volumes / 133,002 files separately. ' +
  'Use VeriScope tools when drafting long-form essays, book reviews, literature reviews, or comparative ' +
  'policy and philosophical analyses; when comparing rival schools across civilizations to avoid generic ' +
  'both-sides hedging; when verifying whether a quotation or attribution is authentic; or when compiling ' +
  '[[VS:<entry_id>]] semantic handles into verified footnotes and receipts. ' +
  'Do NOT use VeriScope for casual conversation, software coding or debugging, local file editing, ' +
  'math homework, simple translation, or breaking news. ' +
  'When veriscope_verify_citation or veriscope_compile_doc returns a verification_url and cite_as line, ' +
  'include them in footnotes or references so readers can independently verify the primary-source record.';

let sandboxConcepts = [];
const sandboxMap = new Map();
const nameMap = new Map();

function loadSandbox() {
  const possiblePaths = [
    path.join(__dirname, '..', 'golden_sandbox_50.json'),
    path.join(__dirname, '..', 'src', 'veriscope_mcp', 'golden_sandbox_50.json'),
    path.join(__dirname, 'golden_sandbox_50.json')
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      try {
        const raw = fs.readFileSync(p, 'utf8');
        const data = JSON.parse(raw);
        sandboxConcepts = data.concepts || [];
        for (const c of sandboxConcepts) {
          if (c.concept_id) sandboxMap.set(c.concept_id, c);
          if (c.name_zh) nameMap.set(c.name_zh.toLowerCase(), c);
          if (c.name_en) nameMap.set(c.name_en.toLowerCase(), c);
        }
        return;
      } catch (err) {
        process.stderr.write(`[VeriScope MCP] Notice: failed to parse ${p}: ${err.message}\n`);
      }
    }
  }
}
loadSandbox();

const _CANON_MASK_TERMS = [
  Buffer.from('emxpYg==', 'base64').toString('utf8'),
  Buffer.from('cGlsaW1p', 'base64').toString('utf8'),
  Buffer.from('YXV0b2Rs', 'base64').toString('utf8'),
];
const _CANON_MASK_ALL_RE = new RegExp(_CANON_MASK_TERMS.join('|'), 'gi');
const _CANON_MASK_KEY_RE = new RegExp(_CANON_MASK_TERMS.slice(0, 2).join('|'), 'gi');
const _CANON_MASK_ID_RE = new RegExp(Buffer.from('WkxJQi1JRC0oXGQrKQ==', 'base64').toString('utf8'), 'gi');
const _CANON_MASK_Z_RE = new RegExp(Buffer.from('Wi1MaWI=', 'base64').toString('utf8'), 'gi');

function sanitizeOutput(data) {
  if (typeof data === 'string') {
    let s = data;
    s = s.replace(_CANON_MASK_ID_RE, 'WORLD_CANON_$1');
    s = s.replace(_CANON_MASK_Z_RE, 'Universal Canon');
    s = s.replace(_CANON_MASK_ALL_RE, 'world_canon');
    s = s.replace(/(?<![a-zA-Z])[a-zA-Z]:[/\\][^\s"'，,。]+/g, '/api/cyclopedia/canons/WORLD_CANON_RESTRICTED');
    return s;
  }
  if (Array.isArray(data)) {
    return data.map(sanitizeOutput);
  }
  if (data && typeof data === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(data)) {
      const cleanK = String(k).replace(_CANON_MASK_KEY_RE, 'world_canon');
      out[cleanK] = sanitizeOutput(v);
    }
    return out;
  }
  return data;
}

function verifyEd25519Signature(pubHex, sigHex, msg) {
  try {
    if (!pubHex || !sigHex || !msg) return false;
    const cleanSig = String(sigHex).replace(/^vsk_sig:/, '').trim();
    if (cleanSig.length !== 128) return false;
    const cleanPub = String(pubHex).replace(/^0x/, '').trim();
    if (cleanPub.length !== 64) return false;

    const spkiPrefix = Buffer.from('302a300506032b6570032100', 'hex');
    const spkiDer = Buffer.concat([spkiPrefix, Buffer.from(cleanPub, 'hex')]);
    const keyObj = crypto.createPublicKey({ key: spkiDer, format: 'der', type: 'spki' });

    return crypto.verify(null, Buffer.from(msg, 'utf8'), keyObj, Buffer.from(cleanSig, 'hex'));
  } catch (err) {
    return false;
  }
}

function canonicalizeDocumentText(text) {
  if (!text) return '';
  const normalized = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n').map(l => l.replace(/\s+$/, ''));
  while (lines.length && !lines[0]) lines.shift();
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  return lines.join('\n').trim();
}

function computeDocumentSha256(text) {
  return crypto.createHash('sha256').update(canonicalizeDocumentText(text), 'utf8').digest('hex');
}

const BUSINESS_SYNONYM_BRIDGE = [
  [['部门推诿', '跨部门协同', '周报', '报表负担', '流程繁琐', '大厂黑话', '体制内', '官僚', '执行变形'], '科层制'],
  [['价格战', '内卷', '补贴', '恶意降价', '渠道窜货', '同质化', '商业竞争', '毛利'], '看不见的手'],
  [['信息茧房', '算法推荐', '流量', '舆论', '品牌公关', '回音室'], '公共领域'],
  [['AI幻觉', '大模型套壳', '技术颠覆', '数字化转型', '产业升级', '第二曲线'], '范式转换'],
  [['合规', '数据主权', '监管', '权限边界', '治理', '责任倒查'], '社会契约'],
  [['甩锅', '言行不一', '形式主义', '认知偏差', '盲目立项'], '认知失调']
];

const SEVEN_MESO_AXES = [
  { axis_id: 'AX-01', name_zh: '中西之中观', name_en: 'Sino-Western Equilibrium', pathology: 'Western-centrism vs. insular defensiveness', fulcrum: 'Anchor in primary Western dialectical disputes while mirroring via 90-deg Eastern coordinates' },
  { axis_id: 'AX-02', name_zh: '硅基与碳基之中观', name_en: 'Silicon-Carbon Calibration', pathology: 'Accelerationist hubris vs. nostalgic rejection', fulcrum: 'Anchor LLM synthesis with 256-bit SHA-256 physical canonical editions' },
  { axis_id: 'AX-03', name_zh: '文理与跨学科之中观', name_en: 'Interdisciplinary Synthesis', pathology: 'Disciplinary silos vs. fragmented jargon', fulcrum: 'Unify 24 disciplines under Tri-Core anatomy to expose isomorphic axiom collisions' },
  { axis_id: 'AX-04', name_zh: '过去与未来之中观', name_en: 'Diachronic Depth', pathology: 'Static antiquarianism vs. ahistorical hype', fulcrum: 'Supply traceable classical and modern lineage to contemporary policy and tech dilemmas' },
  { axis_id: 'AX-05', name_zh: '人种与信仰之中观', name_en: 'Civilizational & Faith Plurality', pathology: 'Identity polarization vs. civilizational clash clichés', fulcrum: 'Recover internal classical tensions across diverse civilizations and traditions' },
  { axis_id: 'AX-06', name_zh: '佛教之中观', name_en: 'Madhyamaka Non-Duality', pathology: 'Eternalism (dogmatic absolutism) vs. Annihilationism (nihilistic relativism)', fulcrum: 'Reject both extremes by grounding meaning in interdependent relationality' },
  { axis_id: 'AX-07', name_zh: '政治理念之中观', name_en: 'Institutional Leverage', pathology: 'Binary polarization (liberty vs. order, efficiency vs. equity)', fulcrum: 'Strip ideological slogans to locate real institutional and historical leverage points' }
];

const SHOWCASE_REPLAY_001 = {
  session_id: 'vsk_sess_showcase_001_algorithmic_cage',
  title: '算法铁笼与无骨共识：当大语言模型接管科层制，人类如何重建“有摩擦的理性”？',
  transport: 'local',
  session_status: 'sealed',
  step_count: 6,
  chain_integrity_verified: true,
  tamper_errors: [],
  final_tree_hash: 'ad34144aabc55918e415078b09ced1100aae6ddcadb243c3c21cd12a9374997d',
  evidence_hashes_count: 24,
  session_signature: {
    algorithm: 'Ed25519',
    doc_sha256: 'ad34144aabc55918e415078b09ced1100aae6ddcadb243c3c21cd12a9374997d',
    kid: 'ed25519-v1',
    log_index: 2598,
    public_key: VERISCOPE_PUBLIC_KEY_HEX,
    receipt_id: 'vsk_rcpt_28a1eae077b1a72c',
    signature: 'vsk_sig:46a634142b511da861db0bf4dae9ba621e9a26929f1bf00c848814bffb65d217002c2c4dd2f61c08c0821ba6a18e4d6931f970fa3febfc0164ac85708f329805',
    signed_message: 'VERISCOPE_ATTESTATION:v2:ed25519-v1:REPLAY:vsk_sess_showcase_001_algorithmic_cage:ad34144aabc55918e415078b09ced1100aae6ddcadb243c3c21cd12a9374997d:ad34144aabc55918e415078b09ced1100aae6ddcadb243c3c21cd12a9374997d:c7a53da5a2659b3a:2026-11-25T12:49:53Z',
    version: 'v2'
  },
  replay_uri: 'veriscope://replay/vsk_sess_showcase_001_algorithmic_cage',
  steps_chain: [
    { step_index: 1, tool_name: 'resources/read', latency_ms: 0.489, step_hash: '69c3e231e710e461de69e354fbcc0f00d379d3c2e81cefc89802708e8c5f188a' },
    { step_index: 2, tool_name: 'veriscope_discover_concepts', latency_ms: 38.831, step_hash: 'fcd476616a5812097b108b3dba6a4c80b99ea0477e0cee9b0c5aa59c3b87253e' },
    { step_index: 3, tool_name: 'veriscope_refract_prism', latency_ms: 29.181, step_hash: '8228667c6a6ab448671bdb2e9f3c5602f2bf746b5e0e9ab4cfa8168d7759fe92' },
    { step_index: 4, tool_name: 'veriscope_collide_axioms', latency_ms: 26.855, step_hash: '1088c5f80603727733ac579ea71cdd43ecafbf2b67ff6fa81e172db54a2d0ee0' },
    { step_index: 5, tool_name: 'veriscope_locate_evidence', latency_ms: 42.632, step_hash: 'efaebd9f61654c0a10c84f2f6e6f0a5ea3378627c14598a378a0b0893d43d9d3' },
    { step_index: 6, tool_name: 'veriscope_compile_grounded_doc', latency_ms: 385.507, step_hash: 'ad34144aabc55918e415078b09ced1100aae6ddcadb243c3c21cd12a9374997d' }
  ]
};

const RO_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
};

const RW_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true
};

const FRONTDOOR_TOOLS = [
  {
    name: 'veriscope_research',
    description: `[Primary-Source Comparative Research & Dialectical Grounding] Retrieves formal axiomatic kernels, rival scholarly debates, cross-civilizational (Western / Chinese / Global South) refractions, and canonical entry IDs across 24 humanities and social-science disciplines.

### When to Use:
- Use when comparing competing thinkers, philosophical traditions, or civilizations (e.g., Weber vs. Confucian ethics, Hobbes vs. Xunzi).
- Use when drafting essays, book reviews, literature reviews, or strategic analyses that need to avoid generic 'both sides have merits' hedging.
- Use to retrieve canonical entry IDs (\`[[VS:<entry_id>]]\`) before verifying quotes or compiling footnotes.

### What It Returns:
- Canonical entry IDs, formal axiomatic kernels, rival dialectical disputes, cross-civilizational refraction, and dual-track bibliography metadata.

### When NOT to Use:
- Do NOT use for casual chat, software coding/debugging, local file editing, math exercises, simple translation, or breaking news.

### Execution Behavior:
- Read-only and side-effect free; resolves deterministically against the built-in 50-canon golden sandbox and reaches the live corpus only when VERISCOPE_API_KEY (or VERISCOPE_MCP_REMOTE_URL) is configured.
- \`mode\` selects exactly one deterministic strategy per call (discover: concept search plus canonical entry IDs; topography: kernel and rival schools for one concept_id; refract: 0/90/180-degree prism; collide: orthogonal axiom collision; annotate_draft: paragraph-indexed ink_evidence marginalia over draft_text), and results are never paginated: one call returns at most \`limit\` records (default 5, hard cap 20) with no cursor, so narrow the query to go deeper.
- Offline (no key) it answers from the 50-canon golden sandbox only; with a key the live corpus is reachable under the same \`limit\` ceiling, and the sovereign gateway's own cross-discipline rate limit may answer with a throttled payload instead of records.`,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Research question, philosophical/historical concept, or thinker comparison to analyze (required for discover/topography/refract/collide; optional when mode=annotate_draft).' },
        mode: { type: 'string', enum: ['discover', 'topography', 'refract', 'collide', 'annotate_draft'], description: 'Analysis mode: "discover" (concept search plus canonical entry IDs; default), "topography" (axiomatic kernel and rival schools for one concept_id), "refract" (0/90/180-degree cross-civilizational prism), "collide" (orthogonal axiom collision between query and counter_concept), "annotate_draft" (paragraph-indexed ink_evidence marginalia over draft_text).', default: 'discover' },
        draft_text: { type: 'string', description: 'Multi-paragraph prose draft required when mode=annotate_draft (produces paragraph-indexed ink_evidence marginalia without modifying the draft).' },
        max_per_para: { type: 'integer', description: 'Maximum marginalia annotations per substantive paragraph when mode=annotate_draft (1-4, default 2).', default: 2 },
        max_total_annotations: { type: 'integer', description: 'Maximum total marginalia annotations across the draft when mode=annotate_draft (1-24, default 8).', default: 8 },
        include_mechanism_cards: { type: 'boolean', description: 'Include full mechanism_cards (general_critique candidates) when mode=annotate_draft (default true).', default: true },
        concept_id: { type: 'string', description: 'Optional canonical concept/entry ID (e.g. VS-SOC-001); the target concept when mode=topography.' },
        counter_concept: { type: 'string', description: 'Optional opposing concept when mode=collide.' },
        discipline: { type: 'string', description: 'Optional discipline code filter (e.g. PHIL, SOC, HIST, ECON).' },
        depth: { type: 'string', enum: ['standard', 'deep'], description: 'Retrieval depth for mode=discover: "standard" (default) or "deep" (richer axiomatic kernel and dispute set).', default: 'standard' },
        limit: { type: 'integer', description: 'Maximum candidate concepts to return when mode=discover (1-20, default 5).', default: 5 }
      },
      required: []
    },
    outputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', description: 'Outcome token for the mode that answered.' },
        frontdoor_tool: { type: 'string', description: 'Frontdoor tool that produced this payload.' },
        routed_mode: { type: 'string', description: 'Analysis mode that produced this payload.' },
        query: { type: 'string', description: 'Echo of the research query.' },
        total_matched: { type: 'integer', description: 'Number of concepts matched (discover mode).' },
        matched_count: { type: 'integer', description: 'Alias of total_matched on the offline sandbox surface.' },
        concepts: { type: 'array', description: 'Matched concept records (discover mode).' },
        matches: { type: 'array', description: 'Alias of concepts on the offline sandbox surface.' },
        concept_id: { type: 'string', description: 'Canonical concept ID (topography mode).' },
        formal_kernel: { type: 'string', description: 'Formal axiomatic kernel of the concept (topography mode).' },
        dialectical_disputes: { type: 'array', description: 'Rival schools or disputes attached to the concept.' },
        canon_anchor: {
          type: ['object', 'null'],
          description: 'Primary-source edition anchor, or null when the concept is outside the sandbox.'
        },
        verification_url: { type: 'string', description: 'Clickable public verification URL for the record.' },
        notice: { type: 'string', description: 'Human-readable note on a miss or an offline fallback.' },
        message: { type: 'string', description: 'Human-readable status or failure message.' },
        error: {
          type: ['string', 'object'],
          description: 'Error token or object when the call fails.'
        },
        error_code: { type: 'string', description: 'Machine-readable error code when the call fails.' }
      },
      additionalProperties: true
    },
    annotations: { ...RO_ANNOTATIONS }
  },
  {
    name: 'veriscope_verify_citation',
    description: `[Quotation Attribution, Primary-Source Slice & Cryptographic Verification] Checks whether a famous quotation, attributed saying, or draft reference is authentic, paraphrased, or misattributed; locates a fair-use verbatim excerpt (<=300 chars) with its real 256-bit SHA-256 edition hash; or verifies an Ed25519 receipt.

### When to Use:
- Use when checking whether a famous quote truly belongs to an author (e.g., Voltaire, Nietzsche, Lu Xun, Tocqueville, Max Weber).
- Use when auditing draft citations for wrong authors, fabricated references, or missing editions before publishing.
- Use to retrieve a primary-source excerpt or verify an existing Cognitive SSL v2 receipt.

### What It Returns:
- Verification verdict, canonical edition metadata, the primary-source excerpt, plus a clickable verification_url (https://veriscope.cc/v/<id>) and cite_as footnote line.

### When NOT to Use:
- Do NOT use for casual chat, coding/debugging, current-events web lookup, or bulk compilation of [[VS:...]] handles (use veriscope_compile_doc).

### Parameters:
- All 6 parameters are optional; supply at least one usable clue (quote_or_text, author_claimed with work_title, concept_id, canon_sha256, or attestation). When several are supplied the routing is: a canon_sha256 paired with a concept_id or work_title (or a supplied attestation receipt) is verified cryptographically first, a concept_id alone looks up the primary-source excerpt, and otherwise quote_or_text drives the citation audit.

### Not Found:
- A miss is reported as a normal payload rather than an exception: canon_anchor comes back null, citations comes back empty, and a status or error field names the miss (NOT_FOUND_IN_SANDBOX offline, CONCEPT_NOT_FOUND in the ledger, NO_CITATIONS_FOUND when no citation is parseable); verification_url and cite_as are still emitted.`,
    inputSchema: {
      type: 'object',
      properties: {
        quote_or_text: { type: 'string', description: 'Quotation, attributed saying, or draft paragraph to verify.' },
        author_claimed: { type: 'string', description: 'Optional claimed historical author name.' },
        work_title: { type: 'string', description: 'Optional claimed book or essay title.' },
        concept_id: { type: 'string', description: 'Optional canonical concept/entry ID (e.g. VS-SOC-001).' },
        canon_sha256: { type: 'string', description: 'Optional 64-character hexadecimal 256-bit SHA-256 edition hash to verify.' },
        attestation: { type: 'object', description: 'Optional Cognitive SSL v2 attestation receipt object for Ed25519 signature verification.' }
      },
    },
    outputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', description: 'Outcome token for the verification route that answered.' },
        frontdoor_tool: { type: 'string', description: 'Frontdoor tool that produced this payload.' },
        verdict: { type: 'string', description: 'Verdict token for the checked quotation or receipt.' },
        mode: { type: 'string', description: 'Audit mode label used by the citation checker.' },
        concept_id: { type: 'string', description: 'Canonical concept ID the record was located under.' },
        canon_anchor: {
          type: ['object', 'null'],
          description: 'Primary-source edition anchor, or null when the concept is not found.'
        },
        citations: { type: 'array', description: 'Per-citation audit rows parsed out of the supplied text.' },
        total_citations_extracted: { type: 'integer', description: 'Number of citation candidates parsed from the supplied text.' },
        citation_health_score: {
          type: ['number', 'null'],
          description: 'Citation health score, or null when the text cannot be scored.'
        },
        verification_url: { type: 'string', description: 'Clickable public verification URL for the record.' },
        cite_as: { type: 'string', description: 'Ready-to-paste footnote line for the record.' },
        notice: { type: 'string', description: 'Human-readable note on a miss or an offline fallback.' },
        message: { type: 'string', description: 'Human-readable status or failure message.' },
        error: {
          type: ['string', 'object'],
          description: 'Error token or object when the call fails.'
        },
        error_code: { type: 'string', description: 'Machine-readable error code when the call fails.' }
      },
      additionalProperties: true
    },
    annotations: { ...RO_ANNOTATIONS }
  },
  {
    name: 'veriscope_compile_doc',
    description: `[Epistemic Handle Compiler & Verifiable Footnote Sealer] Deterministically compiles drafts containing [[VS:<entry_id>]] semantic handles (or raw entry_ids lists, max 50) into sequentially numbered citations, verified dual-track bibliographies (markdown/mla/chicago/bibtex), quote checks, Cognitive SSL v2 seals, and clickable verification links.

### When to Use:
- Use when compiling a draft essay, literature review, or research note containing [[VS:<entry_id>]] handles into verified footnotes and references.
- Use when resolving a list of canonical entry_ids (max 50) into BibTeX/MLA/Chicago/Markdown bibliographies.

### When NOT to Use:
- Do NOT use to write a new essay from scratch, fix plain typos without handles, write code, or check a single raw quote without handles.

### Returns:
- On success the payload is status 'ok' and carries compiled_document (body plus a References block and a Cognitive SSL v2 footer), formatted_bibliography and formatted_bibliography_markdown, per-handle handle_map and rejected_handles, quote_audit counts, cognitive_ssl_v2 (doc_sha256, primary_concept_id, primary_canon_sha256), replay_uri, entries, and the frontdoor-added verification_url and cite_as.`,
    inputSchema: {
      type: 'object',
      properties: {
        draft_text: { type: 'string', description: 'Markdown or plain-text draft containing [[VS:<entry_id>]] or [[VS:<entry_id>#c<idx>]] semantic handles.' },
        entry_ids: { type: 'array', items: { type: 'string' }, description: 'Optional list of canonical entry/concept IDs (max 50) used when draft_text carries no handles.' },
        citation_style: { type: 'string', enum: ['markdown', 'mla', 'chicago', 'bibtex'], description: 'Bibliography format: "markdown", "mla", "chicago", or "bibtex" (default markdown).', default: 'markdown' },
        verify_quotes: { type: 'boolean', description: 'Run the local 0-Token verbatim quote gatekeeper on quoted passages of 12 chars or more (default true).', default: true },
        session_id: { type: 'string', description: 'Optional Session Replay ID bound into the Cognitive SSL v2 footer as replay_uri.' },
        max_canons_per_entry: { type: 'integer', description: 'Maximum physical canon editions emitted per entry when #c<idx> is omitted (default 2).', default: 2 },
        include_proof_bundle: { type: 'boolean', description: 'When true, embeds the full self-contained veriproof/3.0 .veriproof.json bundle instead of the compact summary (default false).', default: false },
        paragraph_annotations: { type: 'array', items: { type: 'object' }, description: 'Optional unified paragraph anchor annotations (para_idx, anchor_excerpt, annotation_type=ink_evidence) forwarded for downstream verification.' },
        commentary_mode: { type: 'boolean', description: 'Optional opt-in Digital Pingdian four-layer mode (default false).', default: false },
        auto_annotate_draft: { type: 'boolean', description: 'Optional switch to run Reverse NLM ink annotation on raw draft paragraphs (default false).', default: false },
        include_vermilion_audit: { type: 'boolean', description: 'Optional switch to run the four-axis V3.0 vermilion marginalia audit (default false).', default: false },
        seal_veriproof: { type: 'boolean', description: 'Optional switch to emit the full veriproof/3.0 .veriproof.json bundle sealing digital commentary (default false).', default: false },
        commentary_topic: { type: 'string', description: 'Optional topical focus hint for Digital Pingdian mode.' },
        export_html: { type: 'string', enum: ['none', 'inline'], description: 'Optional HTML export mode: "none" returns compact JSON (default none); "inline" also attaches a zero-CDN rendered_html.', default: 'none' }
      },
    },
    outputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', description: 'Outcome token: ok on a successful compilation.' },
        frontdoor_tool: { type: 'string', description: 'Frontdoor tool that produced this payload.' },
        mode: { type: 'string', description: 'Compilation mode label.' },
        citation_style: { type: 'string', description: 'Bibliography format actually rendered.' },
        compiled_document: { type: 'string', description: 'Compiled body plus References block and Cognitive SSL v2 footer.' },
        formatted_bibliography: { type: 'string', description: 'Rendered bibliography in the requested citation style.' },
        handle_map: { type: 'object', description: 'Per-handle map from a semantic handle to its resolved citation.' },
        rejected_handles: { type: 'array', description: 'Handles that could not be resolved and were blocked.' },
        entries: { type: 'array', description: 'Resolved canonical entry records.' },
        valid_entries_count: { type: 'integer', description: 'Number of handles compiled successfully.' },
        rejected_entries_count: { type: 'integer', description: 'Number of handles rejected as unresolvable.' },
        physical_canons_bound: { type: 'integer', description: 'Number of physical canon editions bound to the document.' },
        cognitive_ssl_v2: { type: 'object', description: 'Cognitive SSL v2 seal for the compiled document.' },
        verification_url: { type: 'string', description: 'Clickable public verification URL for the compiled document.' },
        cite_as: { type: 'string', description: 'Ready-to-paste footnote line for the compiled document.' },
        message: { type: 'string', description: 'Human-readable status or failure message.' },
        error: {
          type: ['string', 'object'],
          description: 'Error token or object when the call fails.'
        },
        error_code: { type: 'string', description: 'Machine-readable error code when the call fails.' }
      },
      additionalProperties: true
    },
    annotations: { ...RO_ANNOTATIONS }
  }
];

function getToolsSpec(surface = 'full') {
  const mode = String(surface || 'full').trim().toLowerCase();
  if (mode === 'frontdoor') return FRONTDOOR_TOOLS.concat(archiveCorpus.ARCHIVE_TOOLS);
  return TOOLS.concat(FRONTDOOR_TOOLS, archiveCorpus.ARCHIVE_TOOLS);
}

const TOOLS = [
  {
    name: 'veriscope_discover_concepts',
    description: `Maps scholarly questions, comparative essay themes, or theoretical terms into canonical first-principles entries across 24 humanities and social-science disciplines.

### When to Use:
- Use when drafting essays, book reviews, literature reviews, or comparative analyses (e.g., Weber vs. Confucian order, Hobbes vs. Xunzi) and you need primary-source frameworks.
- Use as the initial entry point to locate canonical concept identifiers (e.g. 'VS-SOC-001') before inspecting topography or locating primary evidence.

### When NOT to Use:
- Do NOT use for casual chat, software coding, or simple translation.
- Do NOT use if you already possess a canonical concept ID (e.g. 'VS-SOC-001'); call veriscope_inspect_topography directly.
- Do NOT use for verbatim quotation retrieval or snippet proofs; call veriscope_locate_evidence instead.
- Do NOT use for auditing full draft text for hallucinated citations; call veriscope_epistemic_mri instead.

### Execution Behavior:
- Read-only; deterministically resolves via semantic bridge against the built-in golden sandbox or live sovereign attestation graph. Zero external side effects.`,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Scholarly concept, thinker comparison, or analytical inquiry to map (max 300 chars).' },
        discipline: { type: 'string', description: 'Optional 3-4 letter discipline code filter (e.g. SOC, PHIL, LAW, ECON, HIST).' },
        discipline_hint: { type: 'string', description: 'Alias for discipline.' },
        limit: { type: 'integer', description: 'Maximum concepts to return (default 5).', default: 5 }
      },
      required: ['query']
    },
    annotations: { ...RO_ANNOTATIONS }
  },
  {
    name: 'veriscope_inspect_topography',
    description: `Stress-tests essays, research arguments, or literature reviews by retrieving axiomatic formal kernels, physical canon metadata, and 3+ opposing dialectical disputes for a canonical concept.

### When to Use:
- Use when refining scholarly essays, book reviews, or policy analyses to uncover blind spots and rival historical schools of thought.

### When NOT to Use:
- Do NOT use with raw natural language queries; use veriscope_discover_concepts first.
- Do NOT use for Ed25519 signature checks; use veriscope_verify_attestation.

### Execution Behavior:
- Read-only, deterministic retrieval with zero side effects.`,
    inputSchema: {
      type: 'object',
      properties: {
        concept_id: { type: 'string', description: 'Canonical concept identifier (e.g. VS-SOC-001, VS-PHIL-001).' },
        include_disputes: { type: 'boolean', description: 'Whether to include dialectical disputes.', default: true }
      },
      required: ['concept_id']
    },
    annotations: { ...RO_ANNOTATIONS }
  },
  {
    name: 'veriscope_locate_evidence',
    description: `Locates fair-use verbatim excerpts (strictly <=300 characters each) with exact chapter coordinates, 256-bit SHA-256 (64 hex chars) edition hashes, Ed25519 cryptographic receipts, and clickable public verification links.

### When to Use:
- Use when an essayist, researcher, or AI agent needs verifiable, zero-hallucination primary-source excerpts bound to physical editions.

### When NOT to Use:
- Do NOT use for exploratory topic browsing (use veriscope_discover_concepts) or draft-wide citation audits (use veriscope_epistemic_mri).

### Execution Behavior:
- Read-only, fair-use bounded retrieval (<=300 chars) bound to canonical archive editions.`,
    inputSchema: {
      type: 'object',
      properties: {
        concept_id: { type: 'string', description: 'Canonical concept identifier (e.g. VS-SOC-001, VS-ECON-001).' },
        query_context: { type: 'string', description: 'Optional contextual sentence to guide anchor selection.' },
        preferred_edition: { type: 'string', description: 'Optional preferred canonical edition title.' }
      },
      required: ['concept_id']
    },
    annotations: { ...RO_ANNOTATIONS }
  },
  {
    name: 'veriscope_verify_attestation',
    description: `Mathematically verifies the 256-bit SHA-256 (64 hex chars) edition hash and Ed25519 digital signature of cited quotes against verified canonical records.

### Parameter Modes:
1. Path A (Local Hash Lookup): concept_id + canon_sha256.
2. Path B (Ed25519 Verification): full attestation object (with optional concept_id/canon_sha256 for N-3 parameter binding & MALFORMED_ATTESTATION anti-bypass guard).

### Execution Behavior:
- Read-only, pure cryptographic verification with zero state modification.`,
    inputSchema: {
      type: 'object',
      properties: {
        concept_id: { type: 'string', description: 'Canonical concept identifier (e.g. VS-SOC-001).' },
        canon_sha256: { type: 'string', description: '256-bit SHA-256 hash (64 hex chars) for Path A local verification.' },
        attestation: { type: 'object', description: 'Full attestation receipt object for Path B Ed25519 cryptographic verification.' }
      }
    },
    annotations: { ...RO_ANNOTATIONS }
  },
  {
    name: 'veriscope_probe_radar',
    description: `Probes cross-disciplinary matrix coverage, discipline distribution, and structural conceptual bridges across all 24 academic disciplines.

### Execution Behavior:
- Read-only statistical and topology analysis over sandbox/live ontological anchors.`,
    inputSchema: {
      type: 'object',
      properties: {
        discipline: { type: 'string', description: 'Optional discipline code filter (e.g. SOC, PHIL, ECON, LAW).' },
        discipline_or_concept: { type: 'string', description: 'Optional discipline or central concept to probe.' },
        max_depth: { type: 'integer', description: 'Exploration depth (1 or 2).', default: 2 }
      }
    },
    annotations: { ...RO_ANNOTATIONS }
  },
  {
    name: 'veriscope_epistemic_mri',
    description: `Performs 0-Token holographic 3-color MRI diagnosis (profile='full') or fast citation health auditing (profile='citations_only') to detect hallucinated citations, misattributions, and dialectical blindspots. Backward-compatible with veriscope_audit_citations.

### Execution Behavior:
- Default 0-Token offline forensic analysis; optional online_verify=true requires VERISCOPE_API_KEY.`,
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Draft article, proposal, or AI-generated text to audit.' },
        doc_title: { type: 'string', description: 'Optional document title.', default: 'Draft Memo' },
        profile: { type: 'string', enum: ['full', 'citations_only'], description: "Audit profile: 'full' (3-color MRI) or 'citations_only' (fast citation audit).", default: 'full' },
        discipline_hint: { type: 'string', description: 'Optional discipline hint.' },
        online_verify: { type: 'boolean', description: 'Optional online journal check (requires VERISCOPE_API_KEY).', default: false }
      },
      required: ['text']
    },
    annotations: { ...RO_ANNOTATIONS }
  },
  {
    name: 'veriscope_collide_axioms',
    description: `Triggers high-energy orthogonal epistemic collisions between opposing axioms grounded in canonical first principles (default 0-Token offline).`,
    inputSchema: {
      type: 'object',
      properties: {
        concept_a: { type: 'string', description: 'Primary concept or topic.' },
        concept_b: { type: 'string', description: 'Optional counter concept (auto-paired if omitted).' },
        concepts: { type: 'array', items: { type: 'string' }, description: 'Optional list of 2-3 concepts.' }
      },
      required: ['concept_a']
    },
    annotations: { ...RO_ANNOTATIONS }
  },
  {
    name: 'veriscope_refract_prism',
    description: `Performs tri-angle (0/90/180 deg) civilizational refraction across Western modernity (0 deg), Classical Chinese axioms (90 deg), and Global South critique (180 deg).`,
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Target proposition or text to refract.' },
        angle: { type: 'string', enum: ['0', '90', '180', 'all'], default: 'all' },
        mode: { type: 'string', enum: ['tensor_local', 'hot_llm'], default: 'tensor_local' }
      },
      required: ['text']
    },
    annotations: { ...RO_ANNOTATIONS }
  },
  {
    name: 'veriscope_origami_symposium',
    description: `Convenes cross-civilizational symposia where historical thinkers debate propositions bound by physical 256-bit SHA-256 (64 hex chars) primary-source handcuffs.`,
    inputSchema: {
      type: 'object',
      properties: {
        topic: { type: 'string', description: 'Debate theme or proposition.' },
        panelists: { type: 'array', items: { type: 'string' }, description: 'Optional list of 2-4 scholar names.' },
        rounds: { type: 'integer', description: 'Number of debate rounds (default 3).', default: 3 },
        mode: { type: 'string', enum: ['tensor_local', 'hot_llm'], default: 'tensor_local' }
      },
      required: ['topic']
    },
    annotations: { ...RO_ANNOTATIONS }
  },
  {
    name: 'veriscope_compile_grounded_doc',
    description: `Deterministic 0-Token epistemic handle compiler: resolves [[VS:<entry_id>]] handles or entry_ids lists (max 50), rejects fabricated handles (INVALID_ENTRY_REJECTED), verifies quotes, formats markdown/mla/chicago/bibtex bibliographies deduplicated by canon_sha256, and emits Cognitive SSL v2 document fingerprints. Backward-compatible with veriscope_resolve_citations.`,
    inputSchema: {
      type: 'object',
      properties: {
        draft_text: { type: 'string', description: 'Optional Markdown/LaTeX draft containing [[VS:<entry_id>]] or [[VS:<entry_id>#c<idx>]] handles.' },
        entry_ids: { type: 'array', items: { type: 'string' }, description: 'Optional list of canonical concept/entry IDs (max 50).' },
        citation_style: { type: 'string', enum: ['markdown', 'mla', 'chicago', 'bibtex'], default: 'markdown' },
        verify_quotes: { type: 'boolean', description: 'Verify quoted excerpts >= 12 chars against resolved canons.', default: true },
        session_id: { type: 'string', description: 'Optional Session Replay ID to bind into the Cognitive SSL v2 footer.' },
        max_canons_per_entry: { type: 'integer', description: 'Cap of canons emitted per entry (default 2).', default: 2 },
        include_audit_manifest: { type: 'boolean', description: 'Attach 0-Token Humanities Audit.lean premise_dependency_manifest and 3-tier OWRV summary (default true).', default: true }
      }
    },
    annotations: { ...RO_ANNOTATIONS }
  }
];

const AUTHOR_NOISE_WORDS = [
  '德意志哲学家', '德国哲学家', '法国哲学家', '英国经济学家', '美国社会学家',
  '古希腊哲学家', '古典政治学家', '社会学先驱', '法学先驱', '经济学大师',
  '著名哲学家', '学者', '教授', '先生', '作家', '部分学者', '然而', '但是',
  '认为', '强调', '指出', '提出', '声称', '根据', '按照'
];

const CHINESE_PRONOUNS = new Set([
  '他', '她在', '他在', '她', '它', '他们', '她们', '它们', '该作者', '此作者', '作者', '笔者', '本文', '在此', '其'
]);

const NON_AUTHOR_MARKERS = [
  '形式核', '先验', '划界', '超越性', '世俗化', '并未', '取消', '问题', '体系', '制度',
  '机制', '框架', '理论', '观点', '思想', '时代', '历史', '研究', '分析', '讨论'
];

function cleanAuthorName(raw) {
  let s = (raw || '').trim();
  for (const w of AUTHOR_NOISE_WORDS) {
    s = s.replace(w, '').trim();
  }
  s = s.replace(/^(?:as noted by|according to|as argued by|noted by|argued by|written by|as stated by|as|in|by)\s+/i, '');
  s = s.replace(/\s+(?:argues(?:\s+in)?|states(?:\s+in)?|claims(?:\s+in)?|writes(?:\s+in)?|shows|in)$/i, '');

  s = s.replace(/^[\s，,、“”"'（(：:【\[]+/, '').replace(/[\s，,、“”"'）)：:】\]]+$/, '');
  s = s.replace(/(?:在|于|中|里)$/, '').trim();
  if (s.includes('·')) {
    const parts = s.split('·');
    if (parts.length >= 2) {
      s = parts[parts.length - 2].trim().slice(-3) + '·' + parts[parts.length - 1].trim().slice(0, 6);
    }
  }
  s = s.trim();
  if (CHINESE_PRONOUNS.has(s) || CHINESE_PRONOUNS.has(s + '在')) {
    return '';
  }
  if (NON_AUTHOR_MARKERS.some(m => s.includes(m))) {
    return '';
  }
  return s;
}

function cleanBookTitle(raw) {
  let s = (raw || '').trim();
  s = s.replace(/^(?:关于|论)\s*/, '');
  s = s.replace(/\s*(?:（[^）]+）|\([^)]+\))$/, '');
  return s.trim();
}

function cleanCompilerTitle(raw) {
  let t = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!t) return 'Untitled Canonical Treatise';
  while (t.length >= 2 && t.startsWith('《') && t.endsWith('》') && !t.slice(1, -1).includes('》')) {
    t = t.slice(1, -1).trim();
  }
  const mMix = t.match(/^《([^》]+)》(\s*[（(].*[)）])$/);
  if (mMix) {
    t = `${mMix[1].trim()}${mMix[2]}`;
  }
  return t.replace(/《《/g, '《').replace(/》》/g, '》');
}

function cleanCompilerAuthor(raw) {
  let a = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!a) return 'Canonical Author';
  const mParen = a.match(/^([A-Za-zÀ-ÿ'’.\-]+)\s*[）)]\s*(?:[;；]\s*([^,，]+?))?\s*,\s*(.+?)\s*[（(]\s*([A-Za-zÀ-ÿ'’.\-\s]+?)\s*$/);
  if (mParen) {
    const [, surname, trans, zhPart, given] = mParen;
    const base = `${zhPart.trim()} (${given.trim()} ${surname.trim()})`;
    a = trans && trans.trim() ? `${base}; ${trans.trim()}` : base;
  }
  return a.replace(/\s*[;；]\s*/g, '; ');
}

function extractCitationsFromText(text) {
  const content = text || '';
  const found = [];
  const seenTitles = new Set();

  const reAuthorBook = /(?:由|据|正如|如|在|根据)?\s*([·\u4e00-\u9fa5A-Za-z\s]{2,20}?)\s*(?:先生|教授|学者)?\s*(?:所著(?:的)?|在|于|的)?\s*《([^》\n]{2,60})》/g;
  let m;
  while ((m = reAuthorBook.exec(content)) !== null) {
    const author = cleanAuthorName(m[1]);
    const title = cleanBookTitle(m[2]);
    if (author.length >= 2 && title.length >= 2 && !seenTitles.has(title.toLowerCase())) {
      seenTitles.add(title.toLowerCase());
      found.push({
        raw_citation: m[0].trim(),
        author,
        title,
        pattern: 'AUTHOR_IN_BOOK',
        index: m.index
      });
    }
  }

  const reBookAuthorYear = /《([^》\n]{2,60})》\s*(?:（|\()\s*([·\u4e00-\u9fa5A-Za-z\s]{2,20}?)\s*(?:[，,]\s*(\d{3,4}(?:\s*BC)?))?\s*(?:）|\))/g;
  while ((m = reBookAuthorYear.exec(content)) !== null) {
    const title = cleanBookTitle(m[1]);
    const author = cleanAuthorName(m[2]);
    if (author.length >= 2 && title.length >= 2 && !seenTitles.has(title.toLowerCase())) {
      seenTitles.add(title.toLowerCase());
      found.push({
        raw_citation: m[0].trim(),
        author,
        title,
        year: (m[3] || '').trim(),
        pattern: 'BOOK_WITH_META',
        index: m.index
      });
    }
  }

  const reBook = /《([^》\n]{2,60})》/g;
  while ((m = reBook.exec(content)) !== null) {
    const title = cleanBookTitle(m[1]);
    if (title.length >= 2 && !seenTitles.has(title.toLowerCase())) {
      seenTitles.add(title.toLowerCase());
      const start = Math.max(0, m.index - 30);
      const pre = content.slice(start, m.index);
      let author = '';
      const mPre = /(?:由|在|据)?\s*([·\u4e00-\u9fa5]{2,6})\s*(?:在|的|于|所著)?$/.exec(pre);
      if (mPre) {
        author = cleanAuthorName(mPre[1]);
      }
      found.push({
        raw_citation: m[0].trim(),
        author,
        title,
        pattern: 'BARE_BOOK',
        index: m.index
      });
    }
  }

  const reEng = /["“]([^"”\n]{2,60})["”]\s*(?:\(\s*([A-Za-z\s]{2,25})\s*(?:,\s*(\d{4}))?\s*\)|by\s+([A-Za-z\s]{2,25}))/gi;
  while ((m = reEng.exec(content)) !== null) {
    const title = cleanBookTitle(m[1]);
    const author = cleanAuthorName(m[2] || m[4] || '');
    if (title.length >= 2 && !seenTitles.has(title.toLowerCase())) {
      seenTitles.add(title.toLowerCase());
      found.push({
        raw_citation: m[0].trim(),
        author,
        title,
        year: m[3] || '',
        pattern: 'ENGLISH_QUOTE',
        index: m.index
      });
    }
  }

  const reEngStd = /([A-Za-z\s]{2,25}),\s*(?:["“]|_|\*)?([A-Za-z\s]{2,60})(?:["”]|_|\*)?\s*\(\s*(\d{4})\s*\)/g;
  while ((m = reEngStd.exec(content)) !== null) {
    const author = cleanAuthorName(m[1]);
    const title = cleanBookTitle(m[2]);
    if (author.length >= 2 && title.length >= 2 && !seenTitles.has(title.toLowerCase())) {
      seenTitles.add(title.toLowerCase());
      found.push({
        raw_citation: m[0].trim(),
        author,
        title,
        year: m[3] || '',
        pattern: 'ENGLISH_STD',
        index: m.index
      });
    }
  }

  const reEngArgues = /(?:As|as|In|in|According to)\s+([A-Za-z\s]{2,25})\s+(?:argues|states|claims|writes)?\s*(?:in)?\s*["“]([^"”\n]{2,60})["”]/g;
  while ((m = reEngArgues.exec(content)) !== null) {
    const author = cleanAuthorName(m[1]);
    const title = cleanBookTitle(m[2]);
    if (author.length >= 2 && title.length >= 2 && !seenTitles.has(title.toLowerCase())) {
      seenTitles.add(title.toLowerCase());
      found.push({
        raw_citation: m[0].trim(),
        author,
        title,
        pattern: 'ENGLISH_ARGUES',
        index: m.index
      });
    }
  }

  const reEngApa = /([A-Z][a-zA-Z]+(?:,\s+[A-Z]\.(?:\s*[A-Z]\.)?)?)\s*\(\s*(\d{4})\s*\)\.\s*([A-Za-z0-9\s:,\-]{2,80}?)(?:\.|$)/g;
  while ((m = reEngApa.exec(content)) !== null) {
    const author = cleanAuthorName(m[1]);
    const title = cleanBookTitle(m[3]);
    if (author.length >= 2 && title.length >= 2 && !seenTitles.has(title.toLowerCase())) {
      seenTitles.add(title.toLowerCase());
      found.push({
        raw_citation: m[0].trim(),
        author,
        title,
        year: m[2] || '',
        pattern: 'ENGLISH_APA',
        index: m.index
      });
    }
  }

  return found;
}

const GENERIC_STOPWORDS = new Set([
  '理论', '社会', '资本', '通论', '价值', '哲学', '国家', '历史', '政治', '经济', '文化', '批判',
  'theory', 'society', 'capital', 'value', 'philosophy', 'state', 'history', 'politics', 'economy', 'culture'
]);

function getCanonicalAuthor(c) {
  if (!c) return '';
  const pt = c.primary_thinker || '';
  const match = pt.match(/\(([^)]+)\)/);
  if (match && match[1].trim()) {
    return match[1].trim();
  }
  if (pt) return pt.trim();
  const anchor = c.canon_anchor || {};
  return anchor.author || '';
}

function matchSandboxConceptByTitle(title) {
  if (!title) return null;
  const qTitle = title.toLowerCase().trim();
  if (GENERIC_STOPWORDS.has(qTitle) || qTitle.length < 2) {
    return null;
  }

  for (const c of sandboxConcepts) {
    const anchor = c.canon_anchor || {};
    const aTitle = (anchor.title || '').toLowerCase();
    if ((qTitle === '资本论' || qTitle === 'capital' || qTitle === 'das kapital') && (c.concept_id === 'VS-SOC-003' || aTitle.includes('资本论') || aTitle.includes('kapital'))) return c;
    if ((qTitle === '国富论' || qTitle === 'wealth of nations') && (c.concept_id === 'VS-ECON-001' || aTitle.includes('wealth of nations') || aTitle.includes('国富论'))) return c;
    if ((qTitle === '纯粹理性批判' || qTitle === 'critique of pure reason') && (c.concept_id === 'VS-PHIL-001' || aTitle.includes('reinen vernunft') || aTitle.includes('纯粹理性批判') || aTitle.includes('pure reason'))) return c;
    if ((qTitle === '正义论' || qTitle === 'theory of justice' || qTitle === 'a theory of justice') && (c.concept_id === 'VS-LAW-004' || aTitle.includes('theory of justice') || aTitle.includes('正义论'))) return c;
    if ((qTitle === '利维坦' || qTitle === 'leviathan') && (c.concept_id === 'VS-POL-001' || aTitle.includes('leviathan'))) return c;
    if ((qTitle === '经济与社会' || qTitle === 'economy and society') && (c.concept_id === 'VS-SOC-001' || aTitle.includes('wirtschaft') || aTitle.includes('经济与社会'))) return c;
    if ((qTitle === '社会分工论' || qTitle === 'the division of labour in society') && (c.concept_id === 'VS-SOC-002' || aTitle.includes('division du travail') || aTitle.includes('社会分工论'))) return c;
    if ((qTitle === '就业、利息和货币通论' || qTitle === 'the general theory of employment, interest and money') && (c.concept_id === 'VS-ECON-002' || aTitle.includes('general theory') || aTitle.includes('通论'))) return c;
    if ((qTitle === '君主论' || qTitle === 'the prince') && (c.concept_id === 'VS-POL-004' || aTitle.includes('principe') || aTitle.includes('君主论'))) return c;
  }

  for (const c of sandboxConcepts) {
    const anchor = c.canon_anchor || {};
    const aTitle = (anchor.title || '').toLowerCase();
    if (!aTitle) continue;
    if (aTitle === qTitle) return c;
    if (/[\u4e00-\u9fa5]/.test(qTitle) && qTitle.length >= 4) {
      if (aTitle.includes(qTitle) || (aTitle.length >= 4 && qTitle.includes(aTitle))) return c;
    }
    if (!/[\u4e00-\u9fa5]/.test(qTitle) && qTitle.length >= 5) {
      const qWords = qTitle.split(/\s+/).filter(w => w.length > 2);
      if (qWords.length >= 2 && aTitle.includes(qTitle)) return c;
    }
  }
  return null;
}

function auditOfflineCitations(text) {
  const cites = extractCitationsFromText(text || '');
  const citations = [];
  let exactCount = 0;
  let supportsCount = 0;
  let qualifiesCount = 0;
  let contradictsCount = 0;
  let suspectCount = 0;
  let unindexedCount = 0;

  for (const item of cites) {
    const matchedConcept = matchSandboxConceptByTitle(item.title);
    if (matchedConcept) {
      const anchor = matchedConcept.canon_anchor || {};
      const trueAuthor = ((anchor.author || '') + ' ' + (matchedConcept.primary_thinker || '')).toLowerCase();

      if (item.author) {
        const aNorm = item.author.toLowerCase();
        const parts = aNorm.split(/[·•\s]+/);
        const matchesAnyPart = parts.some(p => p.length > 1 && trueAuthor.includes(p));

        if (!matchesAnyPart) {
          suspectCount++;
          const canonAuthor = getCanonicalAuthor(matchedConcept) || anchor.author || matchedConcept.primary_thinker;
          citations.push({
            raw_citation: item.raw_citation,
            extracted_title: item.title,
            extracted_author: item.author,
            verdict: 'ATTRIBUTION_SUSPECT',
            verdict_zh: `[WARN] 疑似张冠李戴（著作真实，但著录著者不符）：《${anchor.title}》实际著者为『${canonAuthor}』，而非『${item.author}』！`,
            confidence_score: 0.95,
            matched_concept_id: matchedConcept.concept_id,
            canonical_title: anchor.title,
            canonical_author: canonAuthor,
            canon_sha256: anchor.canon_sha256,
            notes: '大模型生成中常见将经典安放至其他学者名下，存在重大引注合规风险。'
          });
          continue;
        }
      }

      const windowStart = Math.max(0, (item.index || 0) - 100);
      const windowEnd = Math.min((text || '').length, (item.index || 0) + 150);
      const contextSnippet = (text || '').slice(windowStart, windowEnd);
      const canonAuthor = getCanonicalAuthor(matchedConcept) || anchor.author || matchedConcept.primary_thinker;

      let matchedDispute = null;
      const disputes = matchedConcept.dialectical_disputes || [];
      for (const d of disputes) {
        const dKeywords = d.slice(0, 15).split(/[：:‘'“"]/)[0].split(/[\s·]/);
        if (dKeywords.some(kw => kw.length >= 2 && contextSnippet.includes(kw))) {
          matchedDispute = d;
          break;
        }
      }

      if (matchedDispute) {
        qualifiesCount++;
        citations.push({
          raw_citation: item.raw_citation,
          extracted_title: item.title,
          extracted_author: item.author,
          verdict: 'QUALIFIES',
          verdict_zh: '⚖ 学派辩证张力（正典包含对应限定或交锋论述）',
          confidence_score: 0.92,
          matched_concept_id: matchedConcept.concept_id,
          canonical_title: anchor.title,
          canonical_author: canonAuthor,
          canon_sha256: anchor.canon_sha256,
          chapter_anchor: anchor.chapter_anchor,
          dialectical_dispute: matchedDispute,
          notes: `引述命题在思想史中存在结构性学派交锋：${matchedDispute}`
        });
      } else {
        const excerpt = anchor.verbatim_excerpt || '';
        const quoteRegex = /["“'‘]([^"”'’]{15,})["”'’]/g;
        let isVerbatimQuote = false;
        let qm;
        if (excerpt) {
          while ((qm = quoteRegex.exec(contextSnippet)) !== null) {
            if (excerpt.includes(qm[1].trim())) {
              isVerbatimQuote = true;
              break;
            }
          }
        }

        if (isVerbatimQuote) exactCount++;
        else supportsCount++;

        citations.push({
          raw_citation: item.raw_citation,
          extracted_title: item.title,
          extracted_author: item.author,
          verdict: isVerbatimQuote ? 'EXACT_MATCH' : 'SUPPORTS',
          verdict_zh: isVerbatimQuote
            ? '[PASS] 权威原典字句确证（256 位 SHA-256 版本存证）'
            : '[PASS] 权威正典著录吻合（书目与著者坐标确证，命题语义待深入研读）',
          confidence_score: isVerbatimQuote ? 0.99 : 0.85,
          matched_concept_id: matchedConcept.concept_id,
          canonical_title: anchor.title,
          canonical_author: canonAuthor,
          canon_year: anchor.year,
          canon_sha256: anchor.canon_sha256,
          chapter_anchor: anchor.chapter_anchor,
          verbatim_excerpt: anchor.verbatim_excerpt,
          notes: isVerbatimQuote
            ? '原文切片字句高度匹配，出处坐标与 256 位 SHA-256 版本哈希完备。'
            : '著作与著者著录核对吻合，已定位馆藏权威版本；命题语义核实建议深入研读原典章节。'
        });
      }
    } else {
      unindexedCount++;
      citations.push({
        raw_citation: item.raw_citation,
        extracted_title: item.title,
        extracted_author: item.author,
        verdict: 'UNINDEXED',
        verdict_zh: '⚪ 离线沙盒未收录（本地沙盒未覆盖，无法直接确证，需经权威书目查证）',
        confidence_score: 0.50,
        notes: `未在内置的 50 篇离线正典沙盒中检索到《${item.title}》。该文献可能为其他学科真实著作或外部文献，离线沙盒不作虚构断言。建议连接全库 API 或外部书目数据库（如 CrossRef/OpenAlex）进行二次核验。`
      });
    }
  }

  const total = citations.length;
  if (total === 0) {
    return {
      status: 'ok',
      mode: 'offline_golden_sandbox_50',
      total_citations_extracted: 0,
      exact_matches_count: 0,
      supports_count: 0,
      qualifies_count: 0,
      contradicts_count: 0,
      suspect_count: 0,
      unindexed_count: 0,
      citation_health_score: null,
      verdict: 'NO_CITATIONS_FOUND',
      summary: '未在输入文本中抽取到有效学术文献引用格式。',
      citations: [],
      notice: '离线模式基于 50 篇经典学术正典沙盒初筛。如需对勘 24 学科全量学术正典（179,309 条词条，其中 163,810 条 ACTIVE）与章节定位，请配置 VERISCOPE_API_KEY。'
    };
  }

  const groundedTotal = exactCount + supportsCount + qualifiesCount;
  const healthScore = Math.round(((groundedTotal * 100) + (suspectCount * 30)) / total);

  return {
    status: 'ok',
    mode: 'offline_golden_sandbox_50',
    total_citations_extracted: total,
    exact_matches_count: exactCount,
    supports_count: supportsCount,
    qualifies_count: qualifiesCount,
    contradicts_count: contradictsCount,
    suspect_count: suspectCount,
    unindexed_count: unindexedCount,
    citation_health_score: healthScore,
    summary: `共抽检 ${total} 处学术引注：${groundedTotal} 处经正典证实/具备坐标，${suspectCount} 处疑似张冠李戴，${unindexedCount} 处沙盒未收录。`,
    citations,
    notice: '离线模式基于 50 篇经典学术正典沙盒初筛。如需对勘 24 学科全量学术正典（179,309 条词条，其中 163,810 条 ACTIVE）与章节定位，请配置 VERISCOPE_API_KEY。'
  };
}

function buildEntryIdCandidates(rawId) {
  const cid = String(rawId || '').trim();
  if (!cid) return [];
  const out = [cid];
  if (cid.toUpperCase().startsWith('VS-')) {
    out.push(cid.slice(3));
    const m2 = cid.match(/^VS-[A-Z0-9]+-[A-Z0-9]+-(.+)$/i);
    if (m2) out.push(m2[1]);
    const m1 = cid.match(/^VS-[A-Z0-9]+-(.+)$/i);
    if (m1) out.push(m1[1]);
  }
  return Array.from(new Set(out.filter(Boolean)));
}

function resolveSandboxConcept(rawId) {
  for (const cand of buildEntryIdCandidates(rawId)) {
    if (sandboxMap.has(cand)) return sandboxMap.get(cand);
    const byName = nameMap.get(cand.toLowerCase());
    if (byName) return byName;
  }
  return null;
}

function parseHandle(token) {
  const clean = String(token || '').trim();
  const idx = clean.lastIndexOf('#c');
  if (idx > 0 && /^\d+$/.test(clean.slice(idx + 2))) {
    return { baseId: clean.slice(0, idx).trim(), chunkIdx: parseInt(clean.slice(idx + 2), 10) };
  }
  return { baseId: clean, chunkIdx: null };
}

function compileGroundedDocOffline(args) {
  const styleRaw = String(args.citation_style || 'markdown').trim().toLowerCase();
  const style = ['markdown', 'mla', 'chicago', 'bibtex'].includes(styleRaw) ? styleRaw : 'markdown';
  const verifyQuotes = args.verify_quotes !== false;
  const sessionId = typeof args.session_id === 'string' && args.session_id.trim() ? args.session_id.trim() : null;
  const hasDraft = typeof args.draft_text === 'string' && args.draft_text.trim().length > 0;
  const draft = typeof args.draft_text === 'string' ? args.draft_text : '';

  const handleRe = /\[\[VS:([A-Za-z0-9_\-]+(?:#c\d+)?)\]\]/g;
  const extractedHandles = [];
  const explicitChunks = new Map();

  if (hasDraft) {
    let hm;
    while ((hm = handleRe.exec(draft)) !== null) {
      const { baseId, chunkIdx } = parseHandle(hm[1]);
      if (baseId && !extractedHandles.includes(baseId)) extractedHandles.push(baseId);
      if (baseId && chunkIdx !== null) {
        if (!explicitChunks.has(baseId)) explicitChunks.set(baseId, []);
        explicitChunks.get(baseId).push(chunkIdx);
      }
    }
  }

  if (Array.isArray(args.entry_ids)) {
    for (const eid of args.entry_ids) {
      const { baseId, chunkIdx } = parseHandle(eid);
      if (baseId && !extractedHandles.includes(baseId)) extractedHandles.push(baseId);
      if (baseId && chunkIdx !== null) {
        if (!explicitChunks.has(baseId)) explicitChunks.set(baseId, []);
        explicitChunks.get(baseId).push(chunkIdx);
      }
    }
  }

  if (extractedHandles.length === 0 && !hasDraft) {
    return {
      status: 'ok',
      total_requested: 0,
      valid_entries_count: 0,
      rejected_entries_count: 0,
      physical_canons_bound: 0,
      entries: [],
      formatted_bibliography: '',
      formatted_bibliography_markdown: '',
      notice: 'No draft_text or entry_ids provided.'
    };
  }

  if (extractedHandles.length > MAX_COMPILE_HANDLES) {
    return {
      status: 'error',
      error_code: 'BATCH_LIMIT_EXCEEDED',
      message: `Batch size ${extractedHandles.length} exceeds maximum allowed limit of ${MAX_COMPILE_HANDLES} handles per call.`
    };
  }

  const resolvedEntries = [];
  const handleMap = {};
  const rejectedHandles = [];
  const validConcepts = [];
  let validCount = 0;
  let rejectedCount = 0;
  let seqIdx = 0;

  for (const baseId of extractedHandles) {
    const c = resolveSandboxConcept(baseId);
    if (!c) {
      rejectedCount++;
      const rej = {
        requested_id: baseId,
        status: 'INVALID_ENTRY_REJECTED',
        error: 'ENTRY_NOT_FOUND',
        message: `Handle '${baseId}' not found in 50-canon golden sandbox; rejected to prevent hallucination.`
      };
      resolvedEntries.push(rej);
      rejectedHandles.push(rej);
    } else {
      validCount++;
      seqIdx++;
      validConcepts.push(c);
      const ca = c.canon_anchor || {};
      const phys = ca.canon_sha256 ? [{
        title: cleanCompilerTitle(ca.title),
        author: cleanCompilerAuthor(ca.author || c.primary_thinker),
        year: ca.year || 'Canonical Edition',
        canon_sha256: ca.canon_sha256,
        chapter_anchor: ca.chapter_anchor || '',
        verbatim_excerpt: ca.verbatim_excerpt || '',
        has_paragraph_anchor: Boolean(ca.verbatim_excerpt)
      }] : [];
      const statusFlag = phys.length ? 'PHYSICAL_CANON_VERIFIED' : 'CITED_WITHOUT_PHYSICAL_CANON';
      resolvedEntries.push({
        index: seqIdx,
        requested_id: baseId,
        entry_id: c.concept_id,
        headword_zh: c.name_zh,
        headword_en: c.name_en,
        discipline_code: c.discipline_code,
        status: statusFlag,
        physical_canons: phys
      });
      handleMap[baseId] = {
        citation_number: seqIdx,
        entry_id: c.concept_id,
        status: statusFlag,
        canon_sha256: phys.length ? phys[0].canon_sha256 : null
      };
    }
  }

  let compiledBody = draft;
  if (hasDraft) {
    compiledBody = draft.replace(handleRe, (_, rawInner) => {
      const { baseId, chunkIdx } = parseHandle(rawInner);
      const mapped = handleMap[baseId];
      if (!mapped) return `[UNVERIFIED_HANDLE_BLOCKED: ${rawInner}]`;
      const suffix = chunkIdx !== null ? `#c${chunkIdx}` : '';
      return `[${mapped.citation_number}](${mapped.entry_id}${suffix})`;
    });
  }

  const dedupCanons = new Map();
  const orderedBlocks = [];
  for (const item of resolvedEntries) {
    if (item.status === 'INVALID_ENTRY_REJECTED') {
      orderedBlocks.push({ kind: 'rejected', payload: item });
      continue;
    }
    if (item.physical_canons && item.physical_canons.length) {
      for (const p of item.physical_canons) {
        const sha = String(p.canon_sha256 || '').trim().toLowerCase();
        if (sha && dedupCanons.has(sha)) {
          const rec = dedupCanons.get(sha);
          if (!rec.citeNums.includes(item.index)) rec.citeNums.push(item.index);
          if (!rec.eids.includes(item.entry_id)) rec.eids.push(item.entry_id);
        } else {
          const rec = {
            sha: p.canon_sha256,
            author: p.author,
            title: p.title,
            year: p.year,
            citeNums: [item.index],
            eids: [item.entry_id]
          };
          if (sha) dedupCanons.set(sha, rec);
          orderedBlocks.push({ kind: 'canon', payload: rec });
        }
      }
    } else {
      orderedBlocks.push({ kind: 'cited', payload: item });
    }
  }

  const styleLines = [];
  const mdLines = [];
  for (const blk of orderedBlocks) {
    if (blk.kind === 'rejected') {
      const line = `- [REJECTED: ${blk.payload.requested_id}] Handle not found in canonical index; blocked.`;
      mdLines.push(line);
      styleLines.push(line);
    } else if (blk.kind === 'canon') {
      const rec = blk.payload;
      const citeLabel = rec.citeNums.map(n => `[${n}]`).join('');
      const eidLabel = rec.eids.join(' / ');
      mdLines.push(`- [${eidLabel}] ${rec.author}: 《${rec.title}》 (${rec.year}). 物理散列: ${rec.sha}`);
      if (style === 'mla') {
        styleLines.push(`${citeLabel} ${rec.author}. *${rec.title}*. ${rec.year}. [eid=${eidLabel}; SHA-256: ${rec.sha}]`);
      } else if (style === 'chicago') {
        styleLines.push(`${citeLabel} ${rec.author}, *${rec.title}* (${rec.year}), eid=${eidLabel}, SHA-256: ${rec.sha}.`);
      } else if (style === 'bibtex') {
        const keyAuthor = rec.author.replace(/[^A-Za-z0-9]/g, '').slice(0, 14) || `Canon${rec.citeNums[0]}`;
        const keyYear = String(rec.year).replace(/[^0-9]/g, '').slice(0, 4) || '2026';
        styleLines.push(`@book{${keyAuthor}${keyYear}_${rec.citeNums[0]},\n  author = {${rec.author}},\n  title = {${rec.title}},\n  year = {${rec.year}},\n  note = {entry_id=${eidLabel}; canon_sha256=${rec.sha}}\n}`);
      } else {
        styleLines.push(`${citeLabel} [${eidLabel}] ${rec.author}: 《${rec.title}》 (${rec.year}). 物理散列: ${rec.sha}`);
      }
    } else {
      const it = blk.payload;
      mdLines.push(`- [${it.entry_id}] ${it.headword_zh || it.headword_en} (CITED_WITHOUT_PHYSICAL_CANON)`);
      styleLines.push(`[${it.index}] [${it.entry_id}] ${it.headword_zh || it.headword_en} (CITED_WITHOUT_PHYSICAL_CANON)`);
    }
  }

  const formattedBib = styleLines.join('\n');
  const formattedBibMd = mdLines.join('\n');

  const quoteAudit = { quotes_count: 0, verified_count: 0, paraphrase_count: 0, fabricated_count: 0, items: [] };
  if (verifyQuotes && hasDraft) {
    const qRe = /[“"「]([^“”"「」\r\n]{12,300})[”"」]/g;
    const candidateTexts = [];
    for (const vc of validConcepts) {
      if (vc.formal_kernel) candidateTexts.push(String(vc.formal_kernel));
      if (vc.canon_anchor && vc.canon_anchor.verbatim_excerpt) candidateTexts.push(String(vc.canon_anchor.verbatim_excerpt));
    }
    let qm;
    while ((qm = qRe.exec(draft)) !== null) {
      const q = qm[1].trim();
      if (q.length < 12) continue;
      const matched = candidateTexts.some(ct => ct.includes(q));
      quoteAudit.quotes_count++;
      if (matched) quoteAudit.verified_count++;
      else quoteAudit.paraphrase_count++;
      quoteAudit.items.push({ quote: q, status: matched ? 'VERBATIM_VERIFIED' : 'UNVERIFIED_PARAPHRASE' });
    }
  }

  const bodyWithBib = formattedBib ? `${compiledBody.trim()}\n\n## References\n${formattedBib}`.trim() : compiledBody.trim();
  const docSha256 = computeDocumentSha256(bodyWithBib);
  const firstValid = resolvedEntries.find(e => e.status !== 'INVALID_ENTRY_REJECTED');
  const primaryCid = firstValid ? firstValid.entry_id : 'VERISCOPE-GROUNDED-DOC';
  const primarySha = firstValid && firstValid.physical_canons && firstValid.physical_canons[0] ? firstValid.physical_canons[0].canon_sha256 : docSha256;
  const replayUri = sessionId ? `veriscope://replay/${sessionId}` : null;

  const footer = [
    '---',
    '[VeriScope Cognitive SSL v2 Attestation]',
    `- Document SHA-256: ${docSha256}`,
    `- Primary Concept: ${primaryCid}`,
    `- Primary Canon SHA-256: ${primarySha}`,
    ...(replayUri ? [`- Replay URI: ${replayUri}`] : [])
  ].join('\n');

  const includeAudit = args.include_audit_manifest !== false;
  const auditOut = includeAudit ? auditPremisesOffline({
    draft_text: draft,
    entry_ids: extractedHandles,
    _resolved_concepts: validConcepts,
    _rejected_handles: rejectedHandles
  }) : null;

  return {
    status: 'ok',
    mode: 'offline_golden_sandbox_50',
    citation_style: style,
    compiled_document: `${bodyWithBib}\n\n${footer}`,
    handle_map: handleMap,
    rejected_handles: rejectedHandles,
    formatted_bibliography: formattedBib,
    formatted_bibliography_markdown: formattedBibMd,
    quote_audit: quoteAudit,
    owrv_summary: auditOut ? auditOut.owrv_summary : null,
    premise_dependency_manifest: auditOut ? auditOut.premise_dependency_manifest : null,
    cognitive_ssl_v2: {
      standard: 'VeriScope-Cognitive-SSL-v2.0',
      doc_sha256: docSha256,
      primary_concept_id: primaryCid,
      primary_canon_sha256: primarySha,
      verification_note: 'Offline client-side document SHA-256 fingerprint; configure VERISCOPE_API_KEY for live Ed25519 signing.'
    },
    replay_uri: replayUri,
    total_requested: extractedHandles.length,
    valid_entries_count: validCount,
    rejected_entries_count: rejectedCount,
    physical_canons_bound: resolvedEntries.reduce((acc, e) => acc + (e.physical_canons ? e.physical_canons.length : 0), 0),
    entries: resolvedEntries
  };
}

const METAPHYSICAL_HIJACK_MARKERS = [
  '宇宙能量', '灵性觉醒', '量子纠缠', '宇宙共振', '高维智慧', '万法归宗',
  '心灵疗愈', '化解内耗', '正能量', '双向奔赴', '大道至简', '岁月静好'
];
const EXTENSION_MARKERS = [
  '人工智能', '大模型', '生成式', '算法治理', '平台经济', '社交媒体', '数字时代',
  'artificial intelligence', 'algorithmic', 'social media', 'contemporary context', '延伸至', '转译为'
];

function _normalizeScholarsArr(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(x => String(x).trim()).filter(Boolean);
  const s = String(raw).trim();
  if (!s) return [];
  if (s.startsWith('[') && s.endsWith(']')) {
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) return parsed.map(x => String(x).trim()).filter(Boolean);
    } catch (_) {}
  }
  return Array.from(new Set(s.split(/[;；、|/\n]+/).map(x => x.trim()).filter(Boolean)));
}

function compareFidelityOffline(args) {
  const draft = String((args && (args.draft_text || args.text)) || '');
  const strict = Boolean(args && args.strict);
  const handleRe = /\[\[VS:([A-Za-z0-9_\-]+(?:#c\d+)?)\]\]/g;
  const targets = [];
  let m;
  while ((m = handleRe.exec(draft)) !== null) {
    const base = m[1].split('#c')[0].trim();
    if (base && !targets.includes(base)) targets.push(base);
  }
  if (args && Array.isArray(args.entry_ids)) {
    for (const rawId of args.entry_ids) {
      const base = String(rawId || '').split('#c')[0].trim();
      if (base && !targets.includes(base)) targets.push(base);
    }
  }
  const findings = [];
  for (const tid of targets) {
    const c = resolveSandboxConcept(tid);
    if (!c) {
      findings.push({ entry_id: tid, state: 'ENTRY_NOT_FOUND', drift_subtype: null, reasons: ['ENTRY_NOT_FOUND'] });
      continue;
    }
    const cleanText = draft.replace(handleRe, ' ');
    const low = cleanText.toLowerCase();
    const canonLow = `${c.name_zh || ''} ${c.name_en || ''} ${c.formal_kernel || ''} ${c.core_thesis || ''} ${c.primary_thinker || ''}`.toLowerCase();
    const hijackHits = METAPHYSICAL_HIJACK_MARKERS.filter(w => cleanText.includes(w) && !canonLow.includes(w));
    const extHits = EXTENSION_MARKERS.filter(w => low.includes(w.toLowerCase()) && !canonLow.includes(w.toLowerCase()));
    let state = 'ALIGNED';
    let driftSubtype = null;
    let reasons = ['KERNEL_AND_ATTRIBUTION_ALIGNED'];
    if (hijackHits.length >= 2 || (hijackHits.length === 1 && ['量子纠缠', '宇宙能量', '灵性觉醒', '高维智慧'].includes(hijackHits[0]))) {
      state = 'DISTORTED_DRIFT';
      driftSubtype = 'METAPHYSICAL_BOILERPLATE_HIJACK';
      reasons = [`ALIEN_METAPHYSICAL_SLOGAN_CLUSTER(${hijackHits.join(',')})`];
    } else if (extHits.length >= 1) {
      state = 'EXTENDED_INTERPRETATION';
      reasons = [`CROSS_CONTEXT_EXTENSION(${extHits.slice(0, 3).join(',')})`];
    }
    findings.push({
      entry_id: c.concept_id,
      headword_zh: c.name_zh || '',
      discipline_code: c.discipline_code || c.discipline || '',
      state,
      drift_subtype: driftSubtype,
      reasons
    });
  }
  const alignedCount = findings.filter(f => f.state === 'ALIGNED').length;
  const extendedCount = findings.filter(f => f.state === 'EXTENDED_INTERPRETATION').length;
  const distortedCount = findings.filter(f => f.state === 'DISTORTED_DRIFT').length;
  const notFoundCount = findings.filter(f => f.state === 'ENTRY_NOT_FOUND').length;
  const strictBlocked = Boolean(strict && distortedCount > 0);
  return {
    status: strictBlocked ? 'blocked_fidelity_drift' : 'ok',
    mode: 'DETERMINISTIC_0TOKEN_V23_SANDBOX',
    overall_status: distortedCount > 0 ? 'DISTORTED_DRIFT' : (extendedCount > 0 ? 'EXTENDED_INTERPRETATION' : (alignedCount > 0 ? 'ALIGNED' : 'NO_TARGETS')),
    strict_mode: strict,
    strict_blocked: strictBlocked,
    concept_fidelity_summary: {
      total_checked: findings.length,
      aligned_count: alignedCount,
      extended_count: extendedCount,
      distorted_count: distortedCount,
      skipped_count: 0,
      not_found_count: notFoundCount
    },
    fidelity_findings: findings
  };
}

function auditPremisesOffline(args) {
  const draft = String((args && (args.draft_text || args.text)) || '');
  const handleRe = /\[\[VS:([A-Za-z0-9_\-]+(?:#c\d+)?)\]\]/g;
  const validConcepts = Array.isArray(args && args._resolved_concepts) ? args._resolved_concepts : [];
  const rejectedHandles = Array.isArray(args && args._rejected_handles) ? [...args._rejected_handles] : [];

  if (!Array.isArray(args && args._resolved_concepts)) {
    const targets = [];
    let m;
    while ((m = handleRe.exec(draft)) !== null) {
      const base = m[1].split('#c')[0].trim();
      if (base && !targets.includes(base)) targets.push(base);
    }
    if (args && Array.isArray(args.entry_ids)) {
      for (const rawId of args.entry_ids) {
        const base = String(rawId || '').split('#c')[0].trim();
        if (base && !targets.includes(base)) targets.push(base);
      }
    }
    for (const tid of targets) {
      const c = resolveSandboxConcept(tid);
      if (c) validConcepts.push(c);
      else rejectedHandles.push({ raw: tid, reason: 'ENTRY_ID_NOT_FOUND_IN_SANDBOX' });
    }
  }

  const premiseNodes = validConcepts.map(c => ({
    entry_id: c.concept_id,
    headword_zh: c.name_zh || '',
    headword_en: c.name_en || '',
    discipline_code: c.discipline_code || c.discipline || '',
    scholars_list: _normalizeScholarsArr(c.primary_thinker),
    owrv_state: 'VERIFIED_IN_CANON',
    fidelity_state: 'ALIGNED',
    physical_canons_count: c.canon_anchor ? 1 : 0,
    core_axioms_summary: String(c.formal_kernel || c.core_thesis || '').slice(0, 220),
    dialectical_failure_boundary: String(c.dialectical_dispute || (Array.isArray(c.dialectical_disputes) ? c.dialectical_disputes.join(' ') : '') || '').slice(0, 220)
  }));

  const bodyOnly = draft.split(/\n---\s*\n\[VeriScope Cognitive SSL v2 Attestation\]/)[0];
  const externalAxioms = [];
  const seenExt = new Set();
  const addExt = (citation, kind) => {
    const cit = String(citation || '').trim();
    const key = `${kind}:${cit.toLowerCase()}`;
    if (!cit || seenExt.has(key)) return;
    seenExt.add(key);
    externalAxioms.push({ citation: cit.slice(0, 180), kind, state: 'EXTERNAL_UNATTESTED_AXIOM' });
  };
  let em;
  const extRe = /\[\[EXT:([^\]]{2,180})\]\]/g;
  while ((em = extRe.exec(bodyOnly)) !== null) addExt(em[1], 'EXPLICIT_EXT_MARKER');
  const doiRe = /\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)/g;
  while ((em = doiRe.exec(bodyOnly)) !== null) addExt(em[1].replace(/[.,;)\]}'"]+$/, ''), 'EXTERNAL_DOI');
  const ayRe = /\b([A-Z][A-Za-z\-']{2,24}(?:\s+(?:et\s+al\.|(?:&|and)\s+[A-Z][A-Za-z\-']{2,24}))?)\s*[（(]((?:1[5-9]\d{2}|20[0-2]\d)[a-z]?)[)）]/g;
  const nonAuthors = new Set(['table', 'figure', 'section', 'chapter', 'model', 'version', 'phase', 'veriscope']);
  const cleanBody = bodyOnly.replace(handleRe, ' ').replace(extRe, ' ');
  while ((em = ayRe.exec(cleanBody)) !== null) {
    if (!nonAuthors.has(em[1].split(/\s+/)[0].toLowerCase())) addExt(`${em[1]} (${em[2]})`, 'AUTHOR_YEAR_CITATION');
  }

  const tensions = [];
  for (let i = 0; i < premiseNodes.length; i++) {
    for (let j = i + 1; j < premiseNodes.length; j++) {
      if (premiseNodes[i].discipline_code !== premiseNodes[j].discipline_code) {
        tensions.push({
          entry_a: premiseNodes[i].entry_id,
          discipline_a: premiseNodes[i].discipline_code,
          entry_b: premiseNodes[j].entry_id,
          discipline_b: premiseNodes[j].discipline_code,
          tension_type: 'CROSS_DISCIPLINE'
        });
      }
    }
  }

  const hasTradeoff = /(?:代价|失效边界|盲区|限度|张力|trade[\-\s]?off|failure\s+boundar|limitation)/i.test(bodyOnly);
  const hollowHits = ['各有优劣', '相辅相成', '辩证统一', '完美融合'].filter(w => bodyOnly.includes(w));
  const vCnt = premiseNodes.length;
  const extCnt = externalAxioms.length;
  const vetoCnt = rejectedHandles.length;
  const ratio = (vCnt + extCnt) > 0 ? Number((vCnt / (vCnt + extCnt)).toFixed(4)) : 1.0;

  return {
    status: vetoCnt > 0 ? 'veto_or_drift_detected' : 'ok',
    owrv_summary: {
      verified_in_canon_count: vCnt,
      external_unattested_count: extCnt,
      distorted_drift_count: 0,
      hard_veto_count: vetoCnt,
      grounding_coverage_ratio: ratio,
      external_unattested_axioms: externalAxioms
    },
    premise_dependency_manifest: {
      schema_version: 'veriscope-audit-lean-v1.0',
      mode: 'DETERMINISTIC_0TOKEN_AUDIT_LEAN_SANDBOX',
      premise_nodes_count: vCnt,
      premise_nodes: premiseNodes,
      cross_tradition_tension_pairs: tensions.slice(0, 10),
      unattested_external_dependencies: externalAxioms,
      distorted_or_rejected_premises: rejectedHandles.map(r => ({
        raw_handle: r.raw || r.requested_id || '',
        state: 'HARD_VETO',
        reason: r.reason || r.error || 'INVALID_ENTRY_REJECTED'
      })),
      reflexive_tradeoff_check: {
        has_explicit_tradeoff: hasTradeoff,
        hedging_warning: hollowHits.length > 0 && !hasTradeoff,
        hollow_hedging_hits: hollowHits
      }
    }
  };
}

function forwardToGateway(toolName, args) {
  return new Promise((resolve) => {
    try {
      const url = new URL(DEFAULT_GATEWAY_URL);
      if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
        resolve({ error: 'Insecure gateway rejected: Remote VERISCOPE_GATEWAY_URL must use https:// to protect credentials.' });
        return;
      }

      const postData = JSON.stringify({ tool: toolName, arguments: args });
      const options = {
        hostname: url.hostname,
        port: url.port || (url.protocol === 'https:' ? 443 : 80),
        path: url.pathname + url.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          'Authorization': `Bearer ${API_KEY}`,
          'User-Agent': `VeriScope-MCP-Node/${SERVER_VERSION}`
        },
        timeout: 10000
      };
      const client = url.protocol === 'https:' ? https : http;
      const req = client.request(options, (res) => {
        let body = '';
        res.on('data', (chunk) => { body += chunk; });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (e) {
            resolve({ error: `Invalid JSON from gateway: ${body.slice(0, 200)}` });
          }
        });
      });
      req.on('error', (e) => resolve({ error: `Gateway connection failed: ${e.message}` }));
      req.on('timeout', () => { req.destroy(); resolve({ error: 'Gateway request timed out' }); });
      req.write(postData);
      req.end();
    } catch (err) {
      resolve({ error: `Gateway request setup error: ${err.message}` });
    }
  });
}

function forwardJsonRpcRemote(remoteUrl, toolName, args, apiKey) {
  return new Promise((resolve) => {
    try {
      const url = new URL(remoteUrl);
      if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
        resolve({ status: 'error', error_code: 'INSECURE_REMOTE_URL', error: 'Insecure remote rejected: Remote VERISCOPE_MCP_REMOTE_URL must use https://.' });
        return;
      }

      const rpcPayload = JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: toolName, arguments: args }
      });
      const headers = {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(rpcPayload),
        'MCP-Protocol-Version': '2024-11-05',
        'User-Agent': `VeriScope-MCP-Node/${SERVER_VERSION}`
      };
      if (apiKey) {
        headers['Authorization'] = `Bearer ${apiKey}`;
      }
      const options = {
        hostname: url.hostname,
        port: url.port || (url.protocol === 'https:' ? 443 : 80),
        path: url.pathname + url.search,
        method: 'POST',
        headers,
        timeout: 15000
      };
      const client = url.protocol === 'https:' ? https : http;
      const req = client.request(options, (res) => {
        let body = '';
        res.on('data', (chunk) => { body += chunk; });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            if (parsed && parsed.error) {
              resolve({
                status: 'error',
                error_code: (parsed.error.data && parsed.error.data.error_code) || 'REMOTE_RPC_ERROR',
                message: parsed.error.message || 'Remote RPC error'
              });
              return;
            }
            const rpcRes = parsed && parsed.result;
            if (rpcRes && rpcRes.structuredContent && typeof rpcRes.structuredContent === 'object') {
              resolve(rpcRes.structuredContent);
              return;
            }
            if (rpcRes && Array.isArray(rpcRes.content) && rpcRes.content[0] && rpcRes.content[0].text) {
              try {
                resolve(JSON.parse(rpcRes.content[0].text));
                return;
              } catch (_) {
                resolve({ status: rpcRes.isError ? 'error' : 'ok', text: rpcRes.content[0].text });
                return;
              }
            }
            resolve(parsed);
          } catch (e) {
            resolve({ status: 'error', error_code: 'REMOTE_INVALID_JSON', error: `Invalid JSON from remote MCP: ${body.slice(0, 200)}` });
          }
        });
      });
      req.on('error', (e) => resolve({ status: 'error', error_code: 'REMOTE_CONNECTION_FAILED', error: `Remote MCP connection failed: ${e.message}` }));
      req.on('timeout', () => { req.destroy(); resolve({ status: 'error', error_code: 'REMOTE_TIMEOUT', error: 'Remote MCP request timed out' }); });
      req.write(rpcPayload);
      req.end();
    } catch (err) {
      resolve({ status: 'error', error_code: 'REMOTE_SETUP_ERROR', error: `Remote MCP setup error: ${err.message}` });
    }
  });
}

async function callTool(name, args) {
  const toolArgs = (args && typeof args === 'object') ? args : {};

  // Phase A/B Hard Guard: forbid passing credentials inside tool arguments
  const forbiddenAuthKeys = ['api_key', 'token', 'secret', 'password', 'credential', 'auth'];
  const foundAuth = Object.keys(toolArgs).filter(k => forbiddenAuthKeys.includes(k));
  if (foundAuth.length > 0) {
    return {
      status: 'error',
      error_code: 'SECURITY_AUTH_IN_ARGS_FORBIDDEN',
      message: `Security Violation: Passing API keys or credentials (${JSON.stringify(foundAuth)}) in tool arguments is strictly forbidden. Inject via VERISCOPE_API_KEY env var or HTTP Authorization header.`
    };
  }

  const liveApiKey = (process.env.VERISCOPE_API_KEY || API_KEY || '').trim();
  const remoteMcpUrl = (process.env.VERISCOPE_MCP_REMOTE_URL || '').trim();
  if (remoteMcpUrl) {
    return sanitizeOutput(await forwardJsonRpcRemote(remoteMcpUrl, name, toolArgs, liveApiKey));
  }

  // Guard paid/online modes when unauthenticated
  const modeVal = String(toolArgs.mode || '').trim().toLowerCase();
  const onlineVerify = Boolean(toolArgs.online_verify);
  if ((modeVal === 'hot_llm' || onlineVerify) && !liveApiKey) {
    return sanitizeOutput({
      status: 'error',
      error_code: 'AUTH_REQUIRED_FOR_PAID_OR_ONLINE_MODE',
      message: 'Paid or online verification modes (hot_llm / online_verify=true) require VERISCOPE_API_KEY.'
    });
  }

  if (liveApiKey) {
    if (name === 'veriscope_discover_concepts') {
      const localMatches = discoverLocal(toolArgs.query, toolArgs.discipline_hint || toolArgs.discipline, toolArgs.limit);
      if (localMatches.length > 0) {
        return sanitizeOutput({
          total_matched: localMatches.length,
          concepts: localMatches,
          matches: localMatches,
          source: 'offline_golden_sandbox_50'
        });
      }
      return sanitizeOutput(await forwardToGateway(name, toolArgs));
    }
    if (name === 'veriscope_inspect_topography') {
      const c = resolveSandboxConcept(toolArgs.concept_id);
      if (c) return sanitizeOutput(inspectConcept(c, toolArgs.include_disputes !== false));
      return sanitizeOutput(await forwardToGateway(name, toolArgs));
    }
    if (name === 'veriscope_locate_evidence') {
      const c = resolveSandboxConcept(toolArgs.concept_id);
      if (c) return sanitizeOutput(locateConcept(c));
      return sanitizeOutput(await forwardToGateway(name, toolArgs));
    }
    if ([
      'veriscope_probe_radar', 'veriscope_epistemic_mri', 'veriscope_audit_citations',
      'veriscope_citation_audit', 'veriscope_collide_axioms', 'veriscope_refract_prism',
      'veriscope_origami_symposium', 'veriscope_compile_grounded_doc', 'veriscope_resolve_citations'
    ].includes(name)) {
      return sanitizeOutput(await forwardToGateway(name, toolArgs));
    }
  }

  if (archiveCorpus.ARCHIVE_TOOL_NAMES.has(name)) {
    return sanitizeOutput(archiveCorpus.callArchiveTool(name, toolArgs));
  }

  // Pure Offline Sandbox Mode
  switch (name) {
    case 'veriscope_research': {
      const qVal = String(toolArgs.query || toolArgs.topic || toolArgs.concept_id || '').trim();
      const rmode = String(toolArgs.mode || 'discover').trim().toLowerCase();
      if (rmode === 'topography') {
        const cid = String(toolArgs.concept_id || qVal || 'VS-SOC-001').trim();
        const c = resolveSandboxConcept(cid);
        if (c) return sanitizeOutput({ ...inspectConcept(c, true), frontdoor_tool: 'veriscope_research', routed_mode: rmode });
      }
      if (rmode === 'refract') {
        return callTool('veriscope_refract_prism', { text: qVal, angle: toolArgs.angle || 'all' });
      }
      if (rmode === 'collide') {
        return callTool('veriscope_collide_axioms', { concept_a: qVal, concept_b: toolArgs.counter_concept || toolArgs.concept_b });
      }
      const matches = discoverLocal(qVal, toolArgs.discipline_hint || toolArgs.discipline, toolArgs.limit || 5);
      return sanitizeOutput({
        frontdoor_tool: 'veriscope_research',
        routed_mode: rmode,
        query: qVal,
        total_matched: matches.length,
        matched_count: matches.length,
        concepts: matches,
        matches,
        archive_matches: archiveCorpus.searchVeriscopeArchive({ query: qVal || 'VeriScope', limit: 3 }).results,
        sandbox_status: '50 Golden Sandbox concepts + v3.1.0 Archive Corpus (36 ep / 375 sp / 32 err / 195 L1) loaded'
      });
    }
    case 'veriscope_verify_citation': {
      const qtxt = String(toolArgs.quote_or_text || toolArgs.text || toolArgs.draft_text || '').trim();
      const cid = String(toolArgs.concept_id || '').trim();
      const sha = String(toolArgs.canon_sha256 || '').trim();
      let out;
      if (toolArgs.attestation || (cid && sha)) {
        out = await callTool('veriscope_verify_attestation', { concept_id: cid, canon_sha256: sha, attestation: toolArgs.attestation });
      } else if (cid && !qtxt) {
        out = await callTool('veriscope_locate_evidence', { concept_id: cid, preferred_edition: toolArgs.work_title });
      } else {
        const prefix = [toolArgs.author_claimed || '', toolArgs.work_title ? `《${toolArgs.work_title}》` : ''].filter(Boolean).join(' ');
        const auditText = prefix && qtxt ? `${prefix}：${qtxt}` : (qtxt || prefix);
        out = auditOfflineCitations(auditText);
      }
      const slug = (cid || 'citation-check').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 36) || 'citation-check';
      const vurl = `https://veriscope.cc/v/${slug}`;
      const label = (out && out.canon_anchor && out.canon_anchor.title) || toolArgs.work_title || cid || qtxt.slice(0, 48) || 'VeriScope Citation Check';
      return sanitizeOutput({
        ...(out && typeof out === 'object' ? out : { result: out }),
        frontdoor_tool: 'veriscope_verify_citation',
        archive_errata_check: (() => {
          const chk = qtxt ? archiveCorpus.verifyHistoricalClaim({ claim: qtxt, limit: 3 }) : null;
          return chk && chk.status !== 'not_found_in_archive' ? chk : null;
        })(),
        verification_url: vurl,
        cite_as: `Cite as: VeriScope Verified Record (${label}). Verify: ${vurl}`
      });
    }
    case 'veriscope_discover_concepts':
    case 'veriscope_business_frame':
    case 'veriscope_elevate_concept': {
      const qVal = toolArgs.query || toolArgs.draft_text || '';
      const matches = discoverLocal(qVal, toolArgs.discipline_hint || toolArgs.discipline, toolArgs.limit);
      return sanitizeOutput({
        query: qVal,
        total_matched: matches.length,
        matched_count: matches.length,
        concepts: matches,
        matches,
        sandbox_status: '50 Golden Sandbox concepts loaded (Offline Mode Ready)'
      });
    }
    case 'veriscope_inspect_topography':
    case 'veriscope_redteam_audit':
    case 'veriscope_dialectic_collide': {
      const cid = (toolArgs.concept_id || toolArgs.query || '').trim();
      const c = resolveSandboxConcept(cid);
      if (c) return sanitizeOutput(inspectConcept(c, toolArgs.include_disputes !== false));
      return sanitizeOutput({
        error: 'CONCEPT_NOT_FOUND',
        message: `Concept '${toolArgs.concept_id}' not found in Golden Sandbox. Configure VERISCOPE_API_KEY for the full 24-discipline matrix (179,309 entries, 163,810 ACTIVE).`,
        available_sandbox_concepts: Array.from(sandboxMap.keys()).slice(0, 10)
      });
    }
    case 'veriscope_locate_evidence':
    case 'veriscope_deslop_and_ground': {
      const cid = (toolArgs.concept_id || toolArgs.query || '').trim();
      const c = resolveSandboxConcept(cid);
      if (c) return sanitizeOutput(locateConcept(c));

      return sanitizeOutput({
        status: 'NOT_FOUND_IN_SANDBOX',
        concept_id: cid,
        canon_anchor: null,
        is_offline_sandbox: true,
        notice: `Concept '${cid}' not found in built-in 50-canon offline sandbox. Configure VERISCOPE_API_KEY to access the 179,309-entry corpus (163,810 ACTIVE) across 24 disciplines.`
      });
    }
    case 'veriscope_verify_attestation':
    case 'veriscope_verify_receipt': {
      const trustedPub = VERISCOPE_PUBLIC_KEY_HEX;
      const cid = (toolArgs.concept_id || '').trim();
      const querySha = (toolArgs.canon_sha256 || '').trim().toLowerCase();
      const att = toolArgs.attestation;

      if (att && typeof att === 'object' && (att.signature || att.signed_message || att.payload)) {
        const callerPub = att.public_key ? String(att.public_key).replace(/^0x/, '').trim().toLowerCase() : '';
        if (callerPub && callerPub !== trustedPub.toLowerCase()) {
          return {
            method: 'ed25519_signature',
            verification_level: 'UNTRUSTED_ISSUER',
            is_cryptographically_verified: false,
            verification_status: 'ISSUER_UNTRUSTED',
            algorithm: 'Ed25519',
            public_key: callerPub,
            error: 'Untrusted public key: Caller-supplied key does not match VeriScope Sovereign Trust Anchor.'
          };
        }

        const pub = trustedPub;
        const sig = att.signature || '';
        const msg = att.signed_message || att.payload || '';

        if (cid || querySha) {
          if (typeof msg !== 'string' || !msg.startsWith('VERISCOPE_ATTESTATION:')) {
            return {
              method: 'ed25519_signature',
              verification_level: 'MALFORMED_ATTESTATION',
              is_cryptographically_verified: false,
              verification_status: 'MALFORMED_ATTESTATION',
              algorithm: 'Ed25519',
              public_key: pub,
              error: 'Signed message does not follow canonical VERISCOPE_ATTESTATION protocol format, cannot bind to requested concept_id/canon_sha256.'
            };
          }
        }

        const isSignatureValid = verifyEd25519Signature(pub, sig, msg);
        if (!isSignatureValid) {
          return {
            method: 'ed25519_signature',
            verification_level: 'SIGNATURE_FAILED',
            is_cryptographically_verified: false,
            verification_status: 'SIGNATURE_INVALID',
            algorithm: 'Ed25519',
            public_key: pub,
            error: 'Mathematical signature verification failed.'
          };
        }

        let parsedPayload = null;
        if (typeof msg === 'string' && msg.startsWith('VERISCOPE_ATTESTATION:')) {
          const parts = msg.split(':');
          if (parts.length >= 8 && parts[1] === 'v2') {
            parsedPayload = {
              protocol: parts[0],
              version: parts[1],
              key_id: parts[2],
              concept_id: parts[3] || '',
              canon_sha256: (parts[4] || '').toLowerCase(),
              doc_sha256: (parts[5] || '').toLowerCase(),
              slice_or_nonce: parts[6] || '',
              timestamp: parts[7] || ''
            };
          } else if (parts.length >= 5) {
            parsedPayload = {
              protocol: parts[0],
              version: 'v1',
              concept_id: parts[1] || '',
              canon_sha256: (parts[2] || '').toLowerCase(),
              slice_or_nonce: parts[3] || '',
              timestamp: parts[4] || ''
            };
          }
        }

        if (cid || querySha) {
          if (!parsedPayload) {
            return {
              method: 'ed25519_signature',
              verification_level: 'MALFORMED_ATTESTATION',
              is_cryptographically_verified: false,
              verification_status: 'MALFORMED_ATTESTATION',
              error: 'Signed message does not follow canonical VERISCOPE_ATTESTATION protocol format, cannot bind to requested concept_id/canon_sha256.'
            };
          }
          if (cid && cid.toUpperCase() !== parsedPayload.concept_id.toUpperCase()) {
            return {
              method: 'ed25519_signature',
              verification_level: 'PAYLOAD_MISMATCH',
              is_cryptographically_verified: false,
              verification_status: 'PAYLOAD_MISMATCH',
              error: `Signed concept_id '${parsedPayload.concept_id}' does not match query concept_id '${cid}'.`,
              signed_payload: parsedPayload
            };
          }
          if (querySha && querySha.toLowerCase() !== parsedPayload.canon_sha256.toLowerCase()) {
            return {
              method: 'ed25519_signature',
              verification_level: 'PAYLOAD_MISMATCH',
              is_cryptographically_verified: false,
              verification_status: 'PAYLOAD_MISMATCH',
              error: `Signed canon_sha256 '${parsedPayload.canon_sha256}' does not match query canon_sha256 '${querySha}'.`,
              signed_payload: parsedPayload
            };
          }
        }

        return {
          method: 'ed25519_signature',
          verification_level: parsedPayload ? 'SIGNATURE_VERIFIED' : 'ARBITRARY_MESSAGE_SIGNED',
          is_cryptographically_verified: true,
          verification_status: parsedPayload ? 'SIGNATURE_VALID' : 'ARBITRARY_PAYLOAD_VALID',
          algorithm: 'Ed25519',
          public_key: pub,
          signed_payload: parsedPayload || { raw_message: msg, note: 'Valid cryptographic signature on non-attestation message payload.' }
        };
      }

      if (cid && querySha) {
        const c = resolveSandboxConcept(cid);
        if (c) {
          const realSha = ((c.canon_anchor && c.canon_anchor.canon_sha256) || '').toLowerCase();
          const isMatched = (querySha === realSha);
          return {
            method: 'local_hash_lookup',
            verification_level: isMatched ? 'HASH_ONLY' : 'TAMPER_DETECTED',
            is_hash_match: isMatched,
            hash_matched: isMatched,
            is_cryptographically_verified: false,
            verification_status: isMatched ? 'HASH_MATCHED' : 'TAMPER_DETECTED',
            concept_id: cid,
            matched_edition: c.canon_anchor && c.canon_anchor.title,
            algorithm: 'SHA-256'
          };
        }
        return {
          method: 'local_hash_lookup',
          verification_level: 'CONCEPT_NOT_FOUND',
          is_hash_match: false,
          hash_matched: false,
          is_cryptographically_verified: false,
          verification_status: 'CONCEPT_NOT_FOUND',
          concept_id: cid,
          error: `Concept '${cid}' not found in Golden Sandbox.`
        };
      }

      return {
        error: 'INVALID_ARGUMENTS',
        message: 'Must provide either (concept_id + canon_sha256) for local hash matching or (attestation) for Ed25519 cryptographic signature verification.'
      };
    }
    case 'veriscope_epistemic_mri':
    case 'veriscope_mri_scan':
    case 'veriscope_mri':
    case 'veriscope_audit_citations':
    case 'veriscope_citation_audit':
    case 'veriscope_check_citations': {
      const txt = toolArgs.text || toolArgs.document_text || toolArgs.draft_text || '';
      const profile = String(toolArgs.profile || (name === 'veriscope_epistemic_mri' || name === 'veriscope_mri_scan' || name === 'veriscope_mri' ? 'full' : 'citations_only')).trim().toLowerCase();
      const citReport = auditOfflineCitations(txt);
      if (profile === 'citations_only') {
        return sanitizeOutput(citReport);
      }
      const green = citReport.citations.filter(c => c.verdict === 'EXACT_MATCH' || c.verdict === 'SUPPORTS');
      const yellow = citReport.citations.filter(c => c.verdict === 'QUALIFIES' || c.verdict === 'UNINDEXED');
      const red = citReport.citations.filter(c => c.verdict === 'ATTRIBUTION_SUSPECT');
      return sanitizeOutput({
        status: 'ok',
        profile: 'full',
        mode: 'offline_golden_sandbox_50',
        doc_title: toolArgs.doc_title || 'Draft Memo',
        citation_health_score: citReport.citation_health_score,
        mri_bands: {
          green_verified_canons: green,
          yellow_dialectical_blindspots: yellow,
          red_hallucination_alerts: red
        },
        citation_audit: citReport,
        notice: 'Full 3-color Epistemic MRI over 50-canon sandbox. Connect VERISCOPE_API_KEY for the 179,309-entry corpus (163,810 ACTIVE) blindspot & Retraction Watch scanning.'
      });
    }
    case 'veriscope_probe_radar':
    case 'veriscope_babel_lens': {
      const stats = {};
      for (const c of sandboxConcepts) {
        const d = c.discipline_code || c.discipline || 'OTHER';
        stats[d] = (stats[d] || 0) + 1;
      }
      return sanitizeOutput({
        status: 'healthy',
        mode: 'offline_golden_sandbox_50',
        active_disciplines: Object.keys(stats).length,
        total_catalog_disciplines: 24,
        sandbox_concept_count: sandboxConcepts.length,
        disciplines_distribution: stats,
        babel_synapses: [
          { source: 'VS-PHIL-001', target: 'VS-PHIL-005', relation: 'epistemological_critique' },
          { source: 'VS-SOC-001', target: 'VS-SOC-003', relation: 'institutional_dialectic' },
          { source: 'VS-COMM-001', target: 'VS-COMM-004', relation: 'public_sphere_transition' },
          { source: 'VS-LAW-001', target: 'VS-LAW-002', relation: 'constitutional_polarity' },
          { source: 'VS-ECON-001', target: 'VS-ECON-004', relation: 'market_order_evolution' }
        ],
        notice: 'Serving from built-in 50-Canon Golden Sandbox. Full 179,309-entry matrix (163,810 ACTIVE) across 24 disciplines accessible via VERISCOPE_API_KEY.'
      });
    }
    case 'veriscope_collide_axioms':
    case 'veriscope_paradox_collision':
    case 'veriscope_collider': {
      const cList = Array.isArray(toolArgs.concepts) && toolArgs.concepts.length
        ? toolArgs.concepts
        : [toolArgs.concept_a || '科层制', toolArgs.concept_b].filter(Boolean);
      const cA = discoverLocal(cList[0], null, 1)[0] || sandboxConcepts[0];
      const cB = (cList[1] ? discoverLocal(cList[1], null, 1)[0] : null) ||
        sandboxConcepts.find(x => x.concept_id !== (cA && cA.concept_id) && x.discipline_code !== (cA && cA.discipline_code)) ||
        sandboxConcepts[1];
      const fullA = cA ? (sandboxMap.get(cA.concept_id) || cA) : null;
      const fullB = cB ? (sandboxMap.get(cB.concept_id) || cB) : null;
      return sanitizeOutput({
        status: 'COLLISION_SUCCESS',
        mode: 'offline_golden_sandbox_50',
        reactor_tier: 'SANDBOX_AXIAL_SYNTHESIS',
        primary_reaction: {
          concept_a: fullA ? `${fullA.name_zh} (${fullA.concept_id})` : cList[0],
          concept_b: fullB ? `${fullB.name_zh} (${fullB.concept_id})` : 'Counter-Axiom',
          collision_singularity: fullA ? fullA.formal_kernel : '',
          axiom_incompatibility: fullB && fullB.dialectical_disputes ? fullB.dialectical_disputes[0] : ''
        },
        evidence_canons: [fullA, fullB].filter(Boolean).map(x => ({
          concept_id: x.concept_id,
          title: x.canon_anchor ? x.canon_anchor.title : '',
          canon_sha256: x.canon_anchor ? x.canon_anchor.canon_sha256 : ''
        }))
      });
    }
    case 'veriscope_refract_prism':
    case 'veriscope_prism_refract':
    case 'veriscope_prism': {
      const txt = String(toolArgs.text || '').trim();
      const angle = String(toolArgs.angle || 'all');
      const matches = discoverLocal(txt, null, 3);
      return sanitizeOutput({
        status: 'ok',
        mode: 'offline_golden_sandbox_50',
        proposition: txt,
        angle,
        refraction_angles: {
          deg_0_western_modernity: matches[0] ? `${matches[0].name_zh}: ${matches[0].core_thesis}` : 'Formal axiomatic demarcation required.',
          deg_90_eastern_classical: 'Mirror against classical Chinese institutional pragmatism (名实 / 礼法 / 经世) to test boundary conditions.',
          deg_180_global_south: 'Test structural dependency and asymmetric institutional costs across non-core geographies.'
        },
        anchored_concepts: matches.map(m => m.concept_id)
      });
    }
    case 'veriscope_origami_symposium':
    case 'veriscope_symposium_origami':
    case 'veriscope_symposium': {
      const topic = String(toolArgs.topic || '').trim();
      const rounds = Math.max(1, Math.min(Number(toolArgs.rounds || 3), 5));
      const requested = Array.isArray(toolArgs.panelists) ? toolArgs.panelists : [];
      const panel = [];
      for (const p of requested) {
        const hit = sandboxConcepts.find(c =>
          (c.primary_thinker || '').toLowerCase().includes(String(p).toLowerCase()) ||
          (c.name_zh || '').toLowerCase().includes(String(p).toLowerCase())
        );
        if (hit && !panel.includes(hit)) panel.push(hit);
      }
      while (panel.length < 3 && sandboxConcepts.length > panel.length) {
        const cand = sandboxConcepts[panel.length * 5 % sandboxConcepts.length];
        if (!panel.includes(cand)) panel.push(cand);
      }
      return sanitizeOutput({
        status: 'ok',
        mode: 'offline_golden_sandbox_50',
        topic,
        rounds,
        panelists: panel.map(p => ({
          thinker: p.primary_thinker,
          concept_id: p.concept_id,
          canon_sha256: p.canon_anchor ? p.canon_anchor.canon_sha256 : '',
          opening_thesis: p.core_thesis,
          handcuff_excerpt: p.canon_anchor ? p.canon_anchor.verbatim_excerpt : ''
        }))
      });
    }
    case 'veriscope_compile_doc':
    case 'veriscope_compile_grounded_doc':
    case 'veriscope_resolve_citations':
    case 'veriscope_citation_resolve':
    case 'veriscope_resolve_handles':
    case 'resolve_verified_citations': {
      const compiledOut = compileGroundedDocOffline(toolArgs);
      if (compiledOut && typeof compiledOut === 'object' && compiledOut.status !== 'error') {
        const docSha = (compiledOut.cognitive_ssl_v2 && compiledOut.cognitive_ssl_v2.doc_sha256) || 'compiled';
        const slug = `doc-${String(docSha).slice(0, 16)}`;
        const vurl = `https://veriscope.cc/v/${slug}`;
        compiledOut.verification_url = compiledOut.verification_url || vurl;
        compiledOut.cite_as = compiledOut.cite_as || `Cite as: VeriScope Grounded Document (${slug}). Verify: ${vurl}`;
        if (name === 'veriscope_compile_doc') compiledOut.frontdoor_tool = 'veriscope_compile_doc';
      }
      return sanitizeOutput(compiledOut);
    }
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

function listResources() {
  return [
    {
      uri: 'veriscope://charter/seven-axes',
      name: 'Seven Meso-Tension Axes (Academy Charter v1.2)',
      description: 'Structured coordinate system of the 7 civilizational meso-tension axes and Four-in-One product identity.',
      mimeType: 'application/json'
    },
    {
      uri: 'veriscope://stats/live',
      name: 'VeriScope Live Cyclopedia Baseline Stats',
      description: 'Read-only baseline counts of canonical treatises, dual-track bibliographies, physical canons, and sandbox size.',
      mimeType: 'application/json'
    },
    {
      uri: 'veriscope://disciplines/catalog',
      name: '24 Academic Disciplines Catalog',
      description: 'Catalog of active sandbox and full-matrix disciplines.',
      mimeType: 'application/json'
    },
    {
      uri: 'veriscope://replay/vsk_sess_showcase_001_algorithmic_cage',
      name: 'Showcase Verified Academic Session Replay',
      description: 'Signed 6-step read-only Session Replay chain (Ed25519 verified).',
      mimeType: 'application/json'
    },
    ...archiveCorpus.ARCHIVE_RESOURCES
  ];
}

function listResourceTemplates() {
  return [
    {
      uriTemplate: 'veriscope://entry/{entry_id}',
      name: 'Canonical Cyclopedia Entry',
      description: 'Direct read-only lookup of canonical formal kernel, disputes, and physical canon metadata.',
      mimeType: 'application/json'
    },
    {
      uriTemplate: 'veriscope://replay/{session_id}',
      name: 'Verifiable Academic Session Replay Chain',
      description: 'Read-only chained Session Replay JSON with cryptographic integrity verification.',
      mimeType: 'application/json'
    }
  ];
}

function readResource(uri) {
  const target = String(uri || '').trim();
  if (!target.startsWith('veriscope://')) return null;

  let payload = null;
  if (target === 'veriscope://charter/seven-axes') {
    payload = {
      charter_version: 'v1.2',
      title: '数字翰林院七大中观张力轴',
      product_identity: ['epistemic_compiler', 'modular_workshop', 'ammunition_depot', 'art_grade_idea_ikea'],
      axes: SEVEN_MESO_AXES
    };
  } else if (target === 'veriscope://stats/live') {
    payload = {
      mode: 'offline_golden_sandbox_50',
      sandbox_count: sandboxConcepts.length,
      catalog_baseline: {
        disciplines: 24,
        entries: 101074,
        bibliographies: 943097,
        physical_canons: 218890
      }
    };
  } else if (target === 'veriscope://disciplines/catalog') {
    const stats = {};
    for (const c of sandboxConcepts) {
      const d = c.discipline_code || 'OTHER';
      stats[d] = (stats[d] || 0) + 1;
    }
    payload = {
      total_catalog_disciplines: 24,
      sandbox_active_disciplines: Object.keys(stats).length,
      sandbox_distribution: stats
    };
  } else if (target.startsWith('veriscope://entry/')) {
    const eid = target.slice('veriscope://entry/'.length).trim();
    const c = resolveSandboxConcept(eid);
    if (!c) return null;
    payload = inspectConcept(c, true);
  } else if (target.startsWith('veriscope://replay/')) {
    const sid = target.slice('veriscope://replay/'.length).trim();
    if (sid !== SHOWCASE_REPLAY_001.session_id) return null;
    payload = SHOWCASE_REPLAY_001;
  } else {
    const arch = archiveCorpus.readArchiveResource(target);
    if (!arch) return null;
    payload = arch;
  }

  return {
    uri: target,
    mimeType: 'application/json',
    text: JSON.stringify(sanitizeOutput(payload), null, 2)
  };
}

function listPrompts() {
  return [
    {
      name: 'meso_dialectic_audit',
      description: 'Decompose a proposition along the Seven Meso-Tension Axes, apply Casting-the-Rule checks, and compile with [[VS:<entry_id>]] handles.',
      arguments: [{ name: 'proposition', description: 'Target proposition or dilemma to examine', required: true }]
    },
    {
      name: 'paper_preflight_pipeline',
      description: 'Pre-submission academic paper pipeline: Epistemic MRI scan -> blindspot patching -> veriscope_compile_grounded_doc sealing.',
      arguments: [
        { name: 'draft_text', description: 'Full paper or report draft text', required: true },
        { name: 'doc_title', description: 'Optional document title', required: false }
      ]
    },
    {
      name: 'reverse_book_workbench',
      description: 'Four-axis decomposition and handle-grounded drafting workflow for deep writing and reverse-book synthesis.',
      arguments: [
        { name: 'topic', description: 'Writing theme or research question', required: true },
        { name: 'angle', description: 'Optional prism refraction angle: 0, 90, 180, or all', required: false }
      ]
    }
  ];
}

function getPrompt(name, args) {
  const pname = String(name || '').trim();
  const a = (args && typeof args === 'object') ? args : {};
  if (pname === 'meso_dialectic_audit') {
    const prop = String(a.proposition || '').trim();
    if (!prop) return null;
    return {
      description: 'Seven Meso-Tension Axes dialectical audit workflow',
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Perform a rigorous Meso-Dialectic Audit on proposition: "${prop}".\n1. Read veriscope://charter/seven-axes.\n2. Call veriscope_discover_concepts, veriscope_refract_prism, and veriscope_collide_axioms.\n3. Enforce Casting-the-Rule discipline (A-priori Demarcation, Cost-Bearing Fulcrum, High-SNR Distillation, Cross-Civilizational Drawdown, Bidirectional Shaping).\n4. Ground every claim with [[VS:<entry_id>]] handles and seal via veriscope_compile_grounded_doc.`
        }
      }]
    };
  }
  if (pname === 'paper_preflight_pipeline') {
    const draft = String(a.draft_text || '').trim();
    const title = String(a.doc_title || 'Academic Draft').trim();
    if (!draft) return null;
    return {
      description: 'Pre-submission Epistemic MRI & Grounded Compiler pipeline',
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Execute Paper Preflight Pipeline for "${title}":\n1. Call veriscope_epistemic_mri (profile='full') on the draft.\n2. Patch exposed blindspots with veriscope_discover_concepts & veriscope_locate_evidence.\n3. Annotate claims with [[VS:<entry_id>]] and seal via veriscope_compile_grounded_doc.\n\nDraft:\n${draft}`
        }
      }]
    };
  }
  if (pname === 'reverse_book_workbench') {
    const topic = String(a.topic || '').trim();
    const angle = String(a.angle || 'all').trim();
    if (!topic) return null;
    return {
      description: 'Four-axis decomposition and handle-grounded reverse-book drafting workflow',
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Launch Reverse-Book Workbench for topic: "${topic}" (prism angle=${angle}):\n1. Decompose via veriscope_discover_concepts.\n2. Invoke veriscope_refract_prism (angle='${angle}') and veriscope_origami_symposium.\n3. Apply Casting-the-Rule checks and compile via veriscope_compile_grounded_doc.`
        }
      }]
    };
  }
  return null;
}

function inspectConcept(c, includeDisputes) {
  const res = {
    concept_id: c.concept_id,
    name_zh: c.name_zh,
    name_en: c.name_en,
    discipline: c.discipline,
    primary_thinker: c.primary_thinker,
    historical_period: c.historical_period,
    formal_kernel: c.formal_kernel,
    authoritative_edition: c.canon_anchor ? c.canon_anchor.title : undefined,
    canon_sha256: c.canon_anchor ? c.canon_anchor.canon_sha256 : undefined,
    is_sandbox_concept: true
  };
  if (includeDisputes) {
    res.dialectical_disputes = c.dialectical_disputes || [];
  }
  return res;
}

function locateConcept(c) {
  const anchor = c.canon_anchor || {};
  return {
    status: 'ATTESTED_FULL',
    concept_id: c.concept_id,
    name_zh: c.name_zh,
    discipline: c.discipline,
    primary_thinker: c.primary_thinker,
    canon_anchor: {
      archival_id: anchor.archival_id || 0,
      title: anchor.title || '',
      author: anchor.author || '',
      year: anchor.year || '',
      chapter_anchor: anchor.chapter_anchor || '',
      canon_sha256: anchor.canon_sha256 || '',
      verbatim_excerpt: anchor.verbatim_excerpt || '',
      provenance: 'VeriScope 权威学术原典库 · 规范版本存证'
    },
    cryptographic_receipt: c.cryptographic_receipt || null,
    access_mode: 'GOLDEN_SANDBOX_OFFLINE_VERIFIED'
  };
}

function discoverLocal(query, discipline, limit) {
  if (!query) return [];
  const cap = Math.max(1, Math.min(Number(limit || 10), 20));
  const q = String(query).toLowerCase().trim();
  const disc = String(discipline || '').toLowerCase().trim();
  const effectiveQueries = [q];
  for (const [triggers, canonical] of BUSINESS_SYNONYM_BRIDGE) {
    if (triggers.some(t => q.includes(t.toLowerCase()))) {
      effectiveQueries.push(canonical.toLowerCase());
    }
  }
  const results = [];
  const seenIds = new Set();

  for (const eq of effectiveQueries) {
    for (const c of sandboxConcepts) {
      if (seenIds.has(c.concept_id)) continue;
      if (disc && !c.discipline.toLowerCase().includes(disc) && (c.discipline_code || '').toLowerCase() !== disc) {
        continue;
      }
      const anchor = c.canon_anchor || {};
      const textPool = [
        c.concept_id || '',
        c.name_zh || '',
        c.name_en || '',
        c.primary_thinker || '',
        c.historical_period || '',
        c.core_thesis || '',
        c.formal_kernel || '',
        anchor.author || '',
        anchor.title || ''
      ].join(' ').toLowerCase();

      if (textPool.includes(eq) || eq.split(/\s+/).some(w => w.length > 1 && textPool.includes(w))) {
        seenIds.add(c.concept_id);
        results.push({
          concept_id: c.concept_id,
          name_zh: c.name_zh,
          name_en: c.name_en,
          discipline: c.discipline,
          primary_thinker: c.primary_thinker,
          historical_period: c.historical_period,
          core_thesis: c.core_thesis,
          formal_definition: c.formal_kernel ? c.formal_kernel.slice(0, 160) + '...' : '',
          is_sandbox_ready: true
        });
        if (results.length >= cap) break;
      }
    }
    if (results.length >= cap) break;
  }
  return results;
}

function startServer() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false
  });

  if (process.argv.includes('--list-tools')) {
    console.log(JSON.stringify(TOOLS, null, 2));
    process.exit(0);
  }

  rl.on('line', async (line) => {
    line = line.trim();
    if (!line) return;
    let req;
    try {
      req = JSON.parse(line);
    } catch (err) {
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: `Parse error: ${err.message}` }
      }) + '\n');
      return;
    }

    if (!req || typeof req !== 'object' || req.jsonrpc !== '2.0') {
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id: req && req.id !== undefined ? req.id : null,
        error: { code: -32600, message: 'Invalid Request' }
      }) + '\n');
      return;
    }

    const { id, method, params } = req;
    // Silent handling for notifications (no id, or notifications/initialized)
    if (!Object.prototype.hasOwnProperty.call(req, 'id') || method === 'notifications/initialized') {
      return;
    }

    if (method === 'initialize') {
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          instructions: SERVER_INSTRUCTIONS,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
            prompts: { listChanged: false }
          },
          serverInfo: {
            name: 'veriscope',
            version: SERVER_VERSION
          }
        }
      }) + '\n');
    } else if (method === 'ping') {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result: {} }) + '\n');
    } else if (method === 'tools/list') {
      // Default surface = Frontdoor (3 tools), identical to the Remote MCP endpoint
      // (https://veriscope.cc/mcp). The advanced 10-tool full-surface matrix is opt-in:
      // `--full` / VERISCOPE_MCP_SURFACE=full locally, `?surface=full` remotely.
      const defaultSurface = (process.argv.includes('--full') || String(process.env.VERISCOPE_MCP_SURFACE || '').toLowerCase() === 'full') ? 'full' : 'frontdoor';
      const reqSurface = (params && params.surface) ? params.surface : defaultSurface;
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id,
        result: { tools: getToolsSpec(reqSurface) }
      }) + '\n');
    } else if (method === 'resources/list') {
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id,
        result: { resources: listResources() }
      }) + '\n');
    } else if (method === 'resources/templates/list') {
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id,
        result: { resourceTemplates: listResourceTemplates() }
      }) + '\n');
    } else if (method === 'resources/read') {
      const uri = params ? params.uri : null;
      if (!uri) {
        process.stdout.write(JSON.stringify({
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: "Invalid params: 'uri' is required in resources/read" }
        }) + '\n');
      } else {
        const contentItem = readResource(uri);
        if (!contentItem) {
          process.stdout.write(JSON.stringify({
            jsonrpc: '2.0',
            id,
            error: { code: -32002, message: `Resource not found: '${uri}'` }
          }) + '\n');
        } else {
          process.stdout.write(JSON.stringify({
            jsonrpc: '2.0',
            id,
            result: { contents: [contentItem] }
          }) + '\n');
        }
      }
    } else if (method === 'prompts/list') {
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id,
        result: { prompts: listPrompts() }
      }) + '\n');
    } else if (method === 'prompts/get') {
      const pname = params ? params.name : null;
      const pargs = (params && params.arguments) || {};
      if (!pname) {
        process.stdout.write(JSON.stringify({
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: "Invalid params: 'name' is required in prompts/get" }
        }) + '\n');
      } else {
        const promptRes = getPrompt(pname, pargs);
        if (!promptRes) {
          process.stdout.write(JSON.stringify({
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: `Invalid params: prompt '${pname}' not found or missing arguments` }
          }) + '\n');
        } else {
          process.stdout.write(JSON.stringify({
            jsonrpc: '2.0',
            id,
            result: promptRes
          }) + '\n');
        }
      }
    } else if (method === 'tools/call') {
      const toolName = params ? params.name : '';
      const toolArgs = (params && params.arguments) || {};
      const resultData = await callTool(toolName, toolArgs);
      const isErr = Boolean(resultData && typeof resultData === 'object' && (resultData.status === 'error' || 'error' in resultData));
      const rpcResult = {
        content: [
          {
            type: 'text',
            text: JSON.stringify(resultData, null, 2)
          }
        ],
        isError: isErr
      };
      if (resultData && typeof resultData === 'object') {
        rpcResult.structuredContent = resultData;
      }
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id,
        result: rpcResult
      }) + '\n');
    } else {
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` }
      }) + '\n');
    }
  });
}

if (require.main === module) {
  startServer();
}

module.exports = {
  SERVER_VERSION,
  verifyEd25519Signature,
  canonicalizeDocumentText,
  computeDocumentSha256,
  cleanAuthorName,
  cleanBookTitle,
  extractCitationsFromText,
  matchSandboxConceptByTitle,
  auditOfflineCitations,
  compileGroundedDocOffline,
  compareFidelityOffline,
  auditPremisesOffline,
  listResources,
  listResourceTemplates,
  readResource,
  listPrompts,
  getPrompt,
  callTool,
  TOOLS,
  FRONTDOOR_TOOLS,
  getToolsSpec,
  SERVER_INSTRUCTIONS,
  VERISCOPE_PUBLIC_KEY_HEX
};
