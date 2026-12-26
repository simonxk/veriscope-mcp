"""
VeriScope MCP 2.0 Server — Core Engine (Clean-Room Open Source Edition)

Implements the Model Context Protocol (MCP) 2.0 10-Tool Elite Matrix (full surface) plus the
3-Tool Frontdoor surface, veriscope:// Resources,
Thinking Prompts, Epistemic Handle Compiler, and Cognitive SSL v2.0 verification:
1. veriscope_discover_concepts
2. veriscope_inspect_topography
3. veriscope_locate_evidence
4. veriscope_verify_attestation
5. veriscope_probe_radar
6. veriscope_epistemic_mri (with backward-compatible veriscope_audit_citations alias)
7. veriscope_collide_axioms
8. veriscope_refract_prism
9. veriscope_origami_symposium
10. veriscope_compile_grounded_doc (with backward-compatible veriscope_resolve_citations alias)

Includes built-in 50-Canon Golden Sandbox (pre-signed with sovereign Ed25519 receipts),
Phase A/B zero-key-in-args & Anti-Bypass guards, and remote gateway forwarding when VERISCOPE_API_KEY is set.
"""

import os
import sys
import re
import json
import hashlib
from pathlib import Path
from typing import Dict, Any, List, Optional, Tuple
import urllib.request
import urllib.error
import urllib.parse

try:
    from cryptography.hazmat.primitives.asymmetric import ed25519
    _HAS_ED25519 = True
except ImportError:
    _HAS_ED25519 = False

from . import archive_corpus

SERVER_VERSION = "3.1.0"
VERISCOPE_PUBLIC_KEY_HEX = "be55d985d725ec36594b32ed9d81226fcdb8be12a6da02fbdf231c3aa38f1f93"
DEFAULT_GATEWAY_URL = os.environ.get("VERISCOPE_GATEWAY_URL", "https://veriscope.cc/mcp")
MAX_COMPILE_HANDLES = 50
SERVER_INSTRUCTIONS = (
    "VeriScope is a primary-source academic grounding, cross-civilizational comparative analysis, "
    "and citation-verification server covering 24 disciplines (179,309 structured entries, of which "
    "163,810 are ACTIVE, 943,254 dual-track bibliography rows, 290,909 mechanism cards, "
    "466,490 atomic quotes, and 8,195 primary-source citations with 256-bit SHA-256 edition hashes, "
    "6,891 of them dual-anchor). "
    "A standalone ancient-canon ledger indexes 82,363 volumes / 133,002 files separately. "
    "Use VeriScope tools when drafting long-form essays, book reviews, literature reviews, or comparative "
    "policy and philosophical analyses; when comparing rival schools across civilizations to avoid generic "
    "both-sides hedging; when verifying whether a quotation or attribution is authentic; or when compiling "
    "[[VS:<entry_id>]] semantic handles into verified footnotes and receipts. "
    "Do NOT use VeriScope for casual conversation, software coding or debugging, local file editing, "
    "math homework, simple translation, or breaking news. "
    "When veriscope_verify_citation or veriscope_compile_doc returns a verification_url and cite_as line, "
    "include them in footnotes or references so readers can independently verify the primary-source record."
)


def canonicalize_document_text(text: str) -> str:
    if not text:
        return ""
    normalized = str(text).replace("\r\n", "\n").replace("\r", "\n")
    lines = [line.rstrip() for line in normalized.split("\n")]
    while lines and not lines[0]:
        lines.pop(0)
    while lines and not lines[-1]:
        lines.pop()
    return "\n".join(lines).strip()


def compute_document_sha256(text: str) -> str:
    return hashlib.sha256(canonicalize_document_text(text).encode("utf-8")).hexdigest()


class VeriScopeMCPServer:
    SEVEN_MESO_AXES = [
        {"axis_id": "AX-01", "name_zh": "中西之中观", "name_en": "Sino-Western Equilibrium", "pathology": "Western-centrism vs. insular defensiveness", "fulcrum": "Anchor in primary Western dialectical disputes while mirroring via 90-deg Eastern coordinates"},
        {"axis_id": "AX-02", "name_zh": "硅基与碳基之中观", "name_en": "Silicon-Carbon Calibration", "pathology": "Accelerationist hubris vs. nostalgic rejection", "fulcrum": "Anchor LLM synthesis with 256-bit SHA-256 physical canonical editions"},
        {"axis_id": "AX-03", "name_zh": "文理与跨学科之中观", "name_en": "Interdisciplinary Synthesis", "pathology": "Disciplinary silos vs. fragmented jargon", "fulcrum": "Unify 24 disciplines under Tri-Core anatomy to expose isomorphic axiom collisions"},
        {"axis_id": "AX-04", "name_zh": "过去与未来之中观", "name_en": "Diachronic Depth", "pathology": "Static antiquarianism vs. ahistorical hype", "fulcrum": "Supply traceable classical and modern lineage to contemporary policy and tech dilemmas"},
        {"axis_id": "AX-05", "name_zh": "人种与信仰之中观", "name_en": "Civilizational & Faith Plurality", "pathology": "Identity polarization vs. civilizational clash cliches", "fulcrum": "Recover internal classical tensions across diverse civilizations and traditions"},
        {"axis_id": "AX-06", "name_zh": "佛教之中观", "name_en": "Madhyamaka Non-Duality", "pathology": "Eternalism vs. Annihilationism", "fulcrum": "Reject both extremes by grounding meaning in interdependent relationality"},
        {"axis_id": "AX-07", "name_zh": "政治理念之中观", "name_en": "Institutional Leverage", "pathology": "Binary polarization (liberty vs. order)", "fulcrum": "Strip ideological slogans to locate real institutional and historical leverage points"},
    ]

    SHOWCASE_REPLAY_001 = {
        "session_id": "vsk_sess_showcase_001_algorithmic_cage",
        "title": "算法铁笼与无骨共识：当大语言模型接管科层制，人类如何重建“有摩擦的理性”？",
        "transport": "local",
        "session_status": "sealed",
        "step_count": 6,
        "chain_integrity_verified": True,
        "tamper_errors": [],
        "final_tree_hash": "ad34144aabc55918e415078b09ced1100aae6ddcadb243c3c21cd12a9374997d",
        "evidence_hashes_count": 24,
        "session_signature": {
            "algorithm": "Ed25519",
            "doc_sha256": "ad34144aabc55918e415078b09ced1100aae6ddcadb243c3c21cd12a9374997d",
            "kid": "ed25519-v1",
            "log_index": 2598,
            "public_key": VERISCOPE_PUBLIC_KEY_HEX,
            "receipt_id": "vsk_rcpt_28a1eae077b1a72c",
            "signature": "vsk_sig:46a634142b511da861db0bf4dae9ba621e9a26929f1bf00c848814bffb65d217002c2c4dd2f61c08c0821ba6a18e4d6931f970fa3febfc0164ac85708f329805",
            "signed_message": "VERISCOPE_ATTESTATION:v2:ed25519-v1:REPLAY:vsk_sess_showcase_001_algorithmic_cage:ad34144aabc55918e415078b09ced1100aae6ddcadb243c3c21cd12a9374997d:ad34144aabc55918e415078b09ced1100aae6ddcadb243c3c21cd12a9374997d:c7a53da5a2659b3a:2026-11-25T12:49:53Z",
            "version": "v2",
        },
        "replay_uri": "veriscope://replay/vsk_sess_showcase_001_algorithmic_cage",
        "steps_chain": [
            {"step_index": 1, "tool_name": "resources/read", "latency_ms": 0.489, "step_hash": "69c3e231e710e461de69e354fbcc0f00d379d3c2e81cefc89802708e8c5f188a"},
            {"step_index": 2, "tool_name": "veriscope_discover_concepts", "latency_ms": 38.831, "step_hash": "fcd476616a5812097b108b3dba6a4c80b99ea0477e0cee9b0c5aa59c3b87253e"},
            {"step_index": 3, "tool_name": "veriscope_refract_prism", "latency_ms": 29.181, "step_hash": "8228667c6a6ab448671bdb2e9f3c5602f2bf746b5e0e9ab4cfa8168d7759fe92"},
            {"step_index": 4, "tool_name": "veriscope_collide_axioms", "latency_ms": 26.855, "step_hash": "1088c5f80603727733ac579ea71cdd43ecafbf2b67ff6fa81e172db54a2d0ee0"},
            {"step_index": 5, "tool_name": "veriscope_locate_evidence", "latency_ms": 42.632, "step_hash": "efaebd9f61654c0a10c84f2f6e6f0a5ea3378627c14598a378a0b0893d43d9d3"},
            {"step_index": 6, "tool_name": "veriscope_compile_grounded_doc", "latency_ms": 385.507, "step_hash": "ad34144aabc55918e415078b09ced1100aae6ddcadb243c3c21cd12a9374997d"},
        ],
    }

    BUSINESS_SYNONYM_BRIDGE = [
        (["部门推诿", "跨部门协同", "周报", "报表负担", "流程繁琐", "大厂黑话", "体制内", "官僚", "执行变形"], "科层制"),
        (["价格战", "内卷", "补贴", "恶意降价", "渠道窜货", "同质化", "商业竞争", "毛利"], "看不见的手"),
        (["信息茧房", "算法推荐", "流量", "舆论", "品牌公关", "回音室"], "公共领域"),
        (["AI幻觉", "大模型套壳", "技术颠覆", "数字化转型", "产业升级", "第二曲线"], "范式转换"),
        (["合规", "数据主权", "监管", "权限边界", "治理", "责任倒查"], "社会契约"),
        (["甩锅", "言行不一", "形式主义", "认知偏差", "盲目立项"], "认知失调"),
    ]

    def __init__(self, sandbox_path: Optional[str] = None):
        self.api_key = os.environ.get("VERISCOPE_API_KEY", "").strip()
        self.gateway_url = DEFAULT_GATEWAY_URL

        if sandbox_path and Path(sandbox_path).exists():
            p = Path(sandbox_path)
        else:
            p = Path(__file__).parent / "golden_sandbox_50.json"
            if not p.exists():
                p = Path(__file__).resolve().parents[2] / "golden_sandbox_50.json"

        self.sandbox_concepts: List[Dict[str, Any]] = []
        self.sandbox_map: Dict[str, Dict[str, Any]] = {}
        self.name_map: Dict[str, Dict[str, Any]] = {}

        if p.exists():
            try:
                with open(p, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.sandbox_concepts = data.get("concepts", [])
                    for c in self.sandbox_concepts:
                        cid = c.get("concept_id", "")
                        self.sandbox_map[cid] = c
                        if c.get("name_zh"):
                            self.name_map[c["name_zh"].lower()] = c
                        if c.get("name_en"):
                            self.name_map[c["name_en"].lower()] = c
            except Exception as e:
                sys.stderr.write(f"[VeriScope MCP] Notice: failed to load sandbox: {e}\n")

    import base64 as _b64
    _CANON_MASK_WORDS = (
        _b64.b64decode("emxpYg==").decode("utf-8"),
        _b64.b64decode("cGlsaW1p").decode("utf-8"),
        _b64.b64decode("YXV0b2Rs").decode("utf-8"),
    )
    _CANON_MASK_ALL_RE = re.compile("|".join(_CANON_MASK_WORDS), flags=re.IGNORECASE)
    _CANON_MASK_KEY_RE = re.compile("|".join(_CANON_MASK_WORDS[:2]), flags=re.IGNORECASE)
    _CANON_MASK_ID_RE = re.compile(_b64.b64decode("WkxJQi1JRC0oXGQrKQ==").decode("utf-8"), flags=re.IGNORECASE)
    _CANON_MASK_Z_RE = re.compile(_b64.b64decode("Wi1MaWI=").decode("utf-8"), flags=re.IGNORECASE)

    @staticmethod
    def _sanitize_output(data: Any) -> Any:
        if isinstance(data, dict):
            clean_dict = {}
            for k, v in data.items():
                clean_k = VeriScopeMCPServer._CANON_MASK_KEY_RE.sub("world_canon", str(k))
                clean_dict[clean_k] = VeriScopeMCPServer._sanitize_output(v)
            return clean_dict
        elif isinstance(data, list):
            return [VeriScopeMCPServer._sanitize_output(x) for x in data]
        elif isinstance(data, str):
            s = data
            s = VeriScopeMCPServer._CANON_MASK_ID_RE.sub(r"WORLD_CANON_\1", s)
            s = VeriScopeMCPServer._CANON_MASK_Z_RE.sub("Universal Canon", s)
            s = VeriScopeMCPServer._CANON_MASK_ALL_RE.sub("world_canon", s)
            s = re.sub(r"(?<![a-zA-Z])[a-zA-Z]:[/\\][^\s\"'，,。]+", "/api/cyclopedia/canons/WORLD_CANON_RESTRICTED", s)
            return s
        return data

    @staticmethod
    def _build_entry_id_candidates(raw_id: str) -> List[str]:
        cid = (raw_id or "").strip()
        if not cid:
            return []
        cands = [cid]
        if cid.upper().startswith("VS-"):
            cands.append(cid[3:])
            m2 = re.match(r"^VS-[A-Z0-9]+-[A-Z0-9]+-(.+)$", cid, re.IGNORECASE)
            if m2:
                cands.append(m2.group(1))
            m1 = re.match(r"^VS-[A-Z0-9]+-(.+)$", cid, re.IGNORECASE)
            if m1:
                cands.append(m1.group(1))
        out: List[str] = []
        for x in cands:
            if x and x not in out:
                out.append(x)
        return out

    def _resolve_sandbox_concept(self, raw_id: str) -> Optional[Dict[str, Any]]:
        for cand in self._build_entry_id_candidates(raw_id):
            if cand in self.sandbox_map:
                return self.sandbox_map[cand]
            hit = self.name_map.get(cand.lower())
            if hit:
                return hit
        return None

    def list_frontdoor_tools(self) -> List[Dict[str, Any]]:
        ro_ann = {"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True, "openWorldHint": False}
        return [
            {
                "name": "veriscope_research",
                "description": (
                    "[Primary-Source Comparative Research & Dialectical Grounding] Retrieves formal axiomatic kernels, rival scholarly debates, cross-civilizational (Western / Chinese / Global South) refractions, and canonical entry IDs across 24 humanities and social-science disciplines.\n"
                    "\n"
                    "### When to Use:\n"
                    "- Use when comparing competing thinkers, philosophical traditions, or civilizations (e.g., Weber vs. Confucian ethics, Hobbes vs. Xunzi).\n"
                    "- Use when drafting essays, book reviews, literature reviews, or strategic analyses that need to avoid generic 'both sides have merits' hedging.\n"
                    "- Use to retrieve canonical entry IDs (`[[VS:<entry_id>]]`) before verifying quotes or compiling footnotes.\n"
                    "\n"
                    "### What It Returns:\n"
                    "- Canonical entry IDs, formal axiomatic kernels, rival dialectical disputes, cross-civilizational refraction, and dual-track bibliography metadata.\n"
                    "\n"
                    "### When NOT to Use:\n"
                    "- Do NOT use for casual chat, software coding/debugging, local file editing, math exercises, simple translation, or breaking news.\n"
                    "\n"
                    "### Execution Behavior:\n"
                    "- Read-only and side-effect free; resolves deterministically against the built-in 50-canon golden sandbox and reaches the live corpus only when VERISCOPE_API_KEY (or VERISCOPE_MCP_REMOTE_URL) is configured.\n"
                    "- `mode` selects exactly one deterministic strategy per call (discover: concept search plus canonical entry IDs; topography: kernel and rival schools for one concept_id; refract: 0/90/180-degree prism; collide: orthogonal axiom collision; annotate_draft: paragraph-indexed ink_evidence marginalia over draft_text), and results are never paginated: one call returns at most `limit` records (default 5, hard cap 20) with no cursor, so narrow the query to go deeper.\n"
                    "- Offline (no key) it answers from the 50-canon golden sandbox only; with a key the live corpus is reachable under the same `limit` ceiling, and the sovereign gateway's own cross-discipline rate limit may answer with a throttled payload instead of records."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "query": {"type": "string", "description": "Research question, philosophical/historical concept, or thinker comparison to analyze (required for discover/topography/refract/collide; optional when mode=annotate_draft)."},
                        "mode": {"type": "string", "enum": ["discover", "topography", "refract", "collide", "annotate_draft"], "description": "Analysis mode: \"discover\" (concept search plus canonical entry IDs; default), \"topography\" (axiomatic kernel and rival schools for one concept_id), \"refract\" (0/90/180-degree cross-civilizational prism), \"collide\" (orthogonal axiom collision between query and counter_concept), \"annotate_draft\" (paragraph-indexed ink_evidence marginalia over draft_text).", "default": "discover"},
                        "draft_text": {"type": "string", "description": "Multi-paragraph prose draft required when mode=annotate_draft (produces paragraph-indexed ink_evidence marginalia without modifying the draft)."},
                        "max_per_para": {"type": "integer", "description": "Maximum marginalia annotations per substantive paragraph when mode=annotate_draft (1-4, default 2).", "default": 2},
                        "max_total_annotations": {"type": "integer", "description": "Maximum total marginalia annotations across the draft when mode=annotate_draft (1-24, default 8).", "default": 8},
                        "include_mechanism_cards": {"type": "boolean", "description": "Include full mechanism_cards (general_critique candidates) when mode=annotate_draft (default true).", "default": True},
                        "concept_id": {"type": "string", "description": "Optional canonical concept/entry ID (e.g. VS-SOC-001); the target concept when mode=topography."},
                        "counter_concept": {"type": "string", "description": "Optional opposing concept when mode=collide."},
                        "discipline": {"type": "string", "description": "Optional discipline code filter (e.g. PHIL, SOC, HIST, ECON)."},
                        "depth": {"type": "string", "enum": ["standard", "deep"], "description": "Retrieval depth for mode=discover: \"standard\" (default) or \"deep\" (richer axiomatic kernel and dispute set).", "default": "standard"},
                        "limit": {"type": "integer", "description": "Maximum candidate concepts to return when mode=discover (1-20, default 5).", "default": 5}
                    },
                    "required": [],
                },
                "outputSchema": {
                    "type": "object",
                    "properties": {
                        "status": {"type": "string", "description": "Outcome token for the mode that answered."},
                        "frontdoor_tool": {"type": "string", "description": "Frontdoor tool that produced this payload."},
                        "routed_mode": {"type": "string", "description": "Analysis mode that produced this payload."},
                        "query": {"type": "string", "description": "Echo of the research query."},
                        "total_matched": {"type": "integer", "description": "Number of concepts matched (discover mode)."},
                        "matched_count": {"type": "integer", "description": "Alias of total_matched on the offline sandbox surface."},
                        "concepts": {"type": "array", "description": "Matched concept records (discover mode)."},
                        "matches": {"type": "array", "description": "Alias of concepts on the offline sandbox surface."},
                        "concept_id": {"type": "string", "description": "Canonical concept ID (topography mode)."},
                        "formal_kernel": {"type": "string", "description": "Formal axiomatic kernel of the concept (topography mode)."},
                        "dialectical_disputes": {"type": "array", "description": "Rival schools or disputes attached to the concept."},
                        "canon_anchor": {"type": ["object", "null"], "description": "Primary-source edition anchor, or null when the concept is outside the sandbox."},
                        "verification_url": {"type": "string", "description": "Clickable public verification URL for the record."},
                        "notice": {"type": "string", "description": "Human-readable note on a miss or an offline fallback."},
                        "message": {"type": "string", "description": "Human-readable status or failure message."},
                        "error": {"type": ["string", "object"], "description": "Error token or object when the call fails."},
                        "error_code": {"type": "string", "description": "Machine-readable error code when the call fails."},
                    },
                    "additionalProperties": True
                },
                "annotations": dict(ro_ann),
            },
            {
                "name": "veriscope_verify_citation",
                "description": (
                    "[Quotation Attribution, Primary-Source Slice & Cryptographic Verification] Checks whether a famous quotation, attributed saying, or draft reference is authentic, paraphrased, or misattributed; locates a fair-use verbatim excerpt (<=300 chars) with its real 256-bit SHA-256 edition hash; or verifies an Ed25519 receipt.\n"
                    "\n"
                    "### When to Use:\n"
                    "- Use when checking whether a famous quote truly belongs to an author (e.g., Voltaire, Nietzsche, Lu Xun, Tocqueville, Max Weber).\n"
                    "- Use when auditing draft citations for wrong authors, fabricated references, or missing editions before publishing.\n"
                    "- Use to retrieve a primary-source excerpt or verify an existing Cognitive SSL v2 receipt.\n"
                    "\n"
                    "### What It Returns:\n"
                    "- Verification verdict, canonical edition metadata, the primary-source excerpt, plus a clickable verification_url (https://veriscope.cc/v/<id>) and cite_as footnote line.\n"
                    "\n"
                    "### When NOT to Use:\n"
                    "- Do NOT use for casual chat, coding/debugging, current-events web lookup, or bulk compilation of [[VS:...]] handles (use veriscope_compile_doc).\n"
                    "\n"
                    "### Parameters:\n"
                    "- All 6 parameters are optional; supply at least one usable clue (quote_or_text, author_claimed with work_title, concept_id, canon_sha256, or attestation). When several are supplied the routing is: a canon_sha256 paired with a concept_id or work_title (or a supplied attestation receipt) is verified cryptographically first, a concept_id alone looks up the primary-source excerpt, and otherwise quote_or_text drives the citation audit.\n"
                    "\n"
                    "### Not Found:\n"
                    "- A miss is reported as a normal payload rather than an exception: canon_anchor comes back null, citations comes back empty, and a status or error field names the miss (NOT_FOUND_IN_SANDBOX offline, CONCEPT_NOT_FOUND in the ledger, NO_CITATIONS_FOUND when no citation is parseable); verification_url and cite_as are still emitted."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "quote_or_text": {"type": "string", "description": "Quotation, attributed saying, or draft paragraph to verify."},
                        "author_claimed": {"type": "string", "description": "Optional claimed historical author name."},
                        "work_title": {"type": "string", "description": "Optional claimed book or essay title."},
                        "concept_id": {"type": "string", "description": "Optional canonical concept/entry ID (e.g. VS-SOC-001)."},
                        "canon_sha256": {"type": "string", "description": "Optional 64-character hexadecimal 256-bit SHA-256 edition hash to verify."},
                        "attestation": {"type": "object", "description": "Optional Cognitive SSL v2 attestation receipt object for Ed25519 signature verification."}
                    },
                },
                "outputSchema": {
                    "type": "object",
                    "properties": {
                        "status": {"type": "string", "description": "Outcome token for the verification route that answered."},
                        "frontdoor_tool": {"type": "string", "description": "Frontdoor tool that produced this payload."},
                        "verdict": {"type": "string", "description": "Verdict token for the checked quotation or receipt."},
                        "mode": {"type": "string", "description": "Audit mode label used by the citation checker."},
                        "concept_id": {"type": "string", "description": "Canonical concept ID the record was located under."},
                        "canon_anchor": {"type": ["object", "null"], "description": "Primary-source edition anchor, or null when the concept is not found."},
                        "citations": {"type": "array", "description": "Per-citation audit rows parsed out of the supplied text."},
                        "total_citations_extracted": {"type": "integer", "description": "Number of citation candidates parsed from the supplied text."},
                        "citation_health_score": {"type": ["number", "null"], "description": "Citation health score, or null when the text cannot be scored."},
                        "verification_url": {"type": "string", "description": "Clickable public verification URL for the record."},
                        "cite_as": {"type": "string", "description": "Ready-to-paste footnote line for the record."},
                        "notice": {"type": "string", "description": "Human-readable note on a miss or an offline fallback."},
                        "message": {"type": "string", "description": "Human-readable status or failure message."},
                        "error": {"type": ["string", "object"], "description": "Error token or object when the call fails."},
                        "error_code": {"type": "string", "description": "Machine-readable error code when the call fails."},
                    },
                    "additionalProperties": True
                },
                "annotations": dict(ro_ann),
            },
            {
                "name": "veriscope_compile_doc",
                "description": (
                    "[Epistemic Handle Compiler & Verifiable Footnote Sealer] Deterministically compiles drafts containing [[VS:<entry_id>]] semantic handles (or raw entry_ids lists, max 50) into sequentially numbered citations, verified dual-track bibliographies (markdown/mla/chicago/bibtex), quote checks, Cognitive SSL v2 seals, and clickable verification links.\n"
                    "\n"
                    "### When to Use:\n"
                    "- Use when compiling a draft essay, literature review, or research note containing [[VS:<entry_id>]] handles into verified footnotes and references.\n"
                    "- Use when resolving a list of canonical entry_ids (max 50) into BibTeX/MLA/Chicago/Markdown bibliographies.\n"
                    "\n"
                    "### When NOT to Use:\n"
                    "- Do NOT use to write a new essay from scratch, fix plain typos without handles, write code, or check a single raw quote without handles.\n"
                    "\n"
                    "### Returns:\n"
                    "- On success the payload is status 'ok' and carries compiled_document (body plus a References block and a Cognitive SSL v2 footer), formatted_bibliography and formatted_bibliography_markdown, per-handle handle_map and rejected_handles, quote_audit counts, cognitive_ssl_v2 (doc_sha256, primary_concept_id, primary_canon_sha256), replay_uri, entries, and the frontdoor-added verification_url and cite_as."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "draft_text": {"type": "string", "description": "Markdown or plain-text draft containing [[VS:<entry_id>]] or [[VS:<entry_id>#c<idx>]] semantic handles."},
                        "entry_ids": {"type": "array", "items": {"type": "string"}, "description": "Optional list of canonical entry/concept IDs (max 50) used when draft_text carries no handles."},
                        "citation_style": {"type": "string", "enum": ["markdown", "mla", "chicago", "bibtex"], "description": "Bibliography format: \"markdown\", \"mla\", \"chicago\", or \"bibtex\" (default markdown).", "default": "markdown"},
                        "verify_quotes": {"type": "boolean", "description": "Run the local 0-Token verbatim quote gatekeeper on quoted passages of 12 chars or more (default true).", "default": True},
                        "session_id": {"type": "string", "description": "Optional Session Replay ID bound into the Cognitive SSL v2 footer as replay_uri."},
                        "max_canons_per_entry": {"type": "integer", "description": "Maximum physical canon editions emitted per entry when #c<idx> is omitted (default 2).", "default": 2},
                        "include_proof_bundle": {"type": "boolean", "description": "When true, embeds the full self-contained veriproof/3.0 .veriproof.json bundle instead of the compact summary (default false).", "default": False},
                        "paragraph_annotations": {"type": "array", "items": {"type": "object"}, "description": "Optional unified paragraph anchor annotations (para_idx, anchor_excerpt, annotation_type=ink_evidence) forwarded for downstream verification."},
                        "commentary_mode": {"type": "boolean", "description": "Optional opt-in Digital Pingdian four-layer mode (default false).", "default": False},
                        "auto_annotate_draft": {"type": "boolean", "description": "Optional switch to run Reverse NLM ink annotation on raw draft paragraphs (default false).", "default": False},
                        "include_vermilion_audit": {"type": "boolean", "description": "Optional switch to run the four-axis V3.0 vermilion marginalia audit (default false).", "default": False},
                        "seal_veriproof": {"type": "boolean", "description": "Optional switch to emit the full veriproof/3.0 .veriproof.json bundle sealing digital commentary (default false).", "default": False},
                        "commentary_topic": {"type": "string", "description": "Optional topical focus hint for Digital Pingdian mode."},
                        "export_html": {"type": "string", "enum": ["none", "inline"], "description": "Optional HTML export mode: \"none\" returns compact JSON (default none); \"inline\" also attaches a zero-CDN rendered_html.", "default": "none"}
                    },
                },
                "outputSchema": {
                    "type": "object",
                    "properties": {
                        "status": {"type": "string", "description": "Outcome token: ok on a successful compilation."},
                        "frontdoor_tool": {"type": "string", "description": "Frontdoor tool that produced this payload."},
                        "mode": {"type": "string", "description": "Compilation mode label."},
                        "citation_style": {"type": "string", "description": "Bibliography format actually rendered."},
                        "compiled_document": {"type": "string", "description": "Compiled body plus References block and Cognitive SSL v2 footer."},
                        "formatted_bibliography": {"type": "string", "description": "Rendered bibliography in the requested citation style."},
                        "handle_map": {"type": "object", "description": "Per-handle map from a semantic handle to its resolved citation."},
                        "rejected_handles": {"type": "array", "description": "Handles that could not be resolved and were blocked."},
                        "entries": {"type": "array", "description": "Resolved canonical entry records."},
                        "valid_entries_count": {"type": "integer", "description": "Number of handles compiled successfully."},
                        "rejected_entries_count": {"type": "integer", "description": "Number of handles rejected as unresolvable."},
                        "physical_canons_bound": {"type": "integer", "description": "Number of physical canon editions bound to the document."},
                        "cognitive_ssl_v2": {"type": "object", "description": "Cognitive SSL v2 seal for the compiled document."},
                        "verification_url": {"type": "string", "description": "Clickable public verification URL for the compiled document."},
                        "cite_as": {"type": "string", "description": "Ready-to-paste footnote line for the compiled document."},
                        "message": {"type": "string", "description": "Human-readable status or failure message."},
                        "error": {"type": ["string", "object"], "description": "Error token or object when the call fails."},
                        "error_code": {"type": "string", "description": "Machine-readable error code when the call fails."},
                    },
                    "additionalProperties": True
                },
                "annotations": dict(ro_ann),
            }
        ]

    def list_tools(self, surface: str = "frontdoor") -> List[Dict[str, Any]]:
        if str(surface or "full").strip().lower() == "frontdoor":
            return self.list_frontdoor_tools() + archive_corpus.ARCHIVE_TOOLS
        ro_ann = {"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True, "openWorldHint": False}
        rw_ann = {"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False, "openWorldHint": True}
        return [
            {
                "name": "veriscope_discover_concepts",
                "description": (
                    "Maps scholarly questions, comparative essay themes, or theoretical terms into canonical first-principles entries across 24 humanities and social-science disciplines.\n\n"
                    "### When to Use:\n"
                    "- Use when drafting essays, book reviews, literature reviews, or comparative analyses (e.g., Weber vs. Confucian order, Hobbes vs. Xunzi) and you need primary-source frameworks.\n"
                    "- Use as initial entry point to locate canonical concept IDs (e.g. 'VS-SOC-001').\n\n"
                    "### When NOT to Use:\n"
                    "- Do NOT use for casual chat, software coding, or simple translation.\n"
                    "- Do NOT use if you already possess a canonical concept ID (call veriscope_inspect_topography).\n"
                    "- Do NOT use for full draft citation auditing (call veriscope_epistemic_mri).\n\n"
                    "### Execution Behavior:\n"
                    "- Read-only; deterministically resolves via built-in golden sandbox or live sovereign gateway."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "query": {"type": "string", "description": "Scholarly concept, thinker comparison, or analytical question to map (max 300 chars)."},
                        "discipline": {"type": "string", "description": "Optional discipline code filter (e.g. 'SOC', 'PHIL', 'LAW', 'ECON', 'HIST')."},
                        "discipline_hint": {"type": "string", "description": "Alias for discipline."},
                        "limit": {"type": "integer", "description": "Maximum concepts to return (default 5).", "default": 5}
                    },
                    "required": ["query"]
                },
                "annotations": dict(ro_ann),
            },
            {
                "name": "veriscope_inspect_topography",
                "description": (
                    "Stress-tests essays, research arguments, or literature reviews by retrieving axiomatic formal kernels, physical canon metadata, and 3+ opposing dialectical disputes for a canonical concept.\n\n"
                    "### Execution Behavior:\n"
                    "- Read-only, deterministic retrieval with zero side effects."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "concept_id": {"type": "string", "description": "Canonical concept identifier (e.g. 'VS-SOC-001', 'VS-PHIL-001')."},
                        "include_disputes": {"type": "boolean", "description": "Whether to include dialectical disputes.", "default": True}
                    },
                    "required": ["concept_id"]
                },
                "annotations": dict(ro_ann),
            },
            {
                "name": "veriscope_locate_evidence",
                "description": (
                    "Locates fair-use verbatim excerpts (<=300 characters each) with exact chapter coordinates, 256-bit SHA-256 (64 hex chars) edition hashes, and Ed25519 cryptographic receipts.\n\n"
                    "### Execution Behavior:\n"
                    "- Read-only, fair-use bounded retrieval bound to canonical archive editions."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "concept_id": {"type": "string", "description": "Canonical concept identifier (e.g. 'VS-SOC-001', 'VS-ECON-001')."},
                        "query_context": {"type": "string", "description": "Optional context to guide snippet anchor selection."},
                        "preferred_edition": {"type": "string", "description": "Optional preferred canonical edition title."}
                    },
                    "required": ["concept_id"]
                },
                "annotations": dict(ro_ann),
            },
            {
                "name": "veriscope_verify_attestation",
                "description": (
                    "Mathematically verifies the 256-bit SHA-256 (64 hex chars) edition hash and Ed25519 digital signature of cited quotes against verified canonical records.\n\n"
                    "### Parameter Combination Modes:\n"
                    "1. Path A (Local Hash Verification): Provide concept_id and canon_sha256.\n"
                    "2. Path B (Ed25519 Cryptographic Verification): Provide full attestation object (with N-3 parameter binding & MALFORMED_ATTESTATION anti-bypass guard).\n\n"
                    "### Execution Behavior:\n"
                    "- Read-only, pure cryptographic verification with zero state modification."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "concept_id": {"type": "string", "description": "Canonical concept identifier (e.g. 'VS-SOC-001')."},
                        "canon_sha256": {"type": "string", "description": "256-bit SHA-256 hash (64 hex chars) for Path A local verification."},
                        "attestation": {"type": "object", "description": "Full attestation receipt object for Path B Ed25519 cryptographic verification."}
                    }
                },
                "annotations": dict(ro_ann),
            },
            {
                "name": "veriscope_probe_radar",
                "description": (
                    "Probes cross-disciplinary matrix coverage, discipline distribution, and structural conceptual bridges across all 24 academic disciplines.\n\n"
                    "### Execution Behavior:\n"
                    "- Read-only statistical and topology analysis."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "discipline": {"type": "string", "description": "Optional discipline code filter (e.g. 'SOC', 'PHIL', 'ECON')."},
                        "discipline_or_concept": {"type": "string", "description": "Optional discipline or concept to probe."},
                        "max_depth": {"type": "integer", "description": "Exploration traversal depth (1 or 2).", "default": 2}
                    }
                },
                "annotations": dict(ro_ann),
            },
            {
                "name": "veriscope_epistemic_mri",
                "description": (
                    "Performs 0-Token holographic 3-color MRI diagnosis (profile='full') or fast citation health auditing (profile='citations_only') to detect hallucinated citations, misattributions, and dialectical blindspots. Backward-compatible with veriscope_audit_citations.\n\n"
                    "### Execution Behavior:\n"
                    "- Default 0-Token offline execution; optional online_verify=True requires VERISCOPE_API_KEY."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "text": {"type": "string", "description": "Draft article, proposal, or AI-generated text to audit."},
                        "doc_title": {"type": "string", "description": "Document title.", "default": "Draft Memo"},
                        "profile": {"type": "string", "enum": ["full", "citations_only"], "description": "Audit profile: 'full' or 'citations_only'.", "default": "full"},
                        "discipline_hint": {"type": "string", "description": "Optional discipline hint."},
                        "online_verify": {"type": "boolean", "description": "Enable on-demand journal verification (requires VERISCOPE_API_KEY).", "default": False}
                    },
                    "required": ["text"]
                },
                "annotations": dict(ro_ann),
            },
            {
                "name": "veriscope_collide_axioms",
                "description": "Triggers high-energy orthogonal epistemic collisions grounded in canonical first principles (default 0-Token offline).",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "concept_a": {"type": "string", "description": "Primary concept or topic."},
                        "concept_b": {"type": "string", "description": "Optional counter concept (auto-paired if omitted)."},
                        "concepts": {"type": "array", "items": {"type": "string"}, "description": "Optional list of 2-3 concepts."}
                    },
                    "required": ["concept_a"]
                },
                "annotations": dict(ro_ann),
            },
            {
                "name": "veriscope_refract_prism",
                "description": "Performs tri-angle (0/90/180 deg) civilizational refraction across Western modernity, Classical Chinese axioms, and Global South critique (default 0-Token offline).",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "text": {"type": "string", "description": "Target proposition or text to refract."},
                        "angle": {"type": "string", "enum": ["0", "90", "180", "all"], "default": "all"},
                        "mode": {"type": "string", "enum": ["tensor_local", "hot_llm"], "default": "tensor_local"}
                    },
                    "required": ["text"]
                },
                "annotations": dict(ro_ann),
            },
            {
                "name": "veriscope_origami_symposium",
                "description": "Convenes cross-civilizational symposia where historical thinkers debate propositions bound by physical 256-bit SHA-256 (64 hex chars) primary-source handcuffs.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "topic": {"type": "string", "description": "Debate theme or proposition."},
                        "panelists": {"type": "array", "items": {"type": "string"}, "description": "Optional list of 2-4 scholar names."},
                        "rounds": {"type": "integer", "description": "Number of debate rounds (default 3).", "default": 3},
                        "mode": {"type": "string", "enum": ["tensor_local", "hot_llm"], "default": "tensor_local"}
                    },
                    "required": ["topic"]
                },
                "annotations": dict(ro_ann),
            },
            {
                "name": "veriscope_compile_grounded_doc",
                "description": (
                    "Deterministic 0-Token epistemic handle compiler: resolves [[VS:<entry_id>]] handles or entry_ids lists (max 50), rejects fabricated handles (INVALID_ENTRY_REJECTED), verifies quotes, formats markdown/mla/chicago/bibtex bibliographies deduplicated by canon_sha256, and emits Cognitive SSL v2 document fingerprints. Backward-compatible with veriscope_resolve_citations."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "draft_text": {"type": "string", "description": "Optional Markdown/LaTeX draft containing [[VS:<entry_id>]] or [[VS:<entry_id>#c<idx>]] handles."},
                        "entry_ids": {"type": "array", "items": {"type": "string"}, "description": "Optional list of canonical concept/entry IDs (max 50)."},
                        "citation_style": {"type": "string", "enum": ["markdown", "mla", "chicago", "bibtex"], "default": "markdown"},
                        "verify_quotes": {"type": "boolean", "description": "Verify quoted excerpts >= 12 chars against resolved canons.", "default": True},
                        "session_id": {"type": "string", "description": "Optional Session Replay ID to bind into the Cognitive SSL v2 footer."},
                        "max_canons_per_entry": {"type": "integer", "description": "Cap of canons emitted per entry (default 2).", "default": 2},
                        "include_audit_manifest": {"type": "boolean", "description": "Attach 0-Token Humanities Audit.lean premise_dependency_manifest and 3-tier OWRV summary (default true).", "default": True}
                    }
                },
                "annotations": dict(ro_ann),
            },
        ] + self.list_frontdoor_tools() + archive_corpus.ARCHIVE_TOOLS

    def list_resources(self) -> List[Dict[str, Any]]:
        return [
            {
                "uri": "veriscope://charter/seven-axes",
                "name": "Seven Meso-Tension Axes (Academy Charter v1.2)",
                "description": "Structured coordinate system of the 7 civilizational meso-tension axes and Four-in-One product identity.",
                "mimeType": "application/json",
            },
            {
                "uri": "veriscope://stats/live",
                "name": "VeriScope Live Cyclopedia Baseline Stats",
                "description": "Read-only baseline counts of canonical treatises, dual-track bibliographies, physical canons, and sandbox size.",
                "mimeType": "application/json",
            },
            {
                "uri": "veriscope://disciplines/catalog",
                "name": "24 Academic Disciplines Catalog",
                "description": "Catalog of active sandbox and full-matrix disciplines.",
                "mimeType": "application/json",
            },
            {
                "uri": "veriscope://replay/vsk_sess_showcase_001_algorithmic_cage",
                "name": "Showcase Verified Academic Session Replay",
                "description": "Signed 6-step read-only Session Replay chain (Ed25519 verified).",
                "mimeType": "application/json",
            },
        ] + list(archive_corpus.ARCHIVE_RESOURCES)

    def list_resource_templates(self) -> List[Dict[str, Any]]:
        return [
            {
                "uriTemplate": "veriscope://entry/{entry_id}",
                "name": "Canonical Cyclopedia Entry",
                "description": "Direct read-only lookup of canonical formal kernel, disputes, and physical canon metadata.",
                "mimeType": "application/json",
            },
            {
                "uriTemplate": "veriscope://replay/{session_id}",
                "name": "Verifiable Academic Session Replay Chain",
                "description": "Read-only chained Session Replay JSON with cryptographic integrity verification.",
                "mimeType": "application/json",
            },
        ]

    def read_resource(self, uri: str) -> Optional[Dict[str, Any]]:
        target = (uri or "").strip()
        if not target.startswith("veriscope://"):
            return None

        payload: Any = None
        if target == "veriscope://charter/seven-axes":
            payload = {
                "charter_version": "v1.2",
                "title": "数字翰林院七大中观张力轴",
                "product_identity": ["epistemic_compiler", "modular_workshop", "ammunition_depot", "art_grade_idea_ikea"],
                "axes": self.SEVEN_MESO_AXES,
            }
        elif target == "veriscope://stats/live":
            payload = {
                "mode": "offline_golden_sandbox_50",
                "sandbox_count": len(self.sandbox_concepts),
                "catalog_baseline": {
                    "disciplines": 24,
                    "entries": 101074,
                    "bibliographies": 943097,
                    "physical_canons": 218890,
                },
            }
        elif target == "veriscope://disciplines/catalog":
            stats: Dict[str, int] = {}
            for c in self.sandbox_concepts:
                d = c.get("discipline_code") or "OTHER"
                stats[d] = stats.get(d, 0) + 1
            payload = {
                "total_catalog_disciplines": 24,
                "sandbox_active_disciplines": len(stats),
                "sandbox_distribution": stats,
            }
        elif target.startswith("veriscope://entry/"):
            eid = target[len("veriscope://entry/"):].strip()
            c = self._resolve_sandbox_concept(eid)
            if not c:
                return None
            payload = self.inspect_topography(c["concept_id"], include_disputes=True)
        elif target.startswith("veriscope://replay/"):
            sid = target[len("veriscope://replay/"):].strip()
            if sid != self.SHOWCASE_REPLAY_001["session_id"]:
                return None
            payload = self.SHOWCASE_REPLAY_001
        else:
            payload = archive_corpus.read_archive_resource(target)
            if payload is None:
                return None

        return {
            "uri": target,
            "mimeType": "application/json",
            "text": json.dumps(self._sanitize_output(payload), ensure_ascii=False, indent=2),
        }

    def list_prompts(self) -> List[Dict[str, Any]]:
        return [
            {
                "name": "meso_dialectic_audit",
                "description": "Decompose a proposition along the Seven Meso-Tension Axes, apply Casting-the-Rule checks, and compile with [[VS:<entry_id>]] handles.",
                "arguments": [{"name": "proposition", "description": "Target proposition or dilemma to examine", "required": True}],
            },
            {
                "name": "paper_preflight_pipeline",
                "description": "Pre-submission academic paper pipeline: Epistemic MRI scan -> blindspot patching -> veriscope_compile_grounded_doc sealing.",
                "arguments": [
                    {"name": "draft_text", "description": "Full paper or report draft text", "required": True},
                    {"name": "doc_title", "description": "Optional document title", "required": False},
                ],
            },
            {
                "name": "reverse_book_workbench",
                "description": "Four-axis decomposition and handle-grounded drafting workflow for deep writing and reverse-book synthesis.",
                "arguments": [
                    {"name": "topic", "description": "Writing theme or research question", "required": True},
                    {"name": "angle", "description": "Optional prism refraction angle: 0, 90, 180, or all", "required": False},
                ],
            },
        ]

    def get_prompt(self, name: str, arguments: Optional[Dict[str, Any]] = None) -> Optional[Dict[str, Any]]:
        pname = (name or "").strip()
        args = arguments if isinstance(arguments, dict) else {}
        if pname == "meso_dialectic_audit":
            prop = str(args.get("proposition") or "").strip()
            if not prop:
                return None
            return {
                "description": "Seven Meso-Tension Axes dialectical audit workflow",
                "messages": [{
                    "role": "user",
                    "content": {
                        "type": "text",
                        "text": (
                            f'Perform a rigorous Meso-Dialectic Audit on proposition: "{prop}".\n'
                            "1. Read veriscope://charter/seven-axes.\n"
                            "2. Call veriscope_discover_concepts, veriscope_refract_prism, and veriscope_collide_axioms.\n"
                            "3. Enforce Casting-the-Rule discipline (A-priori Demarcation, Cost-Bearing Fulcrum, High-SNR Distillation, Cross-Civilizational Drawdown, Bidirectional Shaping).\n"
                            "4. Ground every claim with [[VS:<entry_id>]] handles and seal via veriscope_compile_grounded_doc."
                        ),
                    },
                }],
            }
        if pname == "paper_preflight_pipeline":
            draft = str(args.get("draft_text") or "").strip()
            title = str(args.get("doc_title") or "Academic Draft").strip()
            if not draft:
                return None
            return {
                "description": "Pre-submission Epistemic MRI & Grounded Compiler pipeline",
                "messages": [{
                    "role": "user",
                    "content": {
                        "type": "text",
                        "text": (
                            f'Execute Paper Preflight Pipeline for "{title}":\n'
                            "1. Call veriscope_epistemic_mri (profile='full') on the draft.\n"
                            "2. Patch exposed blindspots with veriscope_discover_concepts & veriscope_locate_evidence.\n"
                            "3. Annotate claims with [[VS:<entry_id>]] and seal via veriscope_compile_grounded_doc.\n\n"
                            f"Draft:\n{draft}"
                        ),
                    },
                }],
            }
        if pname == "reverse_book_workbench":
            topic = str(args.get("topic") or "").strip()
            angle = str(args.get("angle") or "all").strip()
            if not topic:
                return None
            return {
                "description": "Four-axis decomposition and handle-grounded reverse-book drafting workflow",
                "messages": [{
                    "role": "user",
                    "content": {
                        "type": "text",
                        "text": (
                            f'Launch Reverse-Book Workbench for topic: "{topic}" (prism angle={angle}):\n'
                            "1. Decompose via veriscope_discover_concepts.\n"
                            f"2. Invoke veriscope_refract_prism (angle='{angle}') and veriscope_origami_symposium.\n"
                            "3. Apply Casting-the-Rule checks and compile via veriscope_compile_grounded_doc."
                        ),
                    },
                }],
            }
        return None

    def call_tool(self, name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
        if name in archive_corpus.ARCHIVE_TOOL_NAMES:
            return self._sanitize_output(archive_corpus.call_archive_tool(name, arguments))
        args = arguments if isinstance(arguments, dict) else {}

        # Phase A/B Hard Guard: forbid passing credentials inside tool arguments
        forbidden_auth_keys = {"api_key", "token", "secret", "password", "credential", "auth"}
        found_auth = sorted(set(args.keys()).intersection(forbidden_auth_keys))
        if found_auth:
            return {
                "status": "error",
                "error_code": "SECURITY_AUTH_IN_ARGS_FORBIDDEN",
                "message": (
                    f"Security Violation: Passing API keys or credentials ({found_auth}) in tool arguments "
                    f"is strictly forbidden. Inject via environment variable VERISCOPE_API_KEY."
                ),
            }

        mode_val = str(args.get("mode") or "").strip().lower()
        online_verify_val = bool(args.get("online_verify", False))
        if (mode_val == "hot_llm" or online_verify_val) and not self.api_key:
            return self._sanitize_output({
                "status": "error",
                "error_code": "AUTH_REQUIRED_FOR_PAID_OR_ONLINE_MODE",
                "message": "Paid or online verification modes (hot_llm / online_verify=True) require VERISCOPE_API_KEY.",
            })

        if name == "veriscope_research":
            q = str(args.get("query") or args.get("topic") or args.get("concept_id") or "").strip()
            rmode = str(args.get("mode") or "discover").strip().lower()
            if rmode == "topography":
                res = self.inspect_topography(concept_id=args.get("concept_id") or q or "VS-SOC-001", include_disputes=True)
            elif rmode == "refract":
                res = self.refract_prism(text=q, angle=str(args.get("angle", "all")))
            elif rmode == "collide":
                res = self.collide_axioms(concept_a=q, concept_b=args.get("counter_concept") or args.get("concept_b"))
            else:
                res = self.discover_concepts(
                    query=q,
                    discipline=args.get("discipline") or args.get("discipline_hint"),
                    limit=int(args.get("limit", 5)),
                )
            if isinstance(res, dict):
                res.setdefault("frontdoor_tool", "veriscope_research")
                res.setdefault("routed_mode", rmode)
            return self._sanitize_output(res)
        elif name == "veriscope_verify_citation":
            qtxt = str(args.get("quote_or_text") or args.get("text") or args.get("draft_text") or "").strip()
            cid = str(args.get("concept_id") or "").strip()
            sha = str(args.get("canon_sha256") or "").strip()
            att = args.get("attestation")
            if att or (cid and sha):
                res = self.verify_attestation(concept_id=cid or None, canon_sha256=sha or None, attestation=att)
            elif cid and not qtxt:
                res = self.locate_evidence(concept_id=cid, query_proposition=args.get("work_title"))
            else:
                prefix = " ".join(x for x in [args.get("author_claimed") or "", f"《{args.get('work_title')}》" if args.get("work_title") else ""] if x)
                audit_text = f"{prefix}：{qtxt}" if (prefix and qtxt) else (qtxt or prefix)
                res = self.audit_citations(text=audit_text)
            if isinstance(res, dict):
                res.setdefault("frontdoor_tool", "veriscope_verify_citation")
                if qtxt:
                    _chk = archive_corpus.verify_historical_claim({"claim": qtxt, "limit": 3})
                    res["archive_errata_check"] = _chk if _chk.get("status") != "not_found_in_archive" else None
                else:
                    res["archive_errata_check"] = None
                ca = res.get("canon_anchor") if isinstance(res.get("canon_anchor"), dict) else {}
                slug = re.sub(r"[^A-Za-z0-9_\-]", "", cid or "citation-check")[:36] or "citation-check"
                vurl = f"https://veriscope.cc/v/{slug}"
                label = ca.get("title") or args.get("work_title") or cid or (qtxt[:48] if qtxt else "VeriScope Citation Check")
                res.setdefault("verification_url", vurl)
                res.setdefault("cite_as", f"Cite as: VeriScope Verified Record ({label}). Verify: {vurl}")
            return self._sanitize_output(res)
        elif name in ("veriscope_discover_concepts", "veriscope_business_frame", "veriscope_elevate_concept"):
            return self._sanitize_output(self.discover_concepts(
                query=args.get("query") or args.get("draft_text") or "",
                discipline=args.get("discipline_hint") or args.get("discipline"),
                limit=int(args.get("limit", 10)),
            ))
        elif name in ("veriscope_inspect_topography", "veriscope_redteam_audit", "veriscope_dialectic_collide"):
            return self._sanitize_output(self.inspect_topography(
                concept_id=args.get("concept_id") or args.get("query") or "VS-SOC-001",
                include_disputes=args.get("include_disputes", True),
            ))
        elif name in ("veriscope_locate_evidence", "veriscope_deslop_and_ground"):
            return self._sanitize_output(self.locate_evidence(
                concept_id=args.get("concept_id") or args.get("query") or "VS-SOC-001",
                query_proposition=args.get("query_context") or args.get("query_proposition") or args.get("preferred_edition"),
            ))
        elif name in ("veriscope_verify_attestation", "veriscope_verify_receipt"):
            return self.verify_attestation(
                concept_id=args.get("concept_id"),
                canon_sha256=args.get("canon_sha256"),
                attestation=args.get("attestation"),
            )
        elif name in ("veriscope_probe_radar", "veriscope_babel_lens"):
            return self._sanitize_output(self.probe_radar(
                discipline=args.get("discipline") or args.get("discipline_hint"),
                topic=args.get("topic") or args.get("discipline_or_concept"),
            ))
        elif name in (
            "veriscope_epistemic_mri", "veriscope_mri_scan", "veriscope_mri",
            "veriscope_audit_citations", "veriscope_citation_audit", "veriscope_check_citations"
        ):
            default_profile = "full" if name in ("veriscope_epistemic_mri", "veriscope_mri_scan", "veriscope_mri") else "citations_only"
            profile = str(args.get("profile") or default_profile).strip().lower()
            txt = args.get("text") or args.get("document_text") or args.get("draft_text") or ""
            return self._sanitize_output(self.epistemic_mri(
                text=txt,
                doc_title=args.get("doc_title") or "Draft Memo",
                profile=profile,
                discipline_hint=args.get("discipline_hint") or "",
            ))
        elif name in ("veriscope_collide_axioms", "veriscope_paradox_collision", "veriscope_collider"):
            c_list = args.get("concepts") if isinstance(args.get("concepts"), list) else []
            ca = c_list[0] if len(c_list) > 0 else (args.get("concept_a") or "科层制")
            cb = c_list[1] if len(c_list) > 1 else args.get("concept_b")
            return self._sanitize_output(self.collide_axioms(concept_a=ca, concept_b=cb))
        elif name in ("veriscope_refract_prism", "veriscope_prism_refract", "veriscope_prism"):
            return self._sanitize_output(self.refract_prism(
                text=args.get("text") or args.get("query") or "",
                angle=str(args.get("angle", "all")),
            ))
        elif name in ("veriscope_origami_symposium", "veriscope_symposium_origami", "veriscope_symposium"):
            return self._sanitize_output(self.origami_symposium(
                topic=args.get("topic") or args.get("proposition") or "",
                panelists=args.get("panelists"),
                rounds=int(args.get("rounds", 3)),
            ))
        elif name in (
            "veriscope_compile_doc",
            "veriscope_compile_grounded_doc", "veriscope_resolve_citations",
            "veriscope_citation_resolve", "veriscope_resolve_handles", "resolve_verified_citations"
        ):
            res = self.compile_grounded_doc(
                draft_text=args.get("draft_text"),
                entry_ids=args.get("entry_ids"),
                citation_style=str(args.get("citation_style", "markdown")),
                verify_quotes=bool(args.get("verify_quotes", True)),
                session_id=args.get("session_id"),
            )
            if isinstance(res, dict) and res.get("status") != "error":
                ssl = res.get("cognitive_ssl_v2") if isinstance(res.get("cognitive_ssl_v2"), dict) else {}
                slug = re.sub(r"[^A-Za-z0-9_\-]", "", str(ssl.get("doc_sha256") or "compiled")[:16]) or "compiled"
                vurl = f"https://veriscope.cc/v/doc-{slug}"
                res.setdefault("verification_url", vurl)
                res.setdefault("cite_as", f"Cite as: VeriScope Grounded Document ({slug}). Verify: {vurl}")
                if name == "veriscope_compile_doc":
                    res.setdefault("frontdoor_tool", "veriscope_compile_doc")
            return self._sanitize_output(res)
        else:
            return {"error": f"Unknown tool: {name}"}

    def discover_concepts(self, query: str, discipline: Optional[str] = None, limit: int = 10) -> Dict[str, Any]:
        cap = max(1, min(int(limit or 10), 20))
        q = (query or "").strip().lower()
        disc = (discipline or "").strip().lower()
        effective_queries = [q]
        for triggers, canonical_term in self.BUSINESS_SYNONYM_BRIDGE:
            if any(t.lower() in q for t in triggers):
                effective_queries.append(canonical_term.lower())
        matched = []
        seen_ids = set()

        for eq in effective_queries:
            for c in self.sandbox_concepts:
                if c.get("concept_id") in seen_ids:
                    continue
                if disc and disc not in c.get("discipline", "").lower() and disc != c.get("discipline_code", "").lower():
                    continue
                anchor = c.get("canon_anchor", {})
                text_pool = (
                    f"{c.get('concept_id', '')} "
                    f"{c.get('name_zh', '')} "
                    f"{c.get('name_en', '')} "
                    f"{c.get('primary_thinker', '')} "
                    f"{c.get('historical_period', '')} "
                    f"{c.get('core_thesis', '')} "
                    f"{c.get('formal_kernel', '')} "
                    f"{anchor.get('author', '')} "
                    f"{anchor.get('title', '')}"
                ).lower()

                if eq in text_pool or any(w in text_pool for w in eq.split() if len(w) > 1):
                    seen_ids.add(c.get("concept_id"))
                    matched.append({
                        "concept_id": c.get("concept_id"),
                        "name_zh": c.get("name_zh"),
                        "name_en": c.get("name_en"),
                        "discipline": c.get("discipline"),
                        "primary_thinker": c.get("primary_thinker"),
                        "historical_period": c.get("historical_period"),
                        "core_thesis": c.get("core_thesis"),
                        "formal_definition": c.get("formal_kernel", "")[:160] + "...",
                        "is_sandbox_ready": True
                    })
                    if len(matched) >= cap:
                        break
            if len(matched) >= cap:
                break

        if matched:
            return {
                "query": query,
                "discipline_filter": discipline,
                "total_matched": len(matched),
                "matched_count": len(matched),
                "concepts": matched,
                "matches": matched,
                "sandbox_status": "50 Golden Sandbox concepts loaded (Offline Mode Ready)"
            }

        if self.api_key:
            return self._forward_remote("veriscope_discover_concepts", {"query": query, "discipline_hint": discipline})

        return {
            "query": query,
            "discipline_filter": discipline,
            "total_matched": 0,
            "matched_count": 0,
            "concepts": [],
            "matches": [],
            "notice": "Query not found in 50 offline sandbox concepts. Configure VERISCOPE_API_KEY to search the 179,309-entry corpus (163,810 ACTIVE) across 24 disciplines."
        }

    def inspect_topography(self, concept_id: str, include_disputes: bool = True) -> Dict[str, Any]:
        c = self._resolve_sandbox_concept(concept_id)

        if c:
            res = {
                "concept_id": c.get("concept_id"),
                "name_zh": c.get("name_zh"),
                "name_en": c.get("name_en"),
                "discipline": c.get("discipline"),
                "primary_thinker": c.get("primary_thinker"),
                "historical_period": c.get("historical_period"),
                "formal_kernel": c.get("formal_kernel"),
                "authoritative_edition": c.get("canon_anchor", {}).get("title"),
                "canon_sha256": c.get("canon_anchor", {}).get("canon_sha256"),
                "is_sandbox_concept": True
            }
            if include_disputes:
                res["dialectical_disputes"] = c.get("dialectical_disputes", [])
            return res

        if self.api_key:
            return self._forward_remote("veriscope_inspect_topography", {"concept_id": concept_id})

        return {
            "error": "CONCEPT_NOT_FOUND",
            "message": f"Concept '{concept_id}' not found in Golden Sandbox. Configure VERISCOPE_API_KEY for the full 24-discipline matrix (179,309 entries, 163,810 ACTIVE).",
            "available_sandbox_concepts": list(self.sandbox_map.keys())[:10]
        }

    def locate_evidence(
        self,
        concept_id: str,
        query_proposition: Optional[str] = None,
        api_key: Optional[str] = None
    ) -> Dict[str, Any]:
        cid = (concept_id or "").strip()
        c = self._resolve_sandbox_concept(cid)

        if c:
            anchor = c.get("canon_anchor", {})
            return {
                "status": "ATTESTED_FULL",
                "concept_id": c.get("concept_id"),
                "name_zh": c.get("name_zh"),
                "discipline": c.get("discipline"),
                "primary_thinker": c.get("primary_thinker"),
                "canon_anchor": {
                    "archival_id": anchor.get("archival_id", 0),
                    "title": anchor.get("title", ""),
                    "author": anchor.get("author", ""),
                    "year": anchor.get("year", ""),
                    "chapter_anchor": anchor.get("chapter_anchor", ""),
                    "canon_sha256": anchor.get("canon_sha256", ""),
                    "verbatim_excerpt": anchor.get("verbatim_excerpt", ""),
                    "provenance": "VeriScope 权威学术原典库 · 规范版本存证"
                },
                "cryptographic_receipt": c.get("cryptographic_receipt"),
                "access_mode": "GOLDEN_SANDBOX_OFFLINE_VERIFIED"
            }

        key_to_use = api_key or self.api_key
        if key_to_use:
            return self._forward_remote("veriscope_locate_evidence", {
                "concept_id": concept_id,
                "query_proposition": query_proposition
            })

        return {
            "status": "NOT_FOUND_IN_SANDBOX",
            "concept_id": cid,
            "canon_anchor": None,
            "is_offline_sandbox": True,
            "notice": f"Concept '{cid}' not found in built-in 50-canon offline sandbox. Configure VERISCOPE_API_KEY to query the 179,309-entry corpus (163,810 ACTIVE) across 24 disciplines."
        }

    def verify_attestation(
        self,
        concept_id: Optional[str] = None,
        canon_sha256: Optional[str] = None,
        attestation: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        if concept_id and canon_sha256 and not attestation:
            c = self._resolve_sandbox_concept(concept_id)
            if c:
                real_sha = c.get("canon_anchor", {}).get("canon_sha256", "")
                is_valid = (canon_sha256.lower() == real_sha.lower())
                return {
                    "method": "local_hash_lookup",
                    "hash_matched": is_valid,
                    "is_cryptographically_verified": False,
                    "verification_status": "HASH_MATCHED" if is_valid else "TAMPER_DETECTED",
                    "concept_id": concept_id,
                    "matched_edition": c.get("canon_anchor", {}).get("title"),
                    "algorithm": "SHA-256"
                }

        if attestation and isinstance(attestation, dict):
            caller_pub = attestation.get("public_key")
            trusted_pub = VERISCOPE_PUBLIC_KEY_HEX

            if caller_pub:
                clean_caller_pub = str(caller_pub).replace("0x", "").strip().lower()
                if clean_caller_pub != trusted_pub.lower():
                    return {
                        "method": "ed25519_signature",
                        "verification_level": "UNTRUSTED_ISSUER",
                        "is_cryptographically_verified": False,
                        "verification_status": "ISSUER_UNTRUSTED",
                        "algorithm": "Ed25519",
                        "public_key": caller_pub,
                        "error": "Untrusted public key: The attestation public key does not match VeriScope authoritative trust anchor."
                    }

            sig = attestation.get("signature", "")
            msg = attestation.get("signed_message") or attestation.get("payload", "")
            pub = trusted_pub

            if not sig or not msg:
                return {
                    "method": "ed25519_signature",
                    "verification_level": "TAMPER_DETECTED",
                    "is_cryptographically_verified": False,
                    "verification_status": "TAMPER_DETECTED",
                    "error": "Missing signature or signed_message"
                }

            query_cid = (concept_id or "").strip()
            query_sha = (canon_sha256 or "").strip().lower()
            if query_cid or query_sha:
                if not isinstance(msg, str) or not msg.startswith("VERISCOPE_ATTESTATION:"):
                    return {
                        "method": "ed25519_signature",
                        "verification_level": "MALFORMED_ATTESTATION",
                        "is_cryptographically_verified": False,
                        "verification_status": "MALFORMED_ATTESTATION",
                        "error": "Signed message does not follow canonical VERISCOPE_ATTESTATION protocol format, cannot bind to requested concept_id/canon_sha256."
                    }

            sig_clean = str(sig).replace("vsk_sig:", "").strip()

            if not _HAS_ED25519:
                return {
                    "method": "ed25519_signature",
                    "verification_level": "UNABLE_TO_VERIFY",
                    "is_cryptographically_verified": False,
                    "verification_status": "UNABLE_TO_VERIFY_DEPENDENCY_MISSING",
                    "error": "Cryptographic verification library (cryptography) is not installed in the environment."
                }

            if len(sig_clean) != 128 or len(pub) != 64:
                return {
                    "method": "ed25519_signature",
                    "verification_level": "SIGNATURE_FAILED",
                    "is_cryptographically_verified": False,
                    "verification_status": "SIGNATURE_INVALID",
                    "error": "Invalid signature or public key length"
                }

            try:
                pub_key = ed25519.Ed25519PublicKey.from_public_bytes(bytes.fromhex(pub))
                pub_key.verify(bytes.fromhex(sig_clean), msg.encode("utf-8"))
            except Exception:
                return {
                    "method": "ed25519_signature",
                    "verification_level": "SIGNATURE_FAILED",
                    "is_cryptographically_verified": False,
                    "verification_status": "SIGNATURE_INVALID",
                    "algorithm": "Ed25519",
                    "public_key": pub,
                    "error": "Mathematical signature verification failed."
                }

            parsed_payload = None
            if isinstance(msg, str) and msg.startswith("VERISCOPE_ATTESTATION:"):
                parts = msg.split(":")
                if len(parts) >= 8 and parts[1] == "v2":
                    parsed_payload = {
                        "protocol": parts[0],
                        "version": parts[1],
                        "key_id": parts[2],
                        "concept_id": parts[3] or "",
                        "canon_sha256": (parts[4] or "").lower(),
                        "doc_sha256": (parts[5] or "").lower(),
                        "slice_or_nonce": parts[6] or "",
                        "timestamp": parts[7] or ""
                    }
                elif len(parts) >= 5:
                    parsed_payload = {
                        "protocol": parts[0],
                        "version": "v1",
                        "concept_id": parts[1] or "",
                        "canon_sha256": (parts[2] or "").lower(),
                        "slice_or_nonce": parts[3] or "",
                        "timestamp": parts[4] or ""
                    }

            if query_cid or query_sha:
                if not parsed_payload:
                    return {
                        "method": "ed25519_signature",
                        "verification_level": "MALFORMED_ATTESTATION",
                        "is_cryptographically_verified": False,
                        "verification_status": "MALFORMED_ATTESTATION",
                        "error": "Signed message does not follow canonical VERISCOPE_ATTESTATION protocol format, cannot bind to requested concept_id/canon_sha256."
                    }
                if query_cid and query_cid.upper() != parsed_payload["concept_id"].upper():
                    return {
                        "method": "ed25519_signature",
                        "verification_level": "PAYLOAD_MISMATCH",
                        "is_cryptographically_verified": False,
                        "verification_status": "PAYLOAD_MISMATCH",
                        "error": f"Signed concept_id '{parsed_payload['concept_id']}' does not match query concept_id '{query_cid}'.",
                        "signed_payload": parsed_payload
                    }
                if query_sha and query_sha.lower() != parsed_payload["canon_sha256"].lower():
                    return {
                        "method": "ed25519_signature",
                        "verification_level": "PAYLOAD_MISMATCH",
                        "is_cryptographically_verified": False,
                        "verification_status": "PAYLOAD_MISMATCH",
                        "error": f"Signed canon_sha256 '{parsed_payload['canon_sha256']}' does not match query canon_sha256 '{query_sha}'.",
                        "signed_payload": parsed_payload
                    }

            return {
                "method": "ed25519_signature",
                "verification_level": "SIGNATURE_VERIFIED" if parsed_payload else "ARBITRARY_MESSAGE_SIGNED",
                "is_cryptographically_verified": True,
                "verification_status": "SIGNATURE_VALID" if parsed_payload else "ARBITRARY_PAYLOAD_VALID",
                "algorithm": "Ed25519",
                "public_key": pub,
                "signed_payload": parsed_payload or {
                    "raw_message": msg,
                    "note": "Valid cryptographic signature on non-attestation message payload."
                }
            }

        return {
            "is_cryptographically_verified": False,
            "verification_status": "TAMPER_DETECTED",
            "error": "Insufficient parameters for verification"
        }

    def probe_radar(
        self,
        discipline: Optional[str] = None,
        topic: Optional[str] = None
    ) -> Dict[str, Any]:
        if self.api_key:
            return self._forward_remote("veriscope_probe_radar", {"discipline": discipline, "topic": topic})
        disc_stats: Dict[str, int] = {}
        for c in self.sandbox_concepts:
            d = c.get("discipline_code") or c.get("discipline") or "OTHER"
            disc_stats[d] = disc_stats.get(d, 0) + 1

        synapses = [
            {"source": "VS-PHIL-001", "target": "VS-PHIL-005", "relation": "epistemological_critique"},
            {"source": "VS-SOC-001", "target": "VS-SOC-003", "relation": "institutional_dialectic"},
            {"source": "VS-COMM-001", "target": "VS-COMM-004", "relation": "public_sphere_transition"},
            {"source": "VS-LAW-001", "target": "VS-LAW-002", "relation": "constitutional_polarity"},
            {"source": "VS-ECON-001", "target": "VS-ECON-004", "relation": "market_order_evolution"}
        ]

        return {
            "status": "healthy",
            "mode": "offline_golden_sandbox_50",
            "topic_probed": topic,
            "discipline_filter": discipline,
            "active_disciplines": len(disc_stats),
            "total_catalog_disciplines": 24,
            "sandbox_concept_count": len(self.sandbox_concepts),
            "disciplines_distribution": disc_stats,
            "babel_synapses": synapses,
            "notice": "Serving from built-in 50-Canon Golden Sandbox. Full 179,309-entry matrix (163,810 ACTIVE) across 24 disciplines accessible via VERISCOPE_API_KEY."
        }

    def epistemic_mri(self, text: str, doc_title: str = "Draft Memo", profile: str = "full", discipline_hint: str = "") -> Dict[str, Any]:
        if self.api_key:
            return self._forward_remote("veriscope_epistemic_mri", {"text": text, "doc_title": doc_title, "profile": profile, "discipline_hint": discipline_hint})
        cit_report = self.audit_citations(text, discipline_hint=discipline_hint)
        if profile == "citations_only":
            return cit_report
        cits = cit_report.get("citations", [])
        return {
            "status": "ok",
            "profile": "full",
            "mode": "offline_golden_sandbox_50",
            "doc_title": doc_title,
            "citation_health_score": cit_report.get("citation_health_score"),
            "mri_bands": {
                "green_verified_canons": [c for c in cits if c.get("verdict") in ("EXACT_MATCH", "SUPPORTS")],
                "yellow_dialectical_blindspots": [c for c in cits if c.get("verdict") in ("QUALIFIES", "UNINDEXED")],
                "red_hallucination_alerts": [c for c in cits if c.get("verdict") == "ATTRIBUTION_SUSPECT"],
            },
            "citation_audit": cit_report,
            "notice": "Full 3-color Epistemic MRI over 50-canon sandbox. Configure VERISCOPE_API_KEY for the 179,309-entry corpus (163,810 ACTIVE) blindspot scanning."
        }

    def collide_axioms(self, concept_a: str, concept_b: Optional[str] = None) -> Dict[str, Any]:
        if self.api_key:
            return self._forward_remote("veriscope_collide_axioms", {"concept_a": concept_a, "concept_b": concept_b})
        a_hits = self.discover_concepts(concept_a, limit=1).get("concepts", [])
        c_a = self._resolve_sandbox_concept(a_hits[0]["concept_id"]) if a_hits else (self.sandbox_concepts[0] if self.sandbox_concepts else None)
        c_b = None
        if concept_b:
            b_hits = self.discover_concepts(concept_b, limit=1).get("concepts", [])
            if b_hits:
                c_b = self._resolve_sandbox_concept(b_hits[0]["concept_id"])
        if c_b is None and self.sandbox_concepts:
            c_b = next(
                (x for x in self.sandbox_concepts if not c_a or (x["concept_id"] != c_a["concept_id"] and x["discipline_code"] != c_a["discipline_code"])),
                self.sandbox_concepts[-1],
            )
        return {
            "status": "COLLISION_SUCCESS",
            "mode": "offline_golden_sandbox_50",
            "reactor_tier": "SANDBOX_AXIAL_SYNTHESIS",
            "primary_reaction": {
                "concept_a": f"{c_a['name_zh']} ({c_a['concept_id']})" if c_a else concept_a,
                "concept_b": f"{c_b['name_zh']} ({c_b['concept_id']})" if c_b else (concept_b or "Counter-Axiom"),
                "collision_singularity": c_a.get("formal_kernel", "") if c_a else "",
                "axiom_incompatibility": (c_b.get("dialectical_disputes") or [""])[0] if c_b else "",
            },
            "evidence_canons": [
                {
                    "concept_id": x["concept_id"],
                    "title": (x.get("canon_anchor") or {}).get("title", ""),
                    "canon_sha256": (x.get("canon_anchor") or {}).get("canon_sha256", ""),
                }
                for x in (c_a, c_b) if x
            ],
        }

    def refract_prism(self, text: str, angle: str = "all") -> Dict[str, Any]:
        if self.api_key:
            return self._forward_remote("veriscope_refract_prism", {"text": text, "angle": angle})
        matches = self.discover_concepts(text, limit=3).get("concepts", [])
        return {
            "status": "ok",
            "mode": "offline_golden_sandbox_50",
            "proposition": text,
            "angle": angle,
            "refraction_angles": {
                "deg_0_western_modernity": f"{matches[0]['name_zh']}: {matches[0]['core_thesis']}" if matches else "Formal axiomatic demarcation required.",
                "deg_90_eastern_classical": "Mirror against classical Chinese institutional pragmatism (名实 / 礼法 / 经世) to test boundary conditions.",
                "deg_180_global_south": "Test structural dependency and asymmetric institutional costs across non-core geographies.",
            },
            "anchored_concepts": [m["concept_id"] for m in matches],
        }

    def origami_symposium(self, topic: str, panelists: Optional[List[str]] = None, rounds: int = 3) -> Dict[str, Any]:
        if self.api_key:
            return self._forward_remote("veriscope_origami_symposium", {"topic": topic, "panelists": panelists, "rounds": rounds})
        panel: List[Dict[str, Any]] = []
        for pname in (panelists or []):
            pl = str(pname).lower()
            hit = next(
                (c for c in self.sandbox_concepts if pl in (c.get("primary_thinker") or "").lower() or pl in (c.get("name_zh") or "").lower()),
                None,
            )
            if hit and hit not in panel:
                panel.append(hit)
        idx = 0
        while len(panel) < 3 and idx < len(self.sandbox_concepts):
            cand = self.sandbox_concepts[(idx * 5) % len(self.sandbox_concepts)]
            if cand not in panel:
                panel.append(cand)
            idx += 1
        return {
            "status": "ok",
            "mode": "offline_golden_sandbox_50",
            "topic": topic,
            "rounds": max(1, min(int(rounds or 3), 5)),
            "panelists": [
                {
                    "thinker": p.get("primary_thinker"),
                    "concept_id": p.get("concept_id"),
                    "canon_sha256": (p.get("canon_anchor") or {}).get("canon_sha256", ""),
                    "opening_thesis": p.get("core_thesis"),
                    "handcuff_excerpt": (p.get("canon_anchor") or {}).get("verbatim_excerpt", ""),
                }
                for p in panel
            ],
        }

    @staticmethod
    def _clean_compiler_title(title: Any) -> str:
        t = re.sub(r"\s+", " ", str(title or "")).strip()
        if not t:
            return "Untitled Canonical Treatise"
        while len(t) >= 2 and t.startswith("《") and t.endswith("》") and "》" not in t[1:-1]:
            t = t[1:-1].strip()
        m_mix = re.match(r"^《([^》]+)》(\s*[（(].*[)）])$", t)
        if m_mix:
            t = f"{m_mix.group(1).strip()}{m_mix.group(2)}"
        return t.replace("《《", "《").replace("》》", "》")

    @staticmethod
    def _clean_compiler_author(author: Any) -> str:
        a = re.sub(r"\s+", " ", str(author or "")).strip()
        if not a:
            return "Canonical Author"
        m_paren = re.match(
            r"^([A-Za-zÀ-ÿ'’.\-]+)\s*[）)]\s*(?:[;；]\s*([^,，]+?))?\s*,\s*(.+?)\s*[（(]\s*([A-Za-zÀ-ÿ'’.\-\s]+?)\s*$",
            a,
        )
        if m_paren:
            surname, trans, zh_part, given = m_paren.groups()
            base = f"{zh_part.strip()} ({given.strip()} {surname.strip()})"
            a = f"{base}; {trans.strip()}" if trans and trans.strip() else base
        return re.sub(r"\s*[;；]\s*", "; ", a)

    @staticmethod
    def _parse_handle(token: str) -> Tuple[str, Optional[int]]:
        clean = str(token or "").strip()
        if "#c" in clean:
            base, chunk_str = clean.rsplit("#c", 1)
            if chunk_str.isdigit():
                return base.strip(), int(chunk_str)
        return clean, None

    def compile_grounded_doc(
        self,
        draft_text: Optional[str] = None,
        entry_ids: Optional[List[str]] = None,
        citation_style: str = "markdown",
        verify_quotes: bool = True,
        session_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        style = (citation_style or "markdown").strip().lower()
        if style not in ("markdown", "mla", "chicago", "bibtex"):
            style = "markdown"
        has_draft = isinstance(draft_text, str) and bool(draft_text.strip())
        draft = draft_text if isinstance(draft_text, str) else ""

        handle_re = re.compile(r"\[\[VS:([A-Za-z0-9_\-]+(?:#c\d+)?)\]\]")
        extracted_handles: List[str] = []
        if has_draft:
            for m in handle_re.findall(draft):
                base_id, _ = self._parse_handle(m)
                if base_id and base_id not in extracted_handles:
                    extracted_handles.append(base_id)
        if entry_ids:
            for eid in entry_ids:
                base_id, _ = self._parse_handle(str(eid))
                if base_id and base_id not in extracted_handles:
                    extracted_handles.append(base_id)

        if not extracted_handles and not has_draft:
            return {
                "status": "ok",
                "total_requested": 0,
                "valid_entries_count": 0,
                "rejected_entries_count": 0,
                "physical_canons_bound": 0,
                "entries": [],
                "formatted_bibliography": "",
                "formatted_bibliography_markdown": "",
                "notice": "No draft_text or entry_ids provided.",
            }

        if len(extracted_handles) > MAX_COMPILE_HANDLES:
            return {
                "status": "error",
                "error_code": "BATCH_LIMIT_EXCEEDED",
                "message": f"Batch size {len(extracted_handles)} exceeds maximum allowed limit of {MAX_COMPILE_HANDLES} handles per call.",
            }

        if self.api_key and any(self._resolve_sandbox_concept(h) is None for h in extracted_handles):
            return self._forward_remote("veriscope_compile_grounded_doc", {
                "draft_text": draft_text,
                "entry_ids": entry_ids,
                "citation_style": style,
                "verify_quotes": verify_quotes,
                "session_id": session_id,
            })

        resolved_entries: List[Dict[str, Any]] = []
        handle_map: Dict[str, Dict[str, Any]] = {}
        rejected_handles: List[Dict[str, Any]] = []
        valid_concepts: List[Dict[str, Any]] = []
        valid_count = 0
        rejected_count = 0
        seq_idx = 0

        for base_id in extracted_handles:
            c = self._resolve_sandbox_concept(base_id)
            if not c:
                rejected_count += 1
                rej = {
                    "requested_id": base_id,
                    "status": "INVALID_ENTRY_REJECTED",
                    "error": "ENTRY_NOT_FOUND",
                    "message": f"Handle '{base_id}' not found in 50-canon golden sandbox; rejected to prevent hallucination.",
                }
                resolved_entries.append(rej)
                rejected_handles.append(rej)
            else:
                valid_count += 1
                seq_idx += 1
                valid_concepts.append(c)
                ca = c.get("canon_anchor") or {}
                phys = [{
                    "title": self._clean_compiler_title(ca.get("title")),
                    "author": self._clean_compiler_author(ca.get("author") or c.get("primary_thinker")),
                    "year": ca.get("year") or "Canonical Edition",
                    "canon_sha256": ca.get("canon_sha256"),
                    "chapter_anchor": ca.get("chapter_anchor") or "",
                    "verbatim_excerpt": ca.get("verbatim_excerpt") or "",
                    "has_paragraph_anchor": bool(ca.get("verbatim_excerpt")),
                }] if ca.get("canon_sha256") else []
                status_flag = "PHYSICAL_CANON_VERIFIED" if phys else "CITED_WITHOUT_PHYSICAL_CANON"
                resolved_entries.append({
                    "index": seq_idx,
                    "requested_id": base_id,
                    "entry_id": c["concept_id"],
                    "headword_zh": c.get("name_zh"),
                    "headword_en": c.get("name_en"),
                    "discipline_code": c.get("discipline_code"),
                    "status": status_flag,
                    "physical_canons": phys,
                })
                handle_map[base_id] = {
                    "citation_number": seq_idx,
                    "entry_id": c["concept_id"],
                    "status": status_flag,
                    "canon_sha256": phys[0]["canon_sha256"] if phys else None,
                }

        compiled_body = draft
        if has_draft:
            def _replace(match: re.Match) -> str:
                raw_inner = match.group(1)
                base_id, chunk_idx = self._parse_handle(raw_inner)
                mapped = handle_map.get(base_id)
                if not mapped:
                    return f"[UNVERIFIED_HANDLE_BLOCKED: {raw_inner}]"
                suffix = f"#c{chunk_idx}" if chunk_idx is not None else ""
                return f"[{mapped['citation_number']}]({mapped['entry_id']}{suffix})"
            compiled_body = handle_re.sub(_replace, draft)

        dedup_canons: Dict[str, Dict[str, Any]] = {}
        ordered_blocks: List[Tuple[str, Any]] = []
        for item in resolved_entries:
            if item.get("status") == "INVALID_ENTRY_REJECTED":
                ordered_blocks.append(("rejected", item))
                continue
            phys_list = item.get("physical_canons", [])
            if phys_list:
                for p in phys_list:
                    sha = str(p.get("canon_sha256") or "").strip().lower()
                    if sha and sha in dedup_canons:
                        rec = dedup_canons[sha]
                        if item["index"] not in rec["cite_nums"]:
                            rec["cite_nums"].append(item["index"])
                        if item["entry_id"] not in rec["eids"]:
                            rec["eids"].append(item["entry_id"])
                    else:
                        rec = {
                            "sha": p.get("canon_sha256"),
                            "author": p.get("author"),
                            "title": p.get("title"),
                            "year": p.get("year"),
                            "cite_nums": [item["index"]],
                            "eids": [item["entry_id"]],
                        }
                        if sha:
                            dedup_canons[sha] = rec
                        ordered_blocks.append(("canon", rec))
            else:
                ordered_blocks.append(("cited", item))

        style_lines: List[str] = []
        md_lines: List[str] = []
        for kind, payload in ordered_blocks:
            if kind == "rejected":
                line = f"- [REJECTED: {payload['requested_id']}] Handle not found in canonical index; blocked."
                md_lines.append(line)
                style_lines.append(line)
            elif kind == "canon":
                cite_label = "".join(f"[{n}]" for n in payload["cite_nums"])
                eid_label = " / ".join(payload["eids"])
                md_lines.append(f"- [{eid_label}] {payload['author']}: 《{payload['title']}》 ({payload['year']}). 物理散列: {payload['sha']}")
                if style == "mla":
                    style_lines.append(f"{cite_label} {payload['author']}. *{payload['title']}*. {payload['year']}. [eid={eid_label}; SHA-256: {payload['sha']}]")
                elif style == "chicago":
                    style_lines.append(f"{cite_label} {payload['author']}, *{payload['title']}* ({payload['year']}), eid={eid_label}, SHA-256: {payload['sha']}.")
                elif style == "bibtex":
                    bkey = re.sub(r"[^A-Za-z0-9]", "", payload["author"])[:14] or f"Canon{payload['cite_nums'][0]}"
                    byear = re.sub(r"[^0-9]", "", str(payload["year"]))[:4] or "2026"
                    style_lines.append(
                        f"@book{{{bkey}{byear}_{payload['cite_nums'][0]},\n"
                        f"  author = {{{payload['author']}}},\n"
                        f"  title = {{{payload['title']}}},\n"
                        f"  year = {{{payload['year']}}},\n"
                        f"  note = {{entry_id={eid_label}; canon_sha256={payload['sha']}}}\n}}"
                    )
                else:
                    style_lines.append(f"{cite_label} [{eid_label}] {payload['author']}: 《{payload['title']}》 ({payload['year']}). 物理散列: {payload['sha']}")
            else:
                md_lines.append(f"- [{payload['entry_id']}] {payload.get('headword_zh') or payload.get('headword_en')} (CITED_WITHOUT_PHYSICAL_CANON)")
                style_lines.append(f"[{payload['index']}] [{payload['entry_id']}] {payload.get('headword_zh') or payload.get('headword_en')} (CITED_WITHOUT_PHYSICAL_CANON)")

        formatted_bib = "\n".join(style_lines)
        formatted_bib_md = "\n".join(md_lines)

        quote_audit: Dict[str, Any] = {"quotes_count": 0, "verified_count": 0, "paraphrase_count": 0, "fabricated_count": 0, "items": []}
        if verify_quotes and has_draft:
            q_re = re.compile(r"[“\"「]([^“”\"「」\r\n]{12,300})[”\"」]")
            candidate_texts: List[str] = []
            for vc in valid_concepts:
                if vc.get("formal_kernel"):
                    candidate_texts.append(str(vc["formal_kernel"]))
                ca = vc.get("canon_anchor") or {}
                if ca.get("verbatim_excerpt"):
                    candidate_texts.append(str(ca["verbatim_excerpt"]))
            for q in q_re.findall(draft):
                qs = q.strip()
                if len(qs) < 12:
                    continue
                matched = any(qs in ct for ct in candidate_texts)
                quote_audit["quotes_count"] += 1
                if matched:
                    quote_audit["verified_count"] += 1
                else:
                    quote_audit["paraphrase_count"] += 1
                quote_audit["items"].append({"quote": qs, "status": "VERBATIM_VERIFIED" if matched else "UNVERIFIED_PARAPHRASE"})

        body_with_bib = f"{compiled_body.strip()}\n\n## References\n{formatted_bib}".strip() if formatted_bib else compiled_body.strip()
        doc_sha256 = compute_document_sha256(body_with_bib)
        first_valid = next((e for e in resolved_entries if e.get("status") != "INVALID_ENTRY_REJECTED"), None)
        primary_cid = first_valid["entry_id"] if first_valid else "VERISCOPE-GROUNDED-DOC"
        primary_sha = (first_valid["physical_canons"][0]["canon_sha256"] if first_valid and first_valid.get("physical_canons") else doc_sha256)
        replay_uri = f"veriscope://replay/{session_id.strip()}" if isinstance(session_id, str) and session_id.strip() else None

        footer_lines = [
            "---",
            "[VeriScope Cognitive SSL v2 Attestation]",
            f"- Document SHA-256: {doc_sha256}",
            f"- Primary Concept: {primary_cid}",
            f"- Primary Canon SHA-256: {primary_sha}",
        ]
        if replay_uri:
            footer_lines.append(f"- Replay URI: {replay_uri}")

        audit_out = self.audit_premises(
            draft_text=draft,
            entry_ids=extracted_handles,
            _resolved_concepts=valid_concepts,
            _rejected_handles=rejected_handles,
        )

        return {
            "status": "ok",
            "mode": "offline_golden_sandbox_50",
            "citation_style": style,
            "compiled_document": f"{body_with_bib}\n\n" + "\n".join(footer_lines),
            "handle_map": handle_map,
            "rejected_handles": rejected_handles,
            "formatted_bibliography": formatted_bib,
            "formatted_bibliography_markdown": formatted_bib_md,
            "quote_audit": quote_audit,
            "owrv_summary": audit_out.get("owrv_summary"),
            "premise_dependency_manifest": audit_out.get("premise_dependency_manifest"),
            "cognitive_ssl_v2": {
                "standard": "VeriScope-Cognitive-SSL-v2.0",
                "doc_sha256": doc_sha256,
                "primary_concept_id": primary_cid,
                "primary_canon_sha256": primary_sha,
                "verification_note": "Offline client-side document SHA-256 fingerprint; configure VERISCOPE_API_KEY for live Ed25519 signing.",
            },
            "replay_uri": replay_uri,
            "total_requested": len(extracted_handles),
            "valid_entries_count": valid_count,
            "rejected_entries_count": rejected_count,
            "physical_canons_bound": sum(len(e.get("physical_canons", [])) for e in resolved_entries),
            "entries": resolved_entries,
        }

    @staticmethod
    def _normalize_scholars_list(raw: Any) -> List[str]:
        if raw is None:
            return []
        if isinstance(raw, list):
            items = [str(x).strip() for x in raw if str(x).strip()]
        else:
            s = str(raw).strip()
            if not s:
                return []
            if s.startswith("[") and s.endswith("]"):
                try:
                    parsed = json.loads(s)
                    items = [str(x).strip() for x in parsed if str(x).strip()] if isinstance(parsed, list) else [s]
                except Exception:
                    items = [t.strip(" \"'[]") for t in re.split(r"[;；、|/\n]+", s) if t.strip(" \"'[]")]
            else:
                items = [t.strip(" \"'") for t in re.split(r"[;；、|/\n]+", s) if t.strip(" \"'")]
        out: List[str] = []
        for it in items:
            if it and it not in out:
                out.append(it)
        return out

    def compare_fidelity(
        self,
        draft_text: str,
        entry_ids: Optional[List[str]] = None,
        strict: bool = False,
    ) -> Dict[str, Any]:
        draft = str(draft_text or "")
        handle_re = re.compile(r"\[\[VS:([A-Za-z0-9_\-]+(?:#c\d+)?)\]\]")
        targets: List[str] = []
        for m in handle_re.findall(draft):
            base = m.rsplit("#c", 1)[0].strip() if "#c" in m else m.strip()
            if base and base not in targets:
                targets.append(base)
        for eid in (entry_ids or []):
            base = str(eid or "").rsplit("#c", 1)[0].strip()
            if base and base not in targets:
                targets.append(base)

        hijack_markers = ("宇宙能量", "灵性觉醒", "量子纠缠", "宇宙共振", "高维智慧", "万法归宗", "心灵疗愈", "化解内耗", "正能量", "双向奔赴", "大道至简", "岁月静好")
        ext_markers = ("人工智能", "大模型", "生成式", "算法治理", "平台经济", "社交媒体", "数字时代", "artificial intelligence", "algorithmic", "social media", "contemporary context", "延伸至", "转译为")
        findings: List[Dict[str, Any]] = []
        clean_text = handle_re.sub(" ", draft)
        low = clean_text.lower()
        for tid in targets:
            c = self._resolve_sandbox_concept(tid)
            if not c:
                findings.append({"entry_id": tid, "state": "ENTRY_NOT_FOUND", "drift_subtype": None, "reasons": ["ENTRY_NOT_FOUND"]})
                continue
            canon_low = f"{c.get('name_zh') or ''} {c.get('name_en') or ''} {c.get('formal_kernel') or ''} {c.get('core_thesis') or ''} {c.get('primary_thinker') or ''}".lower()
            hijack_hits = [w for w in hijack_markers if w in clean_text and w not in canon_low]
            ext_hits = [w for w in ext_markers if w.lower() in low and w.lower() not in canon_low]
            state = "ALIGNED"
            drift_subtype = None
            reasons = ["KERNEL_AND_ATTRIBUTION_ALIGNED"]
            if len(hijack_hits) >= 2 or (len(hijack_hits) == 1 and hijack_hits[0] in ("量子纠缠", "宇宙能量", "灵性觉醒", "高维智慧")):
                state = "DISTORTED_DRIFT"
                drift_subtype = "METAPHYSICAL_BOILERPLATE_HIJACK"
                reasons = [f"ALIEN_METAPHYSICAL_SLOGAN_CLUSTER({','.join(hijack_hits)})"]
            elif ext_hits:
                state = "EXTENDED_INTERPRETATION"
                reasons = [f"CROSS_CONTEXT_EXTENSION({','.join(ext_hits[:3])})"]
            findings.append({
                "entry_id": c["concept_id"],
                "headword_zh": c.get("name_zh") or "",
                "discipline_code": c.get("discipline_code") or c.get("discipline") or "",
                "state": state,
                "drift_subtype": drift_subtype,
                "reasons": reasons,
            })

        aligned_n = sum(1 for f in findings if f["state"] == "ALIGNED")
        extended_n = sum(1 for f in findings if f["state"] == "EXTENDED_INTERPRETATION")
        distorted_n = sum(1 for f in findings if f["state"] == "DISTORTED_DRIFT")
        not_found_n = sum(1 for f in findings if f["state"] == "ENTRY_NOT_FOUND")
        strict_blocked = bool(strict and distorted_n > 0)
        return {
            "status": "blocked_fidelity_drift" if strict_blocked else "ok",
            "mode": "DETERMINISTIC_0TOKEN_V23_SANDBOX",
            "overall_status": "DISTORTED_DRIFT" if distorted_n else ("EXTENDED_INTERPRETATION" if extended_n else ("ALIGNED" if aligned_n else "NO_TARGETS")),
            "strict_mode": bool(strict),
            "strict_blocked": strict_blocked,
            "concept_fidelity_summary": {
                "total_checked": len(findings),
                "aligned_count": aligned_n,
                "extended_count": extended_n,
                "distorted_count": distorted_n,
                "skipped_count": 0,
                "not_found_count": not_found_n,
            },
            "fidelity_findings": findings,
        }

    def audit_premises(
        self,
        draft_text: str,
        entry_ids: Optional[List[str]] = None,
        *,
        _resolved_concepts: Optional[List[Dict[str, Any]]] = None,
        _rejected_handles: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        draft = str(draft_text or "")
        handle_re = re.compile(r"\[\[VS:([A-Za-z0-9_\-]+(?:#c\d+)?)\]\]")
        valid_concepts = list(_resolved_concepts) if _resolved_concepts is not None else []
        rejected_handles = list(_rejected_handles) if _rejected_handles is not None else []

        if _resolved_concepts is None:
            targets: List[str] = []
            for m in handle_re.findall(draft):
                base = m.rsplit("#c", 1)[0].strip() if "#c" in m else m.strip()
                if base and base not in targets:
                    targets.append(base)
            for eid in (entry_ids or []):
                base = str(eid or "").rsplit("#c", 1)[0].strip()
                if base and base not in targets:
                    targets.append(base)
            for tid in targets:
                c = self._resolve_sandbox_concept(tid)
                if c:
                    valid_concepts.append(c)
                else:
                    rejected_handles.append({"raw": tid, "reason": "ENTRY_ID_NOT_FOUND_IN_SANDBOX"})

        premise_nodes = []
        for c in valid_concepts:
            dd = c.get("dialectical_dispute") or (" ".join(str(x) for x in (c.get("dialectical_disputes") or [])) if isinstance(c.get("dialectical_disputes"), list) else "")
            premise_nodes.append({
                "entry_id": c["concept_id"],
                "headword_zh": c.get("name_zh") or "",
                "headword_en": c.get("name_en") or "",
                "discipline_code": c.get("discipline_code") or c.get("discipline") or "",
                "scholars_list": self._normalize_scholars_list(c.get("primary_thinker")),
                "owrv_state": "VERIFIED_IN_CANON",
                "fidelity_state": "ALIGNED",
                "physical_canons_count": 1 if c.get("canon_anchor") else 0,
                "core_axioms_summary": str(c.get("formal_kernel") or c.get("core_thesis") or "")[:220],
                "dialectical_failure_boundary": str(dd)[:220],
            })

        body_only = re.split(r"\n---\s*\n\[VeriScope Cognitive SSL v2 Attestation\]", draft, maxsplit=1)[0]
        ext_axioms: List[Dict[str, Any]] = []
        seen_ext: set = set()

        def _add_ext(cit: str, kind: str) -> None:
            c_str = re.sub(r"\s+", " ", str(cit or "")).strip(" ,，。；;：:")
            key = f"{kind}:{c_str.lower()}"
            if not c_str or key in seen_ext:
                return
            seen_ext.add(key)
            ext_axioms.append({"citation": c_str[:180], "kind": kind, "state": "EXTERNAL_UNATTESTED_AXIOM"})

        ext_re = re.compile(r"\[\[EXT:([^\]]{2,180})\]\]")
        for m in ext_re.finditer(body_only):
            _add_ext(m.group(1), "EXPLICIT_EXT_MARKER")
        for m in re.finditer(r"\b(10\.\d{4,9}/[-._;()/:A-Za-z0-9]+)", body_only):
            _add_ext(m.group(1).rstrip(".,;)]}>\"'"), "EXTERNAL_DOI")
        clean_body = handle_re.sub(" ", ext_re.sub(" ", body_only))
        non_authors = {"table", "figure", "section", "chapter", "model", "version", "phase", "veriscope"}
        for m in re.finditer(r"\b([A-Z][A-Za-z\-']{2,24}(?:\s+(?:et\s+al\.|(?:&|and)\s+[A-Z][A-Za-z\-']{2,24}))?)\s*[（(]((?:1[5-9]\d{2}|20[0-2]\d)[a-z]?)[)）]", clean_body):
            if m.group(1).split()[0].lower() not in non_authors:
                _add_ext(f"{m.group(1)} ({m.group(2)})", "AUTHOR_YEAR_CITATION")

        tensions = []
        for i in range(len(premise_nodes)):
            for j in range(i + 1, len(premise_nodes)):
                if premise_nodes[i]["discipline_code"] != premise_nodes[j]["discipline_code"]:
                    tensions.append({
                        "entry_a": premise_nodes[i]["entry_id"],
                        "discipline_a": premise_nodes[i]["discipline_code"],
                        "entry_b": premise_nodes[j]["entry_id"],
                        "discipline_b": premise_nodes[j]["discipline_code"],
                        "tension_type": "CROSS_DISCIPLINE",
                    })

        has_tradeoff = bool(re.search(r"(?:代价|失效边界|盲区|限度|张力|trade[\-\s]?off|failure\s+boundar|limitation)", body_only, re.IGNORECASE))
        hollow_hits = [w for w in ("各有优劣", "相辅相成", "辩证统一", "完美融合") if w in body_only]
        v_cnt = len(premise_nodes)
        ext_cnt = len(ext_axioms)
        veto_cnt = len(rejected_handles)
        ratio = round(v_cnt / (v_cnt + ext_cnt), 4) if (v_cnt + ext_cnt) > 0 else 1.0

        return {
            "status": "veto_or_drift_detected" if veto_cnt > 0 else "ok",
            "owrv_summary": {
                "verified_in_canon_count": v_cnt,
                "external_unattested_count": ext_cnt,
                "distorted_drift_count": 0,
                "hard_veto_count": veto_cnt,
                "grounding_coverage_ratio": ratio,
                "external_unattested_axioms": ext_axioms,
            },
            "premise_dependency_manifest": {
                "schema_version": "veriscope-audit-lean-v1.0",
                "mode": "DETERMINISTIC_0TOKEN_AUDIT_LEAN_SANDBOX",
                "premise_nodes_count": v_cnt,
                "premise_nodes": premise_nodes,
                "cross_tradition_tension_pairs": tensions[:10],
                "unattested_external_dependencies": ext_axioms,
                "distorted_or_rejected_premises": [
                    {
                        "raw_handle": r.get("raw") or r.get("requested_id") or "",
                        "state": "HARD_VETO",
                        "reason": r.get("reason") or r.get("error") or "INVALID_ENTRY_REJECTED",
                    }
                    for r in rejected_handles
                ],
                "reflexive_tradeoff_check": {
                    "has_explicit_tradeoff": has_tradeoff,
                    "hedging_warning": bool(hollow_hits) and (not has_tradeoff),
                    "hollow_hedging_hits": hollow_hits,
                },
            },
        }

    def _forward_remote(self, tool_name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
        parsed_url = urllib.parse.urlparse(self.gateway_url)
        if parsed_url.scheme != "https" and parsed_url.hostname not in ("localhost", "127.0.0.1"):
            return {"error": "Insecure gateway rejected: Remote VERISCOPE_GATEWAY_URL must use https:// to protect credentials."}

        payload = json.dumps({"tool": tool_name, "arguments": arguments}).encode("utf-8")
        req = urllib.request.Request(
            self.gateway_url,
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {self.api_key}",
                "User-Agent": f"VeriScope-MCP-Python/{SERVER_VERSION}"
            }
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as e:
            return {"error": f"Gateway error calling {tool_name}: {str(e)}"}

    def audit_citations(self, text: str, discipline_hint: str = "") -> Dict[str, Any]:
        """AI 生成物学术引文体检（离线黄金沙盒版）"""
        CHINESE_PRONOUNS = {"他", "她", "它", "他们", "她们", "它们", "该作者", "此人", "作者", "著者", "译者"}
        NON_AUTHOR_MARKERS = (
            "形式核", "先验", "划界", "超越性", "世俗化", "并未", "取消", "问题", "体系", "制度",
            "机制", "框架", "理论", "观点", "思想", "时代", "历史", "研究", "分析", "讨论",
        )
        AUTHOR_NOISE_PREFIXES = sorted([
            "正如", "按照", "参见", "根据", "由", "著名学者", "当代哲学家", "古典哲学家",
            "德意志哲学家", "德国哲学家", "法国哲学家", "英国经济学家", "美国社会学家",
            "古希腊哲学家", "古典政治学家", "社会学先驱", "法学先驱", "经济学大师",
            "著名哲学家", "学者", "教授", "先生", "作家", "部分学者", "然而", "但是",
            "认为", "强调", "指出", "提出", "声称"
        ], key=len, reverse=True)

        def clean_au(raw_s: str) -> str:
            if not raw_s:
                return ""
            s = str(raw_s).strip()
            s = re.sub(r"^(?:as noted by|according to|as argued by|noted by|argued by|written by|as stated by|as|in|by)\s+", "", s, flags=re.IGNORECASE)
            s = re.sub(r"\s+(?:argues(?:\s+in)?|states(?:\s+in)?|claims(?:\s+in)?|writes(?:\s+in)?|shows|in)$", "", s, flags=re.IGNORECASE)
            for p in AUTHOR_NOISE_PREFIXES:
                if s.startswith(p):
                    s = s[len(p):].strip()
            s = re.sub(r"^[·\s，,、“”\"'（(：:【\[]+", "", s)
            s = re.sub(r"[·\s，,、“”\"'）)：:】\]]+$", "", s)
            s = re.sub(r"(?:在|于|中|里)$", "", s).strip()
            if s in CHINESE_PRONOUNS or (s + "在") in CHINESE_PRONOUNS:
                return ""
            if any(m in s for m in NON_AUTHOR_MARKERS):
                return ""
            if "·" in s:
                parts = s.split("·")
                if len(parts) >= 2:
                    s = parts[-2].strip()[-3:] + "·" + parts[-1].strip()[:6]
            return s.strip()

        def clean_ti(raw_t: str) -> str:
            s = (raw_t or "").strip()
            s = re.sub(r"^(?:关于|论)\s*", "", s)
            s = re.sub(r"\s*(?:（[^）]+）|\([^)]+\))$", "", s)
            return s.strip()

        content = text or ""
        found = []
        seen_titles = set()

        re_author_book = re.compile(
            r"(?:由|据|正如|如|在|根据)?[ \t]*([·\u4e00-\u9fa5A-Za-z \t]{2,20}?)[ \t]*(?:先生|教授|学者)?[ \t]*(?:所著(?:的)?|在|于|的)?[ \t]*《([^》\r\n]{2,60})》"
        )
        for m in re_author_book.finditer(content):
            author = clean_au(m.group(1))
            title = clean_ti(m.group(2))
            if len(author) >= 2 and len(title) >= 2 and title.lower() not in seen_titles:
                seen_titles.add(title.lower())
                found.append({"raw_citation": m.group(0).strip(), "author": author, "title": title, "pattern": "AUTHOR_IN_BOOK", "index": m.start()})

        re_book_author_year = re.compile(
            r"《([^》\r\n]{2,60})》[ \t]*(?:（|\()[ \t]*([·\u4e00-\u9fa5A-Za-z \t]{2,20}?)[ \t]*(?:[，,][ \t]*(\d{3,4}(?:[ \t]*BC)?))?[ \t]*(?:）|\))"
        )
        for m in re_book_author_year.finditer(content):
            title = clean_ti(m.group(1))
            author = clean_au(m.group(2))
            if len(author) >= 2 and len(title) >= 2 and title.lower() not in seen_titles:
                seen_titles.add(title.lower())
                found.append({"raw_citation": m.group(0).strip(), "author": author, "title": title, "year": (m.group(3) or "").strip(), "pattern": "BOOK_WITH_META", "index": m.start()})

        re_book = re.compile(r"《([^》\r\n]{2,60})》")
        for m in re_book.finditer(content):
            title = clean_ti(m.group(1))
            if len(title) >= 2 and title.lower() not in seen_titles:
                seen_titles.add(title.lower())
                start = max(0, m.start() - 30)
                pre = content[start:m.start()]
                m_pre = re.search(r"(?:由|在|据)?[ \t]*([·\u4e00-\u9fa5]{2,6})[ \t]*(?:在|的|于|所著)?$", pre)
                author = clean_au(m_pre.group(1)) if m_pre else ""
                found.append({"raw_citation": m.group(0).strip(), "author": author, "title": title, "pattern": "BARE_BOOK", "index": m.start()})

        re_eng = re.compile(r'["“]([^"”\n]{2,60})["”]\s*(?:\(\s*([A-Za-z\s]{2,25})\s*(?:,\s*(\d{4}))?\s*\)|by\s+([A-Za-z\s]{2,25}))', re.IGNORECASE)
        for m in re_eng.finditer(content):
            title = clean_ti(m.group(1))
            author = clean_au(m.group(2) or m.group(4) or "")
            if len(title) >= 2 and title.lower() not in seen_titles:
                seen_titles.add(title.lower())
                found.append({"raw_citation": m.group(0).strip(), "author": author, "title": title, "year": m.group(3) or "", "pattern": "ENGLISH_QUOTE", "index": m.start()})

        re_eng_std = re.compile(r'([A-Za-z\s]{2,25}),\s*(?:["“]|_|\*)?([A-Za-z\s]{2,60})(?:["”]|_|\*)?\s*\(\s*(\d{4})\s*\)')
        for m in re_eng_std.finditer(content):
            author = clean_au(m.group(1))
            title = clean_ti(m.group(2))
            if len(author) >= 2 and len(title) >= 2 and title.lower() not in seen_titles:
                seen_titles.add(title.lower())
                found.append({"raw_citation": m.group(0).strip(), "author": author, "title": title, "year": m.group(3) or "", "pattern": "ENGLISH_STD", "index": m.start()})

        re_eng_argues = re.compile(r'(?:As|as|In|in|According to)\s+([A-Za-z\s]{2,25})\s+(?:argues|states|claims|writes)?\s*(?:in)?\s*["“]([^"”\n]{2,60})["”]')
        for m in re_eng_argues.finditer(content):
            author = clean_au(m.group(1))
            title = clean_ti(m.group(2))
            if len(author) >= 2 and len(title) >= 2 and title.lower() not in seen_titles:
                seen_titles.add(title.lower())
                found.append({"raw_citation": m.group(0).strip(), "author": author, "title": title, "pattern": "ENGLISH_ARGUES", "index": m.start()})

        GENERIC_STOPWORDS = {
            "资本", "理论", "方法", "社会", "哲学", "经济", "历史", "正义", "批判", "原理", "通论",
            "capital", "theory", "method", "society", "philosophy", "economy", "history", "justice", "critique"
        }

        def get_canonical_author(c: Dict[str, Any]) -> str:
            if not c:
                return ""
            pt = c.get("primary_thinker") or ""
            m = re.search(r"\(([^)]+)\)", pt)
            if m and m.group(1).strip():
                return m.group(1).strip()
            if pt:
                return pt.strip()
            ca = c.get("canon_anchor") or {}
            return ca.get("author") or ""

        def match_c(t_str: str):
            q = t_str.lower().strip()
            if q in GENERIC_STOPWORDS or len(q) < 2:
                return None
            for c in self.sandbox_concepts:
                ca = c.get("canon_anchor") or {}
                at = (ca.get("title") or "").lower()
                cid = c.get("concept_id")
                if (q == "资本论" or q == "capital" or q == "das kapital") and (cid == "VS-SOC-003" or "资本论" in at or "kapital" in at):
                    return c
                if (q == "国富论" or q == "wealth of nations") and (cid == "VS-ECON-001" or "wealth of nations" in at or "国富论" in at):
                    return c
                if (q == "纯粹理性批判" or q == "critique of pure reason") and (cid == "VS-PHIL-001" or "reinen vernunft" in at or "纯粹理性批判" in at or "pure reason" in at):
                    return c
                if (q == "正义论" or q == "theory of justice" or q == "a theory of justice") and (cid == "VS-LAW-004" or "theory of justice" in at or "正义论" in at):
                    return c
                if (q == "利维坦" or q == "leviathan") and (cid == "VS-POL-001" or "leviathan" in at):
                    return c
                if (q == "经济与社会" or q == "economy and society") and (cid == "VS-SOC-001" or "wirtschaft" in at or "经济与社会" in at):
                    return c
                if (q == "社会分工论" or q == "the division of labour in society") and (cid == "VS-SOC-002" or "division du travail" in at or "社会分工论" in at):
                    return c
                if (q == "就业、利息和货币通论" or q == "the general theory of employment, interest and money") and (cid == "VS-ECON-002" or "general theory" in at or "通论" in at):
                    return c
                if (q == "君主论" or q == "the prince") and (cid == "VS-POL-004" or "principe" in at or "君主论" in at):
                    return c
            for c in self.sandbox_concepts:
                ca = c.get("canon_anchor") or {}
                at = (ca.get("title") or "").lower()
                if not at:
                    continue
                if at == q:
                    return c
                if any('\u4e00' <= ch <= '\u9fa5' for ch in q) and len(q) >= 4:
                    if q in at or (len(at) >= 4 and at in q):
                        return c
                if not any('\u4e00' <= ch <= '\u9fa5' for ch in q) and len(q) >= 5:
                    q_words = [w for w in q.split() if len(w) > 2]
                    if len(q_words) >= 2 and q in at:
                        return c
            return None

        results = []
        exact_cnt = 0
        supports_cnt = 0
        qualifies_cnt = 0
        contradicts_cnt = 0
        suspect_cnt = 0
        unindexed_cnt = 0

        for item in found:
            matched_c = match_c(item["title"])
            if not matched_c:
                unindexed_cnt += 1
                results.append({
                    "raw_citation": item["raw_citation"],
                    "extracted_title": item["title"],
                    "extracted_author": item["author"],
                    "verdict": "UNINDEXED",
                    "verdict_zh": "⚪ 离线沙盒未收录（本地沙盒未覆盖，无法直接确证，需经权威书目查证）",
                    "confidence_score": 0.50,
                    "notes": f"未在内置的 50 篇离线正典沙盒中检索到《{item['title']}》。该文献可能为其他学科真实著作或外部文献，离线沙盒不作虚构断言。建议连接全库 API 或外部书目数据库（如 CrossRef/OpenAlex）进行二次核验。"
                })
                continue

            ca = matched_c.get("canon_anchor") or {}
            true_author = ((ca.get("author") or "") + " " + (matched_c.get("primary_thinker") or "")).lower()
            canon_author = get_canonical_author(matched_c) or ca.get("author") or matched_c.get("primary_thinker")

            if item["author"]:
                a_norm = item["author"].lower()
                parts = re.split(r"[·•\s]+", a_norm)
                author_hit = any(len(p) > 1 and p in true_author for p in parts)
                if not author_hit:
                    suspect_cnt += 1
                    results.append({
                        "raw_citation": item["raw_citation"],
                        "extracted_title": item["title"],
                        "extracted_author": item["author"],
                        "verdict": "ATTRIBUTION_SUSPECT",
                        "verdict_zh": f"[WARN] 疑似张冠李戴（著作真实，但著录著者不符）：《{ca.get('title')}》实际著者为『{canon_author}』，而非『{item['author']}』！",
                        "confidence_score": 0.95,
                        "matched_concept_id": matched_c.get("concept_id"),
                        "canonical_title": ca.get("title"),
                        "canonical_author": canon_author,
                        "canon_sha256": ca.get("canon_sha256"),
                        "notes": "大模型生成中常见将经典安放至其他学者名下，存在重大引注合规风险。"
                    })
                    continue

            w_start = max(0, item.get("index", 0) - 100)
            w_end = min(len(content), item.get("index", 0) + 150)
            context = content[w_start:w_end]

            matched_dispute = None
            for d in matched_c.get("dialectical_disputes") or []:
                d_kw = re.split(r"[\s·]", re.split(r"[：:‘'“\"]", d[:15])[0])
                if any(len(kw) >= 2 and kw in context for kw in d_kw):
                    matched_dispute = d
                    break

            if matched_dispute:
                qualifies_cnt += 1
                results.append({
                    "raw_citation": item["raw_citation"],
                    "extracted_title": item["title"],
                    "extracted_author": item["author"],
                    "verdict": "QUALIFIES",
                    "verdict_zh": "⚖ 学派辩证张力（正典包含对应限定或交锋论述）",
                    "confidence_score": 0.92,
                    "matched_concept_id": matched_c.get("concept_id"),
                    "canonical_title": ca.get("title"),
                    "canonical_author": canon_author,
                    "canon_sha256": ca.get("canon_sha256"),
                    "chapter_anchor": ca.get("chapter_anchor"),
                    "dialectical_dispute": matched_dispute,
                    "notes": f"引述命题在思想史中存在结构性学派交锋：{matched_dispute}"
                })
            else:
                excerpt = ca.get("verbatim_excerpt") or ""
                quote_regex = re.compile(r'["“\'‘]([^"”\'’]{15,})["”\'’]')
                is_verbatim_quote = False
                if excerpt:
                    for qm in quote_regex.finditer(context):
                        if qm.group(1).strip() in excerpt:
                            is_verbatim_quote = True
                            break
                is_exact = is_verbatim_quote
                if is_exact:
                    exact_cnt += 1
                else:
                    supports_cnt += 1

                results.append({
                    "raw_citation": item["raw_citation"],
                    "extracted_title": item["title"],
                    "extracted_author": item["author"],
                    "verdict": "EXACT_MATCH" if is_exact else "SUPPORTS",
                    "verdict_zh": "[PASS] 权威原典字句确证（256 位 SHA-256 版本存证）" if is_exact else "[PASS] 权威正典出处吻合（著录与篇章坐标确证，命题语义待研读）",
                    "confidence_score": 0.99 if is_exact else 0.85,
                    "matched_concept_id": matched_c.get("concept_id"),
                    "canonical_title": ca.get("title"),
                    "canonical_author": canon_author,
                    "canon_year": ca.get("year"),
                    "canon_sha256": ca.get("canon_sha256"),
                    "chapter_anchor": ca.get("chapter_anchor"),
                    "verbatim_excerpt": ca.get("verbatim_excerpt"),
                    "notes": "原文切片字句高度匹配，出处坐标与 256 位 SHA-256 版本哈希完备。" if is_exact else "著作与著者著录核对吻合，已定位馆藏权威版本；命题语义核实建议深入研读原典章节。"
                })

        total = len(results)
        if total == 0:
            return {
                "status": "ok",
                "mode": "offline_golden_sandbox_50",
                "total_citations_extracted": 0,
                "verdict": "NO_CITATIONS_FOUND",
                "citation_health_score": None,
                "summary": "未在提交的文本中提取到结构化学术引注（请提供《书名》或标准 Academic Citation 引号格式）。",
                "citations": [],
                "notice": "离线模式基于 50 篇经典学术正典沙盒初筛。如需对勘 24 学科全量学术正典（179,309 条词条，其中 163,810 条 ACTIVE）与章节定位，请配置 VERISCOPE_API_KEY。"
            }

        grounded_total = exact_cnt + supports_cnt + qualifies_cnt
        health_score = round(((grounded_total * 100) + (suspect_cnt * 30)) / total)

        return {
            "status": "ok",
            "mode": "offline_golden_sandbox_50",
            "total_citations_extracted": total,
            "exact_matches_count": exact_cnt,
            "supports_count": supports_cnt,
            "qualifies_count": qualifies_cnt,
            "contradicts_count": contradicts_cnt,
            "suspect_count": suspect_cnt,
            "unindexed_count": unindexed_cnt,
            "citation_health_score": health_score,
            "summary": f"共抽检 {total} 处学术引注：{grounded_total} 处经正典证实/具备坐标，{suspect_cnt} 处疑似张冠李戴，{unindexed_cnt} 处沙盒未收录。",
            "citations": results,
            "notice": "离线模式基于 50 篇经典学术正典沙盒初筛。如需对勘 24 学科全量学术正典（179,309 条词条，其中 163,810 条 ACTIVE）与章节定位，请配置 VERISCOPE_API_KEY。"
        }
