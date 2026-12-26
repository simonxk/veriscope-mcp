# Changelog — VeriScope MCP

All notable changes to `veriscope-mcp` will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.1.0] - 2026-12-27

### Archive Verification Corpus (36 Episodes · 375 Specimens · 32 Forensic Errata · 195 PD L1 Quotes)
- **Bundled Zero-L2-Leak Verification Corpus (`veriscope_mcp_corpus_v310.json`)**: Packages **36 published episodes** across 6 season halls, **375 unique cross-room specimen cards** (incl. typographic-only card `S02-48` with `has_cover: false`), **32 eye-verified forensic errata records** (categories A–D, 22 with plate thumbs), and **195 public-domain / federal official L1 primary-source quotes** (193 verbatim + 2 non-verbatim) — strictly excluding copyrighted L2 book excerpts, host drive paths, and internal IDs.
- **5 New Read-Only Frontdoor Archive Tools (Default Frontdoor: 3 -> 8 Tools, Full Surface: 18 Tools)**: Added `verify_historical_claim`, `search_veriscope_archive`, `get_primary_source_quote`, `get_specimen_card`, and `get_archive_manifest` across Node.js (`bin/archive_corpus.js`), Python (`src/veriscope_mcp/archive_corpus.py`), and Cloudflare Edge (`https://veriscope.cc/mcp`). All 5 carry strict `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false` annotations and run deterministically at 0 tokens.
- **3 New `veriscope://` Archive Resources (7 Resources Total on Edge)**: Added `veriscope://manifest`, `veriscope://errata/catalog`, and `veriscope://specimens/summary`.
- **Read-Only Hint Tightening on 4 In-Memory Tools**: Tightened `veriscope_epistemic_mri`, `veriscope_collide_axioms`, `veriscope_refract_prism`, and `veriscope_origami_symposium` to `readOnlyHint: true` (matching their zero-mutation in-memory execution).
- **Packaging & Repository Hygiene**: Added `.deepeval/`, `.pytest_cache/`, `*.zip`, and local audit bundles to `.gitignore` / `.npmignore`; switched `package.json` `files` to explicitly ship `veriscope_mcp_corpus_v310.json` and `skills/veriscope-grounded-writing/SKILL.md` (clean 27-file npm tarball, 399.0 kB packed).
- **3-Runtime Parity Verified**: Verified Node.js `stdio`, Python `stdio`, and Cloudflare Edge Streamable HTTP (`https://veriscope.cc/mcp`) with zero errors across version, tool/resource counts, `ERR-01`/`ERR-09`/`ERR-12`, `S02-48`, `D2S3E06` L1 quotes, and `get_archive_manifest`.

## [3.0.2] - 2026-12-21

### TDQS Frontdoor `outputSchema` Contract & `veriscope_research` Behaviour Disclosure
- **Draft 2020-12 `outputSchema` on All 3 Frontdoor Tools**: `veriscope_research`, `veriscope_verify_citation` and `veriscope_compile_doc` now declare a compact, legal JSON Schema `outputSchema` (`{"type": "object", "properties": { ... }, "additionalProperties": true}`) listing only the stable top-level fields each tool actually returns — `veriscope_research` (17 fields: `status`, `frontdoor_tool`, `routed_mode`, `query`, `total_matched`, `matched_count`, `concepts`, `matches`, `concept_id`, `formal_kernel`, `dialectical_disputes`, `canon_anchor`, `verification_url`, `notice`, `message`, `error`, `error_code`), `veriscope_verify_citation` (15 fields, incl. `verdict`, `mode`, `citations`, `total_citations_extracted`, `citation_health_score`, `cite_as`) and `veriscope_compile_doc` (18 fields, incl. `mode`, `citation_style`, `compiled_document`, `formatted_bibliography`, `handle_map`, `rejected_handles`, `entries`, `valid_entries_count`, `physical_canons_bound`, `cognitive_ssl_v2`). Every property name and type is taken from the real return objects of the offline golden sandbox, the live origin and the Cloudflare Edge surface, and `additionalProperties: true` guarantees that per-`mode` or optional-parameter extension fields can never fail validation. The schema text is byte-identical across all six surfaces (`bin/index.js`, the Cloudflare Pages mirror `dist_cloudflare_pages/mcp/index.js`, the Python surface `src/veriscope_mcp/server.py`, the in-house origin `mcp_server/veriscope_unified_server.py`, and both `dist_veriscope/_worker.js` and `dist_cloudflare_pages/_worker.js`), closing the `with no output schema` gap raised in all three Glama tool reviews.
- **`structuredContent` Kept Alongside `content[0].text`**: the JSON-RPC `tools/call` success path still returns the original `content: [{ "type": "text", "text": ... }]` verbatim and additionally attaches the machine-readable `structuredContent` object, which is what MCP 2025-06-18 clients validate against `outputSchema`; the error branch and every `isError` path are untouched.
- **`veriscope_research` Behaviour Disclosure**: the tool description now states, in two hard-fact sentences, that `mode` selects exactly one deterministic strategy per call (`discover` / `topography` / `refract` / `collide` / `annotate_draft`), that results are never paginated (one call returns at most `limit` records — default `5`, hard cap `20` — with no cursor), and that an offline run answers from the 50-canon golden sandbox only while a key-enabled run reaches the live corpus under the same `limit` ceiling, with the sovereign gateway's own cross-discipline rate limit able to return a throttled payload instead of records.
- **Zero-Behaviour-Drift Patch Release**: schema-and-description-only change — no tool added or removed, no parameter added, removed or renamed, no enum or default mutated, no retrieval / prism / comparator / reasoning logic touched; `protocolVersion` stays `2024-11-05` so older clients keep working, and the `npm`, `PyPI`, `MCP Registry` and `Smithery` manifests plus the `veriscope_research` / `veriscope_verify_citation` / `veriscope_compile_doc` parameter descriptions (11 / 6 / 14, still 100% covered) are preserved.

## [3.0.1] - 2026-12-21

### TDQS Frontdoor Schema Descriptions Hardened to 100% & README Ghost-Tool Cleanup
- **100% Frontdoor Schema Description Coverage**: `veriscope_research` (11/11 parameters), `veriscope_verify_citation` (6/6) and `veriscope_compile_doc` (14/14) now carry a `description` on **every** parameter — **31/31 parameters at 100% coverage** (`veriscope_research` 73% -> 100%, `veriscope_compile_doc` 79% -> 100%, `veriscope_verify_citation` already at 100% and deepened). The canonical schema text is byte-identical across the JavaScript surface (`bin/index.js`), the Python surface (`src/veriscope_mcp/server.py`), the Cloudflare Pages mirror (`dist_cloudflare_pages/mcp/index.js`) and the in-house server (`mcp_server/veriscope_unified_server.py`), so `tools/list` can no longer drift between runtimes.
- **Complete `mode` Enum Documentation**: `veriscope_research.mode` now explains each of its **5** enum values in one short phrase — `discover` (concept search plus canonical entry IDs; default), `topography` (axiomatic kernel and rival schools for one `concept_id`), `refract` (0/90/180-degree cross-civilizational prism), `collide` (orthogonal axiom collision between `query` and `counter_concept`) and `annotate_draft` (paragraph-indexed `ink_evidence` marginalia over `draft_text`) — enum names, types and defaults untouched.
- **Return-Structure, Optionality & Not-Found Disclosure**: `veriscope_compile_doc` now states its real success payload in one compact sentence (`status: 'ok'`, `compiled_document`, `formatted_bibliography`, `formatted_bibliography_markdown`, `handle_map`, `rejected_handles`, `quote_audit`, `cognitive_ssl_v2` with `doc_sha256` / `primary_concept_id` / `primary_canon_sha256`, `replay_uri`, `entries`, plus the frontdoor-added `verification_url` and `cite_as`); `veriscope_verify_citation` now states that **all 6 parameters are optional** (supply at least one usable clue), the real multi-parameter routing priority (cryptographic receipt/hash first -> `concept_id` primary-source lookup -> `quote_or_text` citation audit) and the real not-found behaviour (a normal payload, not an exception: `canon_anchor` null, empty `citations`, a status/error field naming the miss, and `verification_url` + `cite_as` still emitted). The duplicated `<=300 chars` and `64 hex` statements were collapsed to exactly one authoritative mention each.
- **README Ghost-Tool Cleanup**: removed the stale `veriscope_compare_fidelity` and `veriscope_audit_premises` rows left behind in the `README.md` / `README_ZH.md` tool tables (neither tool is part of the shipped surface); `CHANGELOG.md` history is untouched.
- **Zero-Behaviour-Drift Patch Release**: description-only change — no tool added or removed, no parameter added, removed or renamed, no enum or default mutated, no retrieval / prism / comparator / reasoning logic touched; the `attestation` parameter, the `glama.json` registry copy and the unified English single-language wording are all preserved.

## [3.0.0] - 2026-12-04

### Lean-Inspired Humanities Epistemic Compiler Closure: `.veriproof.json` Offline Trust Container & Zero-Dependency `veriscope-verify` CLI
- **Self-Contained Offline Proof Bundle (`schema_version: "veriproof/3.0"`)**: Seals all 7 verifiable evidence layers in a single portable JSON container — top-level metadata (`doc_sha256`, `signing_key_id`, `public_key_hex`), 3-tier OWRV verdict (`VERIFIED_ALL_CANON` / `VERIFIED_WITH_EXTERNAL_AXIOMS` / `FLAGGED_FIDELITY_DRIFT` / `REJECTED_HARD_VETO`), `verified_canons` (virtualized `TW_RARE` / `WORLD_CANON` paths + N-3 Ed25519 receipts), `external_unattested_axioms` & `hard_vetoes`, `concept_fidelity_audit`, `premise_dependency_manifest` (Humanities `Audit.lean` with `scholars_list: List[str]` and `manifest_sha256`), and full `replay_trace` hash chain + session signature — signed with **RFC 8785 JCS + Ed25519** (`bundle_jcs_sha256` / `bundle_jcs_signature`) behind a fail-closed Sec11 host-path refusal gate (`Sec11LeakRefusalError`).
- **Zero-Dependency Offline Verifier CLI (`veriscope-verify`)**: Ships in `veriscope-mcp@3.0.0` (`bin/veriscope-verify.js`, **0 external npm dependencies**, Node.js native `node:crypto` + embedded RFC 8785 JCS, paired with standalone zero-DB Python verifier). Pins official VeriScope root key (`veriscope-ed25519-v2-2026`) by default so attacker self-signed fake bundles are strictly intercepted with **Exit Code `3`** (`UNPINNED_SELF_SIGNED_KEY`), alongside unified exit codes (`0` PASS / `1` integrity or Sec11 fail / `2` policy threshold fail for `--min-coverage` or `--fail-on-drift` / `3` untrusted key). Includes official redacted sample [`examples/sample_e01.veriproof.json`](examples/sample_e01.veriproof.json).
- **Non-Invasive Compiler & MCP Integration**: `veriscope_compile_doc` adds optional `include_proof_bundle` (default `false` emits compact `veriproof_summary` to preserve caller context; `true` returns full `.veriproof.json`), while keeping the default Remote MCP `surface="frontdoor"` strictly at **3 tools**.
- **Zero-Logic-Drift Parity & 23-Paper Wild Roundtrip Verification**: Retains the exact zero-leakage `v2.3.0` cognitive kernel (Full-20 `20:0:0` / `dPT +11.67` / `0 VETO` / `0 SEL` with `E-06` disclosed; OOD-3 `3:0:0` / `92.00`) without altering retrieval, prism, comparator, or reasoning logic. Verified across **23/23** real wild Full-20 + OOD-3 Track B essays with **100% dual-runtime Exit Code `0`** and zero Sec11 leaks (mean bundle generation **`17.54 ms`**, Python offline verification **`12.49 ms`**, Node.js offline verification **`3.17 ms`**) plus **7/7** cross-language red-team tampering/spoofing attacks.

## [2.3.0] - 2026-12-04

### Lean-Inspired Humanities Cognitive Kernel, Anti-Topic-Drift Prism Gate & Humanities `Audit.lean` (OWRV)
- **0-Token Concept Fidelity Comparator (`veriscope_compare_fidelity`)**: Deterministically audits draft prose against canonical `formal_kernel`, scholar attribution, and dialectical boundaries with tri-state verdicts (`ALIGNED` / `EXTENDED_INTERPRETATION` / `DISTORTED_DRIFT`) across 4 failure subtypes (`METAPHYSICAL_BOILERPLATE_HIJACK`, `SCHOLAR_MISATTRIBUTION`, `BOUNDARY_INVERSION`, `TRUE_BOOK_TOPIC_DRIFT`). Benchmarked at **99/100 (99.0%)** on the 100-item tri-state adversarial set (`0.0%` `ALIGNED` FPR, `97.1%` drift recall, `7.40 ms/case`) and **0/120 (0.00%)** false positives across the 29-essay historical calibration set.
- **Anti-Topic-Drift Prism Gate & Endogenous Eastern Dialectic (`INTRA_TRADITION_DIALECTIC`)**: Automatically detects 7 endogenous Eastern scholarly traditions and switches 90-degree refraction to intra-tradition rival dialectic (preventing external pan-Eastern label pasting), paired with query-to-handle relevance gating.
- **Humanities `Audit.lean` & 3-Tier OWRV State Machine (`veriscope_audit_premises`)**: Non-invasively attached to `veriscope_compile_grounded_doc` (`include_audit_manifest=true`) and exposed as tool #12 on `surface="full"` (keeping the default Remote MCP `surface="frontdoor"` strictly at 3 tools). Emits `premise_dependency_manifest` (`premise_nodes` with normalized `scholars_list: List[str]`, `cross_tradition_tension_pairs`, `unattested_external_dependencies`, `reflexive_tradeoff_check`) and 3-tier `owrv_summary` (`VERIFIED_IN_CANON` / `EXTERNAL_UNATTESTED_AXIOM` / `HARD_VETO`), honestly declaring external unindexed citations without false VETO (`20.5–25.7 ms/essay`, zero host path leaks).
- **Madhyamaka Eval v2.3 Official Dual-Set Blind Benchmarks (`MiniMax-M3` + `google/gemini-3.8-flash`, zero-leakage source verified by `test_06`)**:
  - **Full-20 Official Benchmark (`run_20261204_124526`)**: Pure Thought `60.83 -> 72.50` (**+11.67**, up from `+2.42` in v2.2.0), Total `65.45 -> 86.95` (**+21.50**), Win/Tie/Loss **20:0:0** (`0/20 -> 17/20` PASS [85.0%], gate `Total >= 80.0 && Pure Thought >= 68.0 && 0 VETO`), **95.0%** (`19/20`) bidirectional positional consistency, **20/20** Session Replay verification, **0 VETO**, **`SURFACE_EASTERN_LABEL` `1 -> 0` cleared** (v2.2.0 had `1` on `E-16` Pass 1 `-6.0` / mean `-3.00`), **0 `ATTRIBUTION_SUSPECT`**. Buddhist Madhyamaka axis reversed from `-12.50` to **`+16.00` dPT** (`E-16 = 86.00 PASS`, `E-17 = 89.00 PASS`). Honest disclosure of remaining gaps: single-item pure-thought pullback on `E-06` (`dPT -4.50`, `80.50 FAIL`, `dTot +4.50`), plus `E-02` (`74.50 FAIL`, `dPT +2.00`) and `E-12` (`77.00 FAIL`, `dPT +8.50`), and `2` items (`3` tokens) minor bare English leaks.
  - **Unseen OOD-3 Generalization (`run_20261204_135541`)**: Pure Thought `66.67 -> 77.00` (**+10.33**), Total `66.83 -> 92.00` (**+25.17**), **3:0:0** sweep (`0/3 -> 3/3` PASS), `3/3` swap consistency, `3/3` Session Replay integrity, `0` VETO, `0` `ATTRIBUTION_SUSPECT` (cleared from v2.2.0 `OOD-03`).
- **Cloudflare Pages `_routes.json` Static-Bypass Hardening**: Added deterministic `_routes.json` generation routing only dynamic endpoints (`/mcp`, `/mcp/*`, `/v/*`, `/api/*`) to the edge Worker while serving all static HTML/CSS/JS/JSON directly from Cloudflare CDN at zero Worker invocations.

## [2.2.0] - 2026-12-03

### Zero-Overfitting Pure-Thought Architecture, 101K Grand-Slam Base & Dual-Set Blind Eval
- **101K Full-Academy Parity Baseline**: Synchronized server metadata, `veriscope://stats/live`, manifests (`package.json`, `pyproject.toml`, `server.json`, `glama.json`, `smithery.yaml`), and documentation to **24/24 disciplines >= 2,500 treatises** (**101,074 canonical treatises**, **943,097 dual-track bibliographies**, **218,890 physical canon editions**, **67,095 indexed files / 50,817 distinct 256-bit SHA-256 hashes**, and **1,728 sanitized rare editions**).
- **Pure-Thought Kernel Purification & Generalization**: Removed all static benchmark shortcuts in favor of pure abstract domain routing, bilingual morphological segmentation, metaphysical-cliche guards, session-level deterministic `dist==1` handle repair, and live retrieval from the 101K primary index (`test_06_zero_eval_leakage_in_source` verified).
- **Madhyamaka Eval v2.2 Dual-Set Blind Benchmarks (`MiniMax-M3` + `google/gemini-3.8-flash`)**:
  - **Full-20 Official Benchmark (`run_20261203_205914`, zero source edits)**: Pure Thought `66.25 -> 68.67` (**+2.42**), Total `69.03 -> 83.28` (**+14.25**), Win/Tie/Loss **18:1:1** (`2/20 -> 12/20` PASS, gate `Total >= 80.0` & `PT >= 68.0`), **90.0%** (`18/20`) bidirectional swap consistency, **20/20** Session Replay verification, **0 VETO**, **1 Track B `SURFACE_EASTERN_LABEL`** (`E-16` Pass 1 `-6.0` / mean `-3.00`, plus Track A `1` on `E-08`), with transparent disclosure of Track A's single win (`E-16 = 66.00`, Buddhist Madhyamaka axis `75.25 -> 72.25`).
  - **Unseen OOD-3 Generalization (`run_20261203_203330`)**: Pure Thought `65.67 -> 76.33` (**+10.67**), Total `70.33 -> 89.67` (**+19.33**), **3:0:0** sweep (`0/3 -> 3/3` PASS), `3/3` swap consistency, `3/3` Session Replay integrity, `0` VETO.
- **Official MCP Registry Schema & CI Alignment**: Hardened `server.json` (`description <= 100` chars) and workflow preflight parity checks to eliminate Registry `422` errors.

## [2.1.0] - 2026-12-02

### 100K Academic Milestone Base, Pre-Release Hardening & Eval v2.1 Verification
- **100,152-Treatise Milestone Synchronization**: Synchronized all server instructions, baseline stats (`veriscope://stats/live`), manifests (`package.json`, `pyproject.toml`, `server.json`, `glama.json`, `smithery.yaml`), and documentation to **24 disciplines / 100,152 canonical treatises / 937,083 dual-track bibliographies / 216,155 physical canon editions**.
- **Full-Database Static Review & Physical Integrity Baseline**: Passed the 100K full-archive review baseline (`cyclopedia_review_validator.py`, `health_score=90.62`, up from `90.06` at 93K) with `0` regressions on `MOJIBAKE_CHAR`, `EMOJI_4BYTE`, `BAD_CANON_SHA256`, `HTML_ENTITY_RESIDUAL`, and `HEADWORD_ZH_BOOK_TITLE_WRAP`, plus `49/49` on-disk physical SHA-256 spot-check matches (`0` mismatches).
- **Madhyamaka Eval v2.1 100K Full Benchmark (`run_20261202_122203`)**: Re-evaluated all 20 cross-civilizational questions on the 100K index using identical base model (`MiniMax-M3.1-Flash`) and strict fail-fast heterogeneous strong judging (`google/gemini-3.8-flash`, `temperature=0.0`): achieved **85.0%** (`17/20`) bidirectional positional consistency, **20/20** Session Replay hash-chain verification, **+0.23** pure-thought gain (`66.47 -> 66.70`), **+2.67** total score gain (`70.03 -> 72.70`), and `14:1:5` win/tie/loss with transparent disclosure of both zero-tolerance `VETO_FABRICATED_CITATION` losses (`E-11` and `E-13 = 0.00`).
- **Offline Package Hygiene**: Purged residual legacy library-size estimates across bundled pieces catalogs and integration templates while preserving zero-drift `golden_sandbox_50.json` (`186,160` bytes) and Ed25519 root trust anchor parity.

## [2.0.0] - 2026-11-27

### Remote MCP, Dual Surface (Frontdoor-3 + Full-10), Epistemic Compiler & Session Replay
- **Zero-CLI Hosted Remote MCP (`https://veriscope.cc/mcp`) & Public Verification Links (`/v/*`)**: Launched Streamable HTTP Remote MCP on Cloudflare Pages exposing a clean 3-tool frontdoor surface (`veriscope_research`, `veriscope_verify_citation`, `veriscope_compile_doc`) with `InitializeResult.instructions`, no-login web checker (`/verify`), zero-CLI guides (`/connect/claude`, `/connect/chatgpt`), and public verification pages (`/v/*`) hardened against unsigned stateless badge spoofing.
- **Claude Skill v0.1 & Writer Prompts Pack**: Bundled `skills/veriscope-grounded-writing-skill-v0.1.zip` and `integrations/writing-prompts-pack.md` for Claude/ChatGPT long-form writers.
- **10-Tool Elite Matrix with Standard `annotations`**: Converged local stdio tools (`surface=full`) to 10 high-cohesion operators (`veriscope_discover_concepts`, `veriscope_inspect_topography`, `veriscope_locate_evidence`, `veriscope_verify_attestation`, `veriscope_probe_radar`, `veriscope_epistemic_mri`, `veriscope_collide_axioms`, `veriscope_refract_prism`, `veriscope_origami_symposium`, `veriscope_compile_grounded_doc`) with full `readOnlyHint`/`destructiveHint`/`idempotentHint`/`openWorldHint` annotations and `structuredContent` output. Preserved 100% backward-compatible aliasing for `veriscope_audit_citations`, `veriscope_citation_audit`, and `veriscope_resolve_citations`.
- **MCP 2.0 `veriscope://` Resources & Thinking Prompts**: Added `resources/list`, `resources/templates/list`, `resources/read` (`veriscope://charter/seven-axes`, `veriscope://stats/live`, `veriscope://disciplines/catalog`, `veriscope://entry/{entry_id}`, `veriscope://replay/{session_id}`) and `prompts/list`, `prompts/get` (`meso_dialectic_audit`, `paper_preflight_pipeline`, `reverse_book_workbench`) aligned with Academy Charter v1.2 and *Casting the Rule* v1.0.
- **Deterministic Epistemic Handle Compiler (`veriscope_compile_grounded_doc`)**: Compiles `[[VS:<entry_id>]]` handles and `entry_ids` (max 50 per call), rejects fabricated handles (`INVALID_ENTRY_REJECTED`), formats `markdown`/`mla`/`chicago`/`bibtex` bibliographies deduplicated by `canon_sha256`, audits quoted excerpts, and computes canonical `doc_sha256` seals.
- **Public Session Replay Showcase & Eval v2.1 Documentation**: Added offline static replay showcase [`showcase/showcase_replay_001_algorithmic_cage.html`](showcase/showcase_replay_001_algorithmic_cage.html) (`vsk_sess_showcase_001_algorithmic_cage`) and updated `README.md` / `README_ZH.md` / `glama.json` / `client_configs.example.json` to **24 disciplines / 93,000+ treatises / 880,000+ dual-track bibliographies / 212,000+ verified physical canons**.
- **Phase A/B Security Hardening**: Enforced `SECURITY_AUTH_IN_ARGS_FORBIDDEN` (forbidding credentials in tool arguments), `AUTH_REQUIRED_FOR_PAID_OR_ONLINE_MODE`, `<=50` batch limit (`BATCH_LIMIT_EXCEEDED`), and `QuoteGatekeeper` / `citation_checker` pronoun & non-author prefix hardening across both Node.js and Python runtimes.

## [1.1.11] - 2026-11-14

### Atomic Supply Chain Provenance & Immutability Closure
- **Single Atomic Release Commit**: Synchronized git tag, npm registry `gitHead`, and sovereign attestation `git_commit` into a unified, zero-drift atomic commit.
- **Source Tree Verification**: Verified 13/13 package files byte-identical between npm distribution and git tag checkout with zero file drift.
- **Release Material Hardening**: Published immutable release assets (`VERISCOPE_RELEASE_ATTESTATION_1.1.11.json`, `veriscope-keys.json`, `verify_1.1.11.py`) with Ed25519 root trust anchor signatures.

## [1.1.10] - 2026-11-14

### Tool Schema & Runtime Output Precision Alignment
- **Runtime JSON Schema Precision**: Completely synchronized tool Returns documentation across `bin/index.js`, `glama.json`, and runtime responses. Replaced misnomers ("64-bit SHA-256" -> "256-bit SHA-256 (64 hex characters)", "physical volume" -> "canonical digital archive editions", removed "constant-time").
- **Anti-Bypass Error Precedence**: Enforced upfront format inspection in `veriscope_verify_attestation` for queries with `concept_id` / `canon_sha256`. Malformed or non-canonical payloads immediately trigger `MALFORMED_ATTESTATION` prior to cryptographic signature evaluation, preventing any verification short-circuiting.
- **Server Version Synchronization**: Aligned MCP initialization `serverInfo.version` and client `User-Agent` headers to `1.1.10`.
- **Security & Attestation Scope Disclosure**: Added dedicated cryptographic attestation scope, nonce semantics, and replay boundary disclosures to `SECURITY.md`.

## [1.1.9] - 2026-11-13

### Glama TDQS 5.0 Alignment & Protocol Governance
- **Glama TDQS 5.0 Tier-A Certification (4.7/5)**: Aligned all MCP tool definitions with Glama's official 5.0 rubric, implementing structured returns, detailed error semantics, and clean parameter schemas.
- **Verb-Noun Canonical Tool Naming**: Promoted `veriscope_audit_citations` as the canonical tool declaration while maintaining backward-compatible transparent aliasing for `veriscope_citation_audit`.
- **Cryptographic Release Attestation (RFC 8785 / JCS)**: Formally transitioned release attestation manifests (`VERISCOPE_RELEASE_ATTESTATION_1.1.9.json`) to strict RFC 8785 JSON Canonicalization Scheme (JCS) for cross-platform deterministic hashing and Ed25519 signature verification.
- **Supply Chain LF Line-Ending Normalization**: Enforced `.gitattributes` (`* text=auto eol=lf`) to permanently prevent platform-dependent CRLF vs LF tarball byte divergence during npm packaging.

## [1.1.8] - 2026-11-13

### Manifest & Ecosystem Registry Alignment
- **Glama Tool Registry Alignment**: Updated `glama.json` and `server.json` metadata to match Glama Server Manifest v1 specifications.
- **Tool Description Refinement**: Enhanced tool descriptions with comprehensive input/output semantics and operational boundary constraints.

## [1.1.7] - 2026-11-13

### Security & Protocol Engineering
- **N-3 Protocol Alignment & Payload Parsing Fix**: Corrected protocol array slicing when validating `v2` receipts (`VERISCOPE_ATTESTATION:v2:<key_id>:<concept_id>:<canon_sha256>:<doc_sha256>:<slice_sha16>:<timestamp>`). Resolves the critical offset bug where `parts[1]` was compared against `concept_id`, causing 50/50 authentic sandbox receipts to return `PAYLOAD_MISMATCH`. Parameter-bound attestation verification now succeeds 50/50.
- **N-3 Anti-Bypass Guard**: Enforced strict validation requiring that any verification call supplying `concept_id` or `canon_sha256` must accompany a canonical `VERISCOPE_ATTESTATION:` structured payload. Non-conforming arbitrary signed messages are strictly rejected with `MALFORMED_ATTESTATION`.
- **Path A Public Key Cleanliness**: Removed `public_key` field from Path A (`local_hash_lookup`) return dictionary, eliminating confusion between symmetric database hash matching and asymmetric digital signatures.
- **Gateway Transport Security**: Enforced HTTPS for remote gateway connections (`url.protocol === 'https:'`) to protect Bearer tokens from plaintext transport leakage.
- **Runtime Typo Fix**: Corrected JavaScript method call `cid.lower()` to `cid.toLowerCase()` in `bin/index.js`, preventing runtime `TypeError`.

### Citation Audit Engine Hardening
- **Author Normalization & Chinese Pronoun Handling**: Extended `cleanAuthorName` / `clean_au` with greedy prefix stripping (`as noted by`, `according to`, `written by`, `as stated by`) and Chinese pronoun filtering (`他`, `她`, `他们`, `该作者`, etc.), eliminating false-positive `ATTRIBUTION_SUSPECT` warnings.
- **Reverse Proposition Defense**: `EXACT_MATCH` (0.99) now strictly requires quotation marks with verbatim excerpt substring of length >= 15; general unquoted citations are labeled as `SUPPORTS` (0.85).
- **Fail-Open Remediation**: When 0 citations are detected, returns `verdict: "NO_CITATIONS_FOUND"` and `citation_health_score: null` instead of falsely returning 100% health.
- **Clean Academic Fallbacks**: Replaced commercial teaser pricing prompts in open-source fallback handlers with clean scholarly notifications.

### Distribution & Supply Chain Alignment
- **Ed25519 SPKI Encoding Fix**: Corrected SPKI Base64 representation in `.well-known/veriscope-keys.json` to `MCowBQYDK2VwAyEAvlXZhdcl7DZZSzLtnYEib824vhKm2gL73yMcOqOPH5M=`, establishing mathematical consistency with public key hex `be55d985d7...`.
- **Tarball Testability**: Included `"test"` in `package.json`'s `"files"` array, enabling `npm test` to run out of the box inside unpacked npm tarballs.
- **Manifest Synchronization**: Aligned version numbers to `1.1.7` across `package.json`, `server.json`, `glama.json`, `smithery.yaml`, `pyproject.toml`, `cli.py`, and `__init__.py`.
- **Glama Tool Registry**: Added missing `veriscope_citation_audit` tool declaration in `glama.json`.

## [1.1.6] - 2026-11-13

### Security & Architecture Hardening
- **N-3 (Attestation Payload Binding)**: `veriscope_verify_attestation` now inspects the structured payload of `signed_message`. Embedded fields (`concept_id`, `canon_sha256`, `slice_hash`, `timestamp`) are parsed and validated against caller arguments, preventing cross-concept attestation reuse (`PAYLOAD_MISMATCH`).
- **N-5 (Library Import Isolation)**: Wrapped server stdio execution in `if (require.main === module)` to prevent unprompted stream interception when `bin/index.js` is imported as an npm library or unit test subject.
- **S-2 & S-4 Semantic Refinements**: Introduced `verification_level: "HASH_ONLY" | "SIGNATURE_VERIFIED"` and explicit `is_hash_match` / `hash_matched` flags per auditor recommendations.

### Citation Audit Engine Enhancements
- **N-2 (Substring Attribution Disambiguation)**: Introduced `GENERIC_STOPWORDS` protection and token-level phrase matching, preventing generic terms like "Capital" from erroneously binding to secondary sociology concepts when referencing classical works.
- **N-4 (Author Extraction Normalization)**: Extended author name cleaning regex to strip trailing verbs and prepositions (`argues in`, `noted by`, `according to`), and added standard APA citation pattern support (`Author, A. (Year). Title.`).
- **Sandbox Hash Physical Verification**: Refreshed Golden Sandbox 50 SHA-256 hashes against actual physical files in the sovereign catalog repository, removing lingering test mock entries.

## [1.1.5] - 2026-11-12

### Security & Cryptographic Fixes
- **S-4 (High Severity Key Substitution)**: `veriscope_verify_attestation` now enforces strict public key authorization. Caller-supplied public keys that do not match the official VeriScope public key (`be55d985d7...`) are rejected with `verification_status: "ISSUER_UNTRUSTED"` and `is_cryptographically_verified: false`.
- **S-2 (Crypto Flag Accuracy)**: Path A local database hash lookup now returns `is_cryptographically_verified: false` to distinguish database lookups from asymmetric Ed25519 digital signatures.

### Citation Audit Engine Enhancements
- **T-1 (Author Whitespace Preservation)**: Fixed regular expression in `cleanAuthorName` / `clean_au` which previously stripped spaces inside western author names (e.g., turning "John Rawls" into "JohnRawls").
- **A-1 (State Splitting & Unindexed Literature)**: Split `UNINDEXED_OR_HALLUCINATED` into `UNINDEXED`. Unindexed works (e.g. 费孝通《乡土中国》) are marked as `UNINDEXED` (馆藏未收录) rather than false-positive AI hallucinations.
- **A-2 (Honest Semantic Attribution Labeling)**: Renamed `SUPPORTS` description to `[PASS] 权威正典出处吻合（著录与篇章坐标确证，命题语义待研读）` and clarified in notes that semantic proposition verification requires deep reading.
- **A-3 (Expanded English Citation Regex)**: Added support for APA/Chicago-style English citations such as `Kant, Critique of Pure Reason (1781)` and `As Author argues in "Title"`.

### Testing & Quality
- `test/test_citation_audit.js` now directly imports the published `bin/index.js` module instead of standalone helper duplicates.
- Added comprehensive regression tests in `test/test_security_audit.js` and `tests/test_citation_audit.py` for S-4, S-2, T-1, and A-1.
- Synchronized concept counts across all notices.

## [1.1.4] - 2026-11-12
- Added `veriscope_citation_audit` tool with offline golden sandbox verification.
- Implemented dialectical qualification (`QUALIFIES`) and attribution mismatch (`ATTRIBUTION_SUSPECT`) detection.

## [1.1.3] - 2026-11-12
- Fixed S-1: Enforced native Ed25519 cryptographic curve point verification in Node.js.
- Fixed S-2: Explicitly labeled Path A as `local_hash_lookup` / `SHA-256`.
- Fixed S-3: Enforced hard block in Python when `cryptography` dependency is absent.
- Purged JEL classification codes and duplicate templates from `golden_sandbox_50.json`.
