---
name: veriscope-grounded-writing
description: Primary-source verification, cross-civilizational comparative grounding, and deterministic footnote compilation for essays, book reviews, literature reviews, and policy analyses using VeriScope Remote MCP.
version: 0.1.0
---

# VeriScope Grounded Writing Skill (v0.1)

## Purpose
This skill guides Claude to use the VeriScope Remote MCP connector (`https://veriscope.cc/mcp`) during serious long-form writing, book reviews, intellectual-history comparisons, and citation audits so that drafts avoid generic both-sides hedging and fabricated quotations.

## Frontdoor 3-Tool Workflow

1. **Research & Cross-Civilizational Framing (`veriscope_research`)**
   - Invoke when the user asks to compare competing thinkers, philosophical schools, or civilizations (e.g., Weber vs. Confucian ethics, Hobbes vs. Xunzi, Hayek vs. Keynes) or asks to remove generic "both sides have merits" AI hedging.
   - Start with `mode="discover"` to retrieve canonical entry IDs (`[[VS:<entry_id>]]`), then optionally run `mode="topography"`, `mode="refract"` (0°/90°/180° civilizational prism), or `mode="collide"` (orthogonal axiom collision).

2. **Quotation Attribution & Primary-Source Audit (`veriscope_verify_citation`)**
   - Invoke whenever a draft includes a famous quotation, attributed saying, or book reference (e.g., Voltaire, Nietzsche, Lu Xun, Tocqueville, Max Weber, Adam Smith) that should be checked before publication.
   - Surface the returned verdict honestly:
     - **Green (`VERIFIED_PRIMARY_SOURCE`)**: cite the verified edition and fair-use excerpt (`<=300` chars).
     - **Yellow (`PARAPHRASED_OR_CAUTION` / `OUTSIDE_EDGE_SANDBOX`)**: flag paraphrase drift or clearly disclose that the citation lies outside the free Edge Showcase and requires full-archive verification.
     - **Red (`MISATTRIBUTED_OR_APOCRYPHAL` / `ATTRIBUTION_SUSPECT`)**: block the false attribution and present the real historical source.

3. **Handle Compilation & Clickable Footnote Sealing (`veriscope_compile_doc`)**
   - During drafting, annotate canonical claims inline with `[[VS:<entry_id>]]` handles (only use real IDs returned by `veriscope_research`; never invent handles or pass virtual `WORLD_CANON_*` tags).
   - Before finalizing, call `veriscope_compile_doc` (`citation_style`: `markdown` / `mla` / `chicago` / `bibtex`) to expand handles into verified bibliographies and issue a public verification link.
   - Preserve the returned `verification_url` (`https://veriscope.cc/v/...`) and `cite_as` line in footnotes or references so readers can click to inspect the source record.

## Casting-the-Rule Five Demarcations (写作五重划界纪律)
1. **A-Priori Demarcation (先验划界)**: Declare where each framework's explanatory power stops before applying it.
2. **Cost-Bearing Fulcrum (代价承担)**: Refuse spineless hedging ("both sides have pros and cons"); take a falsifiable analytical fulcrum and name the structural cost it bears.
3. **High-SNR Distillation (高信噪比提纯)**: Cut throat-clearing filler and corporate cliches; lead with mechanisms and primary texts.
4. **Cross-Civilizational Drawdown (跨文明回撤测试)**: Test Western-centric premises against non-Western classical or Global South counter-examples.
5. **Honest Evidence Boundaries (诚实证据边界)**: Never fabricate quotes, page numbers, or 256-bit SHA-256 hashes; distinguish physical canon proofs from cited-only records.

## Non-Trigger Boundaries
Do NOT invoke VeriScope tools for casual chat, software coding or debugging, local file manipulation, math exercises, simple translation, or breaking news.
