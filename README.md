# VeriScope MCP Server (`veriscope-mcp`) · v3.1.0

> **VeriScope v3.1.0** expands the **Lean-Inspired Humanities Epistemic Compiler** with the **Archive Verification Corpus** — **36 published episodes** across 6 season halls, **375 unique cross-room specimen cards**, **32 eye-verified forensic errata records (categories A–D)**, and **195 public-domain / official L1 primary-source quotes** (zero copyrighted L2 book excerpts) — layered atop the Cryptographic Bibliographic Index, Epistemic Compiler, **0-Token Concept Fidelity Comparator**, **Humanities `Audit.lean` (3-Tier OWRV)**, and **Self-Contained Offline Proof Bundle (`.veriproof.json`) + Zero-Dependency `veriscope-verify` CLI** across **24 disciplines (all 24/24 >= 2,500) / 179,309 canonical entries (163,810 ACTIVE) / 943,254 dual-track bibliography rows / 290,909 mechanism cards / 466,490 atomic quotes / 8,195 primary-source citations (6,891 dual-anchor)**, plus a standalone ancient-canon ledger of **82,363 volumes / 133,002 files**. It anchors AI reasoning in **exact chapter coordinates**, **fair-use verbatim excerpts (<=300 chars)**, **256-bit SHA-256 (64 hex chars)** edition hashes, and **RFC 8785 JCS + Ed25519 digital proofs (`vsk_sig`)**.

## Instant Zero-CLI Quick Start (Remote MCP, Offline Verifier & Web)

Connect Claude or ChatGPT in 30 seconds — **no terminal, no Node.js, no JSON editing, no API key required**:

- **Remote MCP Endpoint (Streamable HTTP)**: `https://veriscope.cc/mcp` (default **Frontdoor 8 read-only tools**: 3 epistemic tools — `veriscope_research`, `veriscope_verify_citation`, `veriscope_compile_doc` — plus 5 archive verification tools — `verify_historical_claim`, `search_veriscope_archive`, `get_primary_source_quote`, `get_specimen_card`, `get_archive_manifest`; the advanced **18-tool** full-surface matrix is opt-in — `?surface=full` remotely, `--full` (or `VERISCOPE_MCP_SURFACE=full`) for local `npx -y veriscope-mcp`)
- **Zero-Dependency Offline Proof Verifier (`veriscope-verify`)**: Verify any `.veriproof.json` (`veriproof/3.0`) completely offline with pinned official VeriScope root key protection:
  ```bash
  npx -y -p veriscope-mcp@3.1.0 veriscope-verify examples/sample_e01.veriproof.json --json
  ```
  Unified exit codes: **`0`** `VERIFIED_PASS` · **`1`** `CRYPTO_OR_INTEGRITY_FAIL` (tampered doc/canon/manifest/replay or Sec11 leak) · **`2`** `POLICY_THRESHOLD_FAIL` (`--min-coverage` / `--fail-on-drift`) · **`3`** `UNTRUSTED_KEY_FAIL` (`UNPINNED_SELF_SIGNED_KEY` anti-spoofing block).
- **One-Click Setup Guides**: [Connect Claude](https://veriscope.cc/connect/claude) · [Connect ChatGPT](https://veriscope.cc/connect/chatgpt)
- **No-Login Web Citation Checker**: Paste any draft or quote at [`https://veriscope.cc/verify`](https://veriscope.cc/verify) for instant Green / Yellow / Red primary-source verification with shareable [`/v/*`](https://veriscope.cc/v/showcase-001) receipts
- **Digital Commentary Studio (Zero-CDN Curated Demo & 4-Layer Commentary)**: Explore live side-by-side Reverse-NotebookLM ink marginalia (`veriscope_research(mode="annotate_draft")`), V3.0 four-axis vermilion audit & `.veriproof.json` sealing (`veriscope_compile_doc(commentary_mode=True, seal_veriproof=True)`), and client-side RFC 8785 JCS tamper verification at [`https://veriscope.cc/demo/`](https://veriscope.cc/demo/)
- **Zero-Leakage Benchmarks & Offline Proof Telemetry**: `v3.1.0` preserves the unchanged `v2.3.0` cognitive kernel (**Full-20 `20:0:0`**, `dPT +11.67`, `0 VETO`, `0 SEL` with single-item `E-06 -4.50` disclosed; **OOD-3 `3:0:0`**, `92.00` total; [interactive report](https://veriscope.cc/labs/cal01/)) and layers the pure 0-Token offline cryptographic trust container plus the curated archive verification corpus directly atop it. Across **23/23** real wild Full-20 + OOD-3 essays: **100% dual-runtime Exit Code `0`**, mean bundle generation **`17.54 ms`**, Python offline verification **`12.49 ms`**, Node.js offline verification **`3.17 ms`**.
- **Writer Add-Ons**: Grounded-writing Claude Skill ([`skills/veriscope-grounded-writing/SKILL.md`](skills/veriscope-grounded-writing/SKILL.md)) & Custom Instruction Prompts Pack ([`integrations/writing-prompts-pack.md`](integrations/writing-prompts-pack.md))

[![MCP Standard](https://img.shields.io/badge/MCP-2.0.0-blue.svg)](https://modelcontextprotocol.io)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Zero-Config Sandbox](https://img.shields.io/badge/Sandbox-50_Canons_Offline-brightgreen.svg)](#zero-config-golden-sandbox)
[![Cognitive SSL v2](https://img.shields.io/badge/Cognitive_SSL-v2.0_Ed25519-gold.svg)](COGNITIVE_SSL_SPEC_v2.md)

---

> **[Companion Repository — Pure Markdown Cognitive Primitives]**  
> Looking for 100 zero-dependency, copy-paste decision models, negative attention anchors (Anti-Clichés), *Casting the Rule* methodology, and `.cursorrules` for Cursor / Claude Code without running an MCP server? Check out our twin knowledge depot: [**simonxk/veriscope-the-idea-depot**](https://github.com/simonxk/veriscope-the-idea-depot).

---

## Product Identity: The Four-in-One Epistemic Architecture (Charter v1.2)

VeriScope is neither a passive static library nor a generic "AI wrapper" producing hollow consensus summaries. Guided by the **Academy Charter v1.2** (*"Floating on the surface, rooted deep beneath"*), VeriScope operates as a **Four-in-One** native infrastructure:

| Role | Core Metaphor & Function | Protocol & Physical Substrate | Root Pathology Solved |
| :--- | :--- | :--- | :--- |
| **1. Ammunition Depot** | Real, unwatered primary ammunition | 24 disciplines (`24/24 >= 2,500`), **179,309 canonical entries** (**163,810 ACTIVE**), **943,254 dual-track bibliography rows**, **290,909 mechanism cards**, **466,490 atomic quotes**, **8,195 primary-source citations** (**6,891 dual-anchor**), plus a standalone ancient-canon ledger of **82,363 volumes / 133,002 files** | Eliminates LLM fabricated quotes, wrong authorships, and phantom pages |
| **2. The Art-Grade Idea IKEA** | Museum-grade philology with modular joinery | Unified Tri-Core anatomy (**Formal Kernel x Dialectical Dispute x Eastern Counterpart**) + 100 Cognitive Primitives | Removes academic friction; gives writers plug-and-play intellectual precision |
| **3. Modular Lego Workshop** | Composable human-AI workbench | **MCP 2.0 10-Tool Elite Matrix** + `veriscope://` Resources + 3 Thinking Prompts + Axiom Collider / Civilizational Prism / Origami Symposium | Rejects cookie-cutter slop; empowers deep essays, counter-books, and red-team briefs |
| **4. Epistemic Compiler** | *"Bamboo strips in, woven baskets out"* | `veriscope_compile_grounded_doc` (`[[VS:<entry_id>]]` handle expansion + `QuoteGatekeeper` verbatim gate + Cognitive SSL v2 Ed25519 document seal) | Agents pass lightweight semantic handles; the compiler deterministically weaves citations, audits quotes, and seals the manuscript |

---

## Epistemological Calibration: Casting the Rule (v1.0)

General-purpose LLMs suffer from **"spineless hedging"** (*"both sides have merits"*), entropic dilution, and ungrounded generalizations. VeriScope embeds the five epistemological demarcations from *Casting the Rule*:

1. **A-Priori Demarcation vs. Unbounded Salesmanship**: Every concept declares explicit scope and failure boundaries before making claims.
2. **Cost-Bearing Fulcrum vs. Spineless Hedging**: Instead of averaging extremes, identify the structural dependency between poles and stake a falsifiable analytical fulcrum.
3. **High-SNR Distillation vs. Entropic Dilution**: Atomize massive treatises into irreducible formal kernels, sharp counter-arguments, and verified physical excerpts.
4. **Long-Horizon Cross-Civilizational Drawdown vs. Fair-Weather Narrative**: Stress-test modern propositions against 90-degree Classical Chinese / Eastern coordinates and 180-degree Global South critiques.
5. **Bidirectional Shaping vs. Closed-Door Self-Consistency**: Ground macro theoretical frameworks directly against primary physical editions (`256-bit SHA-256`) and falsifying counter-examples.

---

## Why VeriScope? Four High-Impact Scenarios

### Scenario 1: Max Weber Citation Verification (*The Protestant Ethic*)
* **The Task**: "Cite Max Weber's precise thesis on the spirit of capitalism and verify the edition."
* **[FAIL] Vanilla LLM (Hallucinated)**: Invents page 181, misquotes Calvinist determinism, provides zero edition proof.
* **[PASS] VeriScope MCP (`veriscope_locate_evidence`)**:
  > **Edition**: *The Protestant Ethic and the Spirit of Capitalism*  
  > **Coordinate**: Section 2: "The Spirit of Capitalism", Paragraph 12  
  > **Verbatim Excerpt (<=300 chars)**: *"Man is dominated by the making of money, by acquisition as the ultimate purpose of his life. Economic acquisition is no longer subordinated to man as the means for the satisfaction of his material needs."*  
  > **256-bit SHA-256 (64 hex chars)**: `d7a8fbb5628549...3984e1`  
  > **Receipt**: `vsk_sig:ed25519_8f0a2e...`

### Scenario 2: Hans Kelsen vs. Carl Schmitt on Legal Sovereignty
* **The Task**: "Contrast Kelsen's Pure Theory of Law with Schmitt's Decisionism on the State of Exception."
* **[FAIL] Vanilla LLM (Spineless Hedging)**: Flattens an irreconcilable Weimar constitutional duel into "complementary perspectives."
* **[PASS] VeriScope MCP (`veriscope_inspect_topography`)**:
  > Returns formal kernels (*Reine Rechtslehre* vs. *Dezisionismus*), Wikidata QIDs (`Q84322` vs. `Q57476`), and **3+ structured `dialectical_disputes`** (Norm vs. Exception, Guardian of the Constitution, Validity vs. Facticity).

### Scenario 3: Keynesian Liquidity Trap (*General Theory*)
* **The Task**: "Pinpoint the exact boundary of Keynes's liquidity trap in primary economics texts."
* **[PASS] VeriScope MCP (`veriscope_locate_evidence` & `veriscope_verify_attestation`)**:
  > **Formal Axiom**: Asymptotic flat LM-curve condition where $\partial M / \partial r \to \infty$.  
  > **Primary Location**: *The General Theory of Employment, Interest and Money*, Chapter 15, Section II.  
  > **Verification Status**: `SIGNATURE_VALID` / `HASH_MATCHED` (256-bit SHA-256 verified against canonical edition).

### Scenario 4: Handle-Grounded Manuscript Compilation & Sealing
* **The Task**: "Write an essay using `[[VS:<entry_id>]]` handles, audit every direct quote, and seal the output."
* **[PASS] VeriScope MCP (`veriscope_compile_grounded_doc`)**:
  > Resolves `[[VS:LAW-OXF-46#c2]]` and `[[VS:VS-SOC-001]]`, blocks any fabricated handle (`INVALID_ENTRY_REJECTED`), deduplicates shared physical editions by `canon_sha256`, verifies quotes via `QuoteGatekeeper`, and emits a tamper-evident **Cognitive SSL v2.0** footer (`VERISCOPE_ATTESTATION:v2:ed25519-v1:...`).

---

## MCP 2.0 Protocol Surface (Aligned with `glama.json` v3.1.0)

VeriScope v3.1.0 exposes **8 default read-only Frontdoor Tools** (3 epistemic + 5 archive verification tools) and **18 Full-Surface Tools** (`?surface=full` / `--full`), **7 `veriscope://` Resources**, **3 Thinking Prompts**, and the zero-dependency offline verifier CLI **`veriscope-verify`**.

### 1. Archive Verification Corpus Tools (v3.1.0, Included in Default Frontdoor)

All 5 tools below are strictly **read-only, 0-Token, and deterministic**, backed by `veriscope_mcp_corpus_v310.json` (**36 published episodes**, **375 unique specimen cards**, **32 forensic errata records**, and **195 PD/official L1 primary quotes**, zero copyrighted L2 excerpts):

| Tool Name | Read-Only Hint | Core Parameters | Primary Output & Role |
| :--- | :--- | :--- | :--- |
| `verify_historical_claim` | `true` | `claim`, `category?`, `limit?` | Checks a historical quote, patent ID, statistic, or popular myth against 32 eye-verified forensic errata records (A–D) and 195 PD/official L1 primary quotes |
| `search_veriscope_archive` | `true` | `query`, `scope?`, `series?`, `limit?` | Unified case-insensitive keyword search across 36 episodes, 375 specimens, 32 errata, and 195 L1 quotes (snippets `<=240` chars, canonical URLs) |
| `get_primary_source_quote` | `true` | `quote_id?`, `episode_code?`, `query?`, `limit?` | Retrieves verified public-domain or federal official L1 primary-source quotes (never copyrighted L2 book excerpts) |
| `get_specimen_card` | `true` | `specimen_id?`, `room?`, `track?`, `random?` | Fetches metadata card and SHA-256 fingerprint for one of 375 specimen cards (supports typographic-only card `S02-48`, `has_cover=false`) |
| `get_archive_manifest` | `true` | `include_episodes?` | Returns disk-verified VeriScope archive counts, canonical URLs, and optional compact 36-episode directory index |

### 2. Core Epistemic & Compiler Tools (Full Surface: 18 Tools Total)

| Tool Name | Read-Only Hint | Core Parameters | Primary Output & Role |
| :--- | :--- | :--- | :--- |
| `veriscope_discover_concepts` | `true` | `query`, `discipline?`, `limit?` | Maps colloquial business/policy queries into canonical ontologies across 24 disciplines via FTS5 BM25 + GLOB fallback |
| `veriscope_inspect_topography` | `true` | `concept_id`, `include_disputes?` | Retrieves formal kernels, eastern counterparts, physical canon metadata, and 3+ dialectical disputes |
| `veriscope_locate_evidence` | `true` | `concept_id`, `preferred_edition?` | Extracts fair-use verbatim excerpts (`<=300` chars) with `ANCHOR:` coordinates, 256-bit SHA-256, and Ed25519 receipts (or honest `ATTESTED_METADATA_ONLY`) |
| `veriscope_verify_attestation` | `true` | `concept_id?`, `canon_sha256?`, `attestation?` | Mathematically verifies 256-bit SHA-256 (64 hex chars) edition hashes (Path A) and Ed25519 signatures with N-3 parameter binding & Anti-Bypass guards (Path B) |
| `veriscope_probe_radar` | `true` | `discipline_or_concept`, `max_depth?` | Probes cross-disciplinary bridges and ontological anchors across 24 disciplines |
| `veriscope_epistemic_mri` | `true` (`0-Token` default) | `text`, `profile?` (`full` \| `citations_only`), `online_verify?` | Holographic 3-color Epistemic MRI (`profile='full'`) or fast AI citation forensic check (`profile='citations_only'`). Backward-compatible with `veriscope_audit_citations` / `veriscope_citation_audit` |
| `veriscope_collide_axioms` | `true` (`0-Token` default) | `concept_a`, `concept_b?`, `concepts?` | Triggers high-energy orthogonal epistemic collisions in `<10ms` grounded in canonical first principles |
| `veriscope_refract_prism` | `true` (`0-Token` default) | `text`, `angle?` (`0`/`90`/`180`/`all`) | Performs tri-angle civilizational refraction with Anti-Topic-Drift Gate & endogenous Eastern `INTRA_TRADITION_DIALECTIC` mode |
| `veriscope_origami_symposium` | `true` (`0-Token` default) | `topic`, `panelists?`, `rounds?` | Convenes cross-civilizational symposia where thinkers debate bound by physical 256-bit SHA-256 primary-source handcuffs |
| `veriscope_compile_grounded_doc` | `true` | `draft_text?`, `entry_ids?`, `citation_style?`, `verify_quotes?`, `include_audit_manifest?` | Deterministic 0-Token epistemic handle compiler: expands `[[VS:<entry_id>]]` (max 50), deduplicates bibliographies, audits quotes, attaches `owrv_summary` + `premise_dependency_manifest`, and stamps Cognitive SSL v2 seals |

### 3. MCP 2.0 `veriscope://` Resources (7 Total, Incl. v3.1.0 Archive Resources)

- `veriscope://manifest` — Disk-verified v3.1.0 archive counts, license policy, and canonical URLs (36 episodes, 6 halls, 375 specimens, 32 errata, 195 L1 quotes).
- `veriscope://errata/catalog` — Complete read-only catalog of 32 eye-verified forensic errata records (categories A–D) with SHA-256 prefixes and canonical URLs.
- `veriscope://specimens/summary` — Distribution of 375 specimens across 6 rooms and 3 tracks, plus 12 anchor works and `S02-48` typographic-card disclosure.
- `veriscope://charter/seven-axes` — Structured coordinate system of the **Seven Meso-Tension Axes** from Academy Charter v1.2.
- `veriscope://stats/live` — Read-only baseline counts (entries, dual-track bibliographies, physical canons, sandbox count).
- `veriscope://quotes/canons-30` — Curated canonical primary-source quote collection (available on remote edge).
- `veriscope://disciplines/catalog` — Live catalog of all **24 academic disciplines**.
- `veriscope://entry/{entry_id}` — Direct read-only lookup of tri-core anatomy and sanitized dual-track bibliographies.
- `veriscope://replay/{session_id}` — Verifiable, hash-chained **Academic Session Replay** JSON (`vsk_sess_showcase_001_algorithmic_cage`).

### 4. MCP 2.0 Thinking Prompts (3 Workflows)

- `meso_dialectic_audit` — Decompose a proposition along the Seven Meso-Tension Axes, apply *Casting the Rule* 5-point checks, and compile with `[[VS:<entry_id>]]`.
- `paper_preflight_pipeline` — Pre-submission academic draft audit (`veriscope_epistemic_mri` -> blindspot patching -> `veriscope_compile_grounded_doc`).
- `reverse_book_workbench` — Four-axis decomposition, `0/90/180 deg` refraction, symposium confrontation, and sealed manuscript synthesis.

---

## Verifiable Session Replay & Madhyamaka Eval v2.3 Benchmarks

### Public Academic Session Replay Showcase (`vsk_sess_showcase_001_algorithmic_cage`)
VeriScope exposes its full multi-step reasoning trace as a tamper-evident, public-readable hash chain (`prev_step_hash -> step_hash` + Ed25519 session seal) so anyone can inspect how a proposition is forged without logging in:
- **Proposition**: *"The Algorithmic Iron Cage and Spineless Consensus: How Can Humanity Rebuild 'Frictioned Rationality' When LLMs Take Over Bureaucracy?"*
- **6-Step Chained Execution**: `resources/read` -> `veriscope_discover_concepts` -> `veriscope_refract_prism` -> `veriscope_collide_axioms` -> `veriscope_locate_evidence` -> `veriscope_compile_grounded_doc`
- **Verified Output**: `7/7` valid handles (`0` fabricated), **8 zero-noise physical primary canons** (Weber, Coleman & Shapiro, Arendt, Pasquale, O'Neil, Tocqueville, Fuma Susumu), `4/4` `VERBATIM_VERIFIED` quotes, and Ed25519 session receipt `vsk_rcpt_28a1eae077b1a72c`.
- **Inspect Offline**: Open [`showcase/showcase_replay_001_algorithmic_cage.html`](showcase/showcase_replay_001_algorithmic_cage.html) or query `veriscope://replay/vsk_sess_showcase_001_algorithmic_cage`.

### Madhyamaka Eval v2.3 Official Blind Evaluation (`run_20261204_124526`, Zero-Leak 101K Base · Full-20 + OOD-3)
Evaluated head-to-head on the 101,074-treatise base with zero eval-leakage source verified by `test_06_zero_eval_leakage_in_source` (scanning both `concept_comparator.py` and `epistemic_auditor.py`), using identical base LLM (`MiniMax-M3`, `temperature=0.2`, length-matched) and blinded position-swapped heterogeneous judging (`google/gemini-3.8-flash`, `temperature=0.0`, zero weak fallback):

| Metric | Track A (Vanilla Bare LLM) | Track B (VeriScope MCP 2.3) | Net Delta |
| :--- | :---: | :---: | :---: |
| **Pure-Thought Score (out of 85)** | `60.83` | **`72.50`** | **`+11.67`** *(up from `+2.42` in v2.2.0)* |
| **Composite Score (out of 100)** | `65.45` | **`86.95`** | **`+21.50`** *(up from `+14.25` in v2.2.0)* |
| **Head-to-Head Matchup (Full-20)** | `0` wins | **`20` wins (`0` ties)** | **20:0:0** *(PASS `0/20 -> 17/20` [85.0%], gate `Total >= 80.0 && Pure Thought >= 68.0 && 0 VETO`; `95.0%` [19/20] consistency; `0` VETO; `SURFACE_EASTERN_LABEL` `1 -> 0` cleared from v2.2.0 `E-16`; `0` `ATTRIBUTION_SUSPECT`)* |
| **Unseen OOD-3 Generalization (`run_20261204_135541`)** | `66.67` PT / `66.83` Tot (`0/3` PASS) | **`77.00` PT / `92.00` Tot (`3/3` PASS)** | **`+10.33` PT / `+25.17` Tot (`3:0:0`, `3/3` consistent, `0` VETO, `0` attribution alerts)** |
| **Session Replay Hash-Chain Integrity** | N/A | **`23 / 23` (100% VERIFIED)** | Deterministic tamper-evident audit (`4.8` mean tools/item) |

*(Honest disclosure of v2.3.0 remaining gaps: `E-06` had a single-item pure-thought pullback of `-4.50` [`70.00 -> 65.50` PT, `76.00 -> 80.50` Total FAIL, `dTot +4.50`]; `E-02` [`74.50 FAIL`, `dPT +2.00`] and `E-12` [`77.00 FAIL`, `dPT +8.50`] did not meet the `Total >= 80.0 && Pure Thought >= 68.0 && 0 VETO` PASS gate; `2` Full-20 items and `1` OOD-3 item had minor bare English word leaks; 0-Token wild `ConceptComparator` flagged `3/92` handles across the 23 new essays. Prior v2.2.0 archive: `18:1:1`, `+2.42` PT / `+14.25` Total, `1` `SURFACE_EASTERN_LABEL` on `E-16`; v2.1.0 archive: `14:1:5`.)*

---

## Zero-Config Golden Sandbox

VeriScope ships with a **built-in 50-Canon Golden Sandbox** (`golden_sandbox_50.json`):
- **Instant Offline Execution**: Explore all 10 MCP 2.0 tools, `veriscope://` resources, prompts, handle compilation, and Ed25519 verification immediately **with zero API keys**.
- **10 Disciplines x 5 Canons**: Covers Philosophy, Sociology, Political Theory, Economics, Law, History, Literature, Psychology, Communication, and Philosophy of Science — each with pre-signed **Cognitive SSL v2.0** receipts (`VERISCOPE_ATTESTATION:v2:...`).
- **Graceful Teaser Mode**: Long-tail queries beyond the 50 sandbox canons without an API key return a structured **Cryptographic Teaser Preview** instead of crashing.

---

## Access Model — Free Public Infrastructure

VeriScope is an **open public cultural facility**: **zero runtime charge, no subscription tier, no quota meter, no paid plan**. The npm package, the Remote MCP endpoint (`https://veriscope.cc/mcp`) and the offline `veriscope-verify` CLI are free to use out of the box.

`VERISCOPE_API_KEY` is **optional** and only unlocks the live primary-evidence port; it is never required for the published tool surface. Unauthenticated requests run against the built-in 50-canon offline sandbox.

---

## Quick Start & Integration

### Claude Desktop / Claude Code (`npx` Zero-Install)
Add to `claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "veriscope": {
      "command": "npx",
      "args": ["-y", "veriscope-mcp"],
      "env": {
        "VERISCOPE_API_KEY": "vsk_live_optional_your_key_here"
      }
    }
  }
}
```

### Cursor & Windsurf
Add a new `stdio` MCP server:
- **Command**: `npx`
- **Arguments**: `-y veriscope-mcp`

### Remote Streamable HTTP (with Session Replay)
See [`client_configs.example.json`](client_configs.example.json) for full `stdio` and Streamable HTTP (`Mcp-Session-Id`) client configuration templates.

---

## Security, Privacy & Scholarly Fair-Use Compliance

1. **Strict Read-Only Engine**: Master scholarly indexes are accessed strictly in `mode=ro`; public packages never mutate host filesystems.
2. **Scholarly Fair-Use Doctrine (`<=300` chars)**: VeriScope is a cryptographic bibliographic index and citation verification engine. It never distributes full books; verbatim excerpts are hard-capped at `<=300` characters.
3. **Cognitive SSL v2.0 & N-3 Parameter Binding**: Ed25519 receipts follow `VERISCOPE_ATTESTATION:v2:ed25519-v1:{concept_id}:{canon_sha256}:{doc_sha256}:{slice_sha16}:{timestamp}`, enforced with upfront `MALFORMED_ATTESTATION` Anti-Bypass guards, trusted root-key pinning, and zero-key-in-args enforcement (`SECURITY_AUTH_IN_ARGS_FORBIDDEN`).
4. **F8 Entropy Shield**: Burst cross-disciplinary scraping automatically drops into **Zero-Text Proof Mode** (coordinates and SHA-256 prefixes only).

---

## License

MIT License. See [LICENSE](LICENSE) for details.
