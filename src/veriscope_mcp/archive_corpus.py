"""VeriScope v3.1.0 Archive Verification Corpus Module (Python, zero-dependency).

Serves 36 published episodes, 375 unique specimen cards, 32 forensic errata records,
and 195 PD-Old / PD-USGov / CC0 L1 primary quotes. Zero L2 copyrighted excerpts.
"""

from __future__ import annotations

import json
import random
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

RO_ANN: Dict[str, bool] = {
    "readOnlyHint": True,
    "destructiveHint": False,
    "idempotentHint": True,
    "openWorldHint": False,
}

ARCHIVE_TOOLS: List[Dict[str, Any]] = [
    {
        "name": "verify_historical_claim",
        "description": "Verifies a historical quotation, patent number, statistic, or popular anecdote against VeriScope's 32 forensic errata records (A-D) and 195 public-domain/official L1 primary-source quotes. Read-only, zero-token, deterministic.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "claim": {"type": "string", "description": "Claim, quote, patent ID, or myth to verify."},
                "category": {"type": "string", "enum": ["all", "A", "B", "C", "D"], "default": "all"},
                "limit": {"type": "integer", "minimum": 1, "maximum": 10, "default": 5},
            },
            "required": ["claim"],
        },
        "annotations": dict(RO_ANN),
    },
    {
        "name": "search_veriscope_archive",
        "description": "Unified case-insensitive keyword search across 36 published episodes, 375 specimen cards, 32 forensic errata records, and 195 PD L1 primary quotes. Returns truncated snippets (<=240 chars) with canonical URLs. Read-only.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "Search keyword in Chinese or English."},
                "scope": {"type": "string", "enum": ["all", "episodes", "specimens", "errata", "quotes"], "default": "all"},
                "series": {"type": "string", "enum": ["all", "铁与图", "药与尺"], "default": "all"},
                "limit": {"type": "integer", "minimum": 1, "maximum": 20, "default": 10},
            },
            "required": ["query"],
        },
        "annotations": dict(RO_ANN),
    },
    {
        "name": "get_primary_source_quote",
        "description": "Retrieves verified public-domain or federal official L1 primary-source quotes by quote_id, episode_code, or keyword query. Never returns copyrighted L2 book excerpts. Read-only.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "quote_id": {"type": "string", "description": "Exact L1 quote ID."},
                "episode_code": {"type": "string", "description": "Episode code filter (e.g. D2S3E06)."},
                "query": {"type": "string", "description": "Optional keyword filter."},
                "limit": {"type": "integer", "minimum": 1, "maximum": 10, "default": 5},
            },
            "required": [],
        },
        "annotations": dict(RO_ANN),
    },
    {
        "name": "get_specimen_card",
        "description": "Fetches metadata card and SHA-256 fingerprint for one of 375 unique specimen cards by specimen_id, or draws one by room/track. Handles typographic-only card S02-48 (has_cover=false). Read-only.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "specimen_id": {"type": "string", "description": "Exact specimen ID."},
                "room": {"type": "string", "enum": ["s01", "s02", "s03", "d2s1", "d2s2", "d2s3"]},
                "track": {"type": "string", "enum": ["echo", "drift", "contra"]},
                "random": {"type": "boolean", "default": False},
            },
            "required": [],
        },
        "annotations": dict(RO_ANN),
    },
    {
        "name": "get_archive_manifest",
        "description": "Returns disk-verified VeriScope archive counts (36 episodes, 6 halls, 375 specimens, 32 errata, 195 L1 quotes), canonical URLs, and optional 36-episode compact index. Read-only.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "include_episodes": {"type": "boolean", "default": False},
            },
            "required": [],
        },
        "annotations": dict(RO_ANN),
    },
]

ARCHIVE_TOOL_NAMES = {t["name"] for t in ARCHIVE_TOOLS}

ARCHIVE_RESOURCES: List[Dict[str, str]] = [
    {
        "uri": "veriscope://manifest",
        "name": "VeriScope v3.1.0 Archive Manifest",
        "description": "Disk-verified counts, license policy, and canonical URLs across 36 episodes, 6 halls, 375 specimens, 32 errata, and 195 L1 quotes.",
        "mimeType": "application/json",
    },
    {
        "uri": "veriscope://errata/catalog",
        "name": "VeriScope Forensic Errata Catalog (32 Cases)",
        "description": "Complete read-only catalog of 32 eye-verified forensic errata records (categories A-D) with SHA-256 prefixes and canonical URLs.",
        "mimeType": "application/json",
    },
    {
        "uri": "veriscope://specimens/summary",
        "name": "VeriScope 375 Specimens Summary",
        "description": "Distribution of 375 specimens across 6 rooms and 3 tracks, plus 12 anchor works and S02-48 typographic-card disclosure.",
        "mimeType": "application/json",
    },
]

_CORPUS: Optional[Dict[str, Any]] = None
_TOK_RE = re.compile(r"[,.;:!?()\"'“”‘’《》【】\[\]/\\]")
_COMP_RE = re.compile(r"[\s,.\-]+")


def load_archive_corpus() -> Dict[str, Any]:
    global _CORPUS
    if _CORPUS is not None:
        return _CORPUS
    here = Path(__file__).resolve().parent
    for cand in (
        here / "veriscope_mcp_corpus_v310.json",
        here.parent.parent / "veriscope_mcp_corpus_v310.json",
    ):
        if cand.exists():
            _CORPUS = json.loads(cand.read_text(encoding="utf-8"))
            return _CORPUS
    _CORPUS = {"manifest": {"totals": {}, "canonical_endpoints": {}}, "episodes": [], "specimens": [], "errata": [], "primary_quotes": []}
    return _CORPUS


def _trunc(s: Any, max_len: int = 240) -> str:
    txt = str(s or "").strip()
    return (txt[: max_len - 1] + "…") if len(txt) > max_len else txt


def _tokenize(q: str) -> List[str]:
    return [w for w in _TOK_RE.sub(" ", str(q or "").lower()).split() if len(w) >= 2]


def _score_match(hay: str, q_lower: str, tokens: List[str]) -> int:
    if not q_lower:
        return 0
    score = 100 if q_lower in hay else 0
    for tok in tokens:
        if tok in hay:
            score += 12 if len(tok) >= 4 else 6
    cq = _COMP_RE.sub("", q_lower)
    ch = _COMP_RE.sub("", hay)
    if len(cq) >= 5 and cq in ch:
        score += 60
    return score


def verify_historical_claim(args: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    a = args or {}
    corpus = load_archive_corpus()
    claim = str(a.get("claim") or "").strip()
    if not claim:
        return {"status": "error", "error": "MISSING_CLAIM", "message": "claim is required"}
    category = str(a.get("category") or "all").strip()
    limit = max(1, min(int(a.get("limit") or 5), 10))
    ql = claim.lower()
    tokens = _tokenize(claim)

    err_hits = []
    for e in corpus.get("errata", []):
        if category != "all" and e.get("category") != category:
            continue
        hay = " ".join(str(e.get(k) or "") for k in ("errata_id", "episode_code", "year", "headline", "myth_or_error", "forensic_finding", "source_citation")).lower()
        sc = _score_match(hay, ql, tokens)
        if sc >= 18:
            err_hits.append((sc, e))
    err_hits.sort(key=lambda x: x[0], reverse=True)

    l1_hits = []
    for q in corpus.get("primary_quotes", []):
        hay = " ".join(str(q.get(k) or "") for k in ("quote_id", "episode_code", "year", "author_or_source", "citation", "original_text", "translation_zh", "forensic_note")).lower()
        sc = _score_match(hay, ql, tokens)
        if sc >= 24:
            l1_hits.append((sc, q))
    l1_hits.sort(key=lambda x: x[0], reverse=True)

    if err_hits:
        matches = [
            {
                "errata_id": e["errata_id"],
                "category": e["category"],
                "category_zh": e["category_zh"],
                "episode_code": e["episode_code"],
                "year": e["year"],
                "headline": e["headline"],
                "myth_or_error": _trunc(e["myth_or_error"], 400),
                "forensic_finding": _trunc(e["forensic_finding"], 500),
                "citation": e["source_citation"],
                "sha256_prefix": e.get("sha256_prefix"),
                "license": "Copyright Gate Audit" if e["category"] == "D" else "PD-Old / PD-USGov Verified",
                "canonical_url": e["canonical_errata_url"],
                "episode_url": e["canonical_episode_url"],
            }
            for _, e in err_hits[:limit]
        ]
        return {
            "status": "debunked_or_corrected",
            "claim": claim,
            "matched_count": len(matches),
            "matches": matches,
            "supporting_l1_count": len(l1_hits),
            "canonical_url": matches[0]["canonical_url"],
        }
    if l1_hits:
        matches = [
            {
                "quote_id": q["quote_id"],
                "episode_code": q["episode_code"],
                "year": q["year"],
                "author_or_source": q["author_or_source"],
                "citation": q["citation"],
                "license": q["license"],
                "is_verbatim_quote": bool(q.get("is_verbatim_quote")),
                "original_text": _trunc(q.get("original_text"), 400),
                "translation_zh": _trunc(q.get("translation_zh"), 300),
                "forensic_note": _trunc(q.get("forensic_note"), 300),
                "canonical_url": q["canonical_episode_url"],
                "source_url": q.get("source_url") or "",
            }
            for _, q in l1_hits[:limit]
        ]
        return {
            "status": "verified_with_primary_source",
            "claim": claim,
            "matched_count": len(matches),
            "matches": matches,
            "canonical_url": matches[0]["canonical_url"],
        }
    return {
        "status": "not_found_in_archive",
        "claim": claim,
        "matched_count": 0,
        "matches": [],
        "canonical_url": "https://veriscope.cc/errata/",
    }


def search_veriscope_archive(args: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    a = args or {}
    corpus = load_archive_corpus()
    query = str(a.get("query") or "").strip()
    if not query:
        return {"status": "error", "error": "MISSING_QUERY", "message": "query is required"}
    scope = str(a.get("scope") or "all").lower()
    series = str(a.get("series") or "all")
    limit = max(1, min(int(a.get("limit") or 10), 20))
    ql = query.lower()
    tokens = _tokenize(query)
    scored: List[tuple] = []

    if scope in ("all", "episodes"):
        for ep in corpus.get("episodes", []):
            if series != "all" and ep.get("series") != series:
                continue
            hay = " ".join(str(ep.get(k) or "") for k in ("episode_code", "series", "season", "genre", "title", "years")).lower()
            sc = _score_match(hay, ql, tokens)
            if sc > 0:
                scored.append((sc, {"type": "episode", "id": ep["episode_code"], "title": ep["title"], "snippet": _trunc(f"{ep['series']} · {ep['season']} · {ep['years']} · {ep['genre']} · {ep['deployed_plate_count']} 图版", 240), "canonical_url": ep["canonical_url"], "series": ep["series"]}))
    if scope in ("all", "specimens"):
        for sp in corpus.get("specimens", []):
            if series != "all" and sp.get("series") != series:
                continue
            hay = " ".join(str(sp.get(k) or "") for k in ("id", "room", "title", "work", "author", "discLabel", "gloss", "digest")).lower()
            sc = _score_match(hay, ql, tokens)
            if sc > 0:
                if str(sp.get("id") or "").lower() == ql:
                    sc += 200
                scored.append((sc, {"type": "specimen", "id": sp["id"], "title": sp["title"], "snippet": _trunc(f"{sp['work']} · {sp['author']} — {sp.get('digest') or sp.get('gloss') or ''}", 240), "canonical_url": sp["canonical_room_url"], "episode_url": sp["canonical_episode_url"], "series": sp["series"], "fp": sp.get("fp", ""), "has_cover": bool(sp.get("has_cover"))}))
    if scope in ("all", "errata"):
        for e in corpus.get("errata", []):
            if series != "all" and e.get("series") != series:
                continue
            hay = " ".join(str(e.get(k) or "") for k in ("errata_id", "episode_code", "year", "headline", "myth_or_error", "forensic_finding", "source_citation")).lower()
            sc = _score_match(hay, ql, tokens)
            if sc > 0:
                scored.append((sc, {"type": "errata", "id": e["errata_id"], "title": e["headline"], "snippet": _trunc(e["forensic_finding"], 240), "canonical_url": e["canonical_errata_url"], "series": e["series"], "sha256_prefix": e.get("sha256_prefix")}))
    if scope in ("all", "quotes"):
        for q in corpus.get("primary_quotes", []):
            hay = " ".join(str(q.get(k) or "") for k in ("quote_id", "episode_code", "author_or_source", "citation", "original_text", "translation_zh")).lower()
            sc = _score_match(hay, ql, tokens)
            if sc > 0:
                scored.append((sc, {"type": "quote", "id": q["quote_id"], "title": q["author_or_source"], "snippet": _trunc(q.get("translation_zh") or q.get("original_text"), 240), "canonical_url": q["canonical_episode_url"], "citation": q["citation"], "license": q["license"]}))

    scored.sort(key=lambda x: x[0], reverse=True)
    results = [x[1] for x in scored[:limit]]
    return {"status": "ok", "query": query, "scope": scope, "series": series, "total_matched": len(scored), "returned": len(results), "results": results}


def get_primary_source_quote(args: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    a = args or {}
    corpus = load_archive_corpus()
    qid = str(a.get("quote_id") or "").strip().lower()
    ep = str(a.get("episode_code") or "").strip().upper()
    query = str(a.get("query") or "").strip().lower()
    limit = max(1, min(int(a.get("limit") or 5), 10))
    tokens = _tokenize(query)

    pool = list(corpus.get("primary_quotes", []))
    if qid:
        pool = [x for x in pool if str(x.get("quote_id") or "").lower() == qid]
    if ep:
        pool = [x for x in pool if str(x.get("episode_code") or "").upper() == ep]
    if query:
        scored = [
            (sc, x)
            for x in pool
            if (sc := _score_match(" ".join(str(x.get(k) or "") for k in ("quote_id", "author_or_source", "citation", "original_text", "translation_zh", "forensic_note")).lower(), query, tokens)) > 0
        ]
        scored.sort(key=lambda t: t[0], reverse=True)
        pool = [x for _, x in scored]
    sliced = pool[:limit]
    return {
        "status": "ok" if sliced else "not_found",
        "policy": "PD-Old / PD-USGov / CC0 L1 primary sources only (zero L2 copyrighted excerpts)",
        "total_matched": len(pool),
        "returned": len(sliced),
        "quotes": sliced,
    }


def get_specimen_card(args: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    a = args or {}
    corpus = load_archive_corpus()
    sid = str(a.get("specimen_id") or "").strip().lower()
    room = str(a.get("room") or "").strip().lower()
    track = str(a.get("track") or "").strip().lower()
    is_rand = bool(a.get("random"))
    all_sp = corpus.get("specimens", [])
    card = None
    if sid:
        card = next((s for s in all_sp if str(s.get("id") or "").lower() == sid), None)
    else:
        pool = [s for s in all_sp if (not room or s.get("room") == room) and (not track or s.get("trackKey") == track)]
        if pool:
            card = random.choice(pool) if is_rand else pool[0]
    if not card:
        return {"status": "not_found", "specimen_id": a.get("specimen_id"), "card": None}
    return {"status": "ok", "card": card}


def get_archive_manifest(args: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    a = args or {}
    corpus = load_archive_corpus()
    out: Dict[str, Any] = {
        "status": "ok",
        "version": "3.1.0",
        **corpus.get("manifest", {}),
        "counts": {
            "episodes_count": len(corpus.get("episodes", [])),
            "specimens_count": len(corpus.get("specimens", [])),
            "errata_count": len(corpus.get("errata", [])),
            "primary_quotes_count": len(corpus.get("primary_quotes", [])),
        },
    }
    if a.get("include_episodes"):
        out["episodes"] = [
            {
                "code": ep["episode_code"],
                "series": ep["series"],
                "season": ep["season"],
                "genre": ep["genre"],
                "title": ep["title"],
                "years": ep["years"],
                "url": ep["canonical_url"],
                "errata_ids": ep["errata_ids"],
            }
            for ep in corpus.get("episodes", [])
        ]
    return out


def read_archive_resource(uri: str) -> Optional[Dict[str, Any]]:
    corpus = load_archive_corpus()
    if uri == "veriscope://manifest":
        return get_archive_manifest({"include_episodes": False})
    if uri == "veriscope://errata/catalog":
        return {
            "total": len(corpus.get("errata", [])),
            "canonical_url": "https://veriscope.cc/errata/",
            "items": [
                {
                    "errata_id": e["errata_id"],
                    "category": e["category"],
                    "episode_code": e["episode_code"],
                    "year": e["year"],
                    "headline": e["headline"],
                    "sha256_prefix": e.get("sha256_prefix"),
                    "canonical_url": e["canonical_errata_url"],
                }
                for e in corpus.get("errata", [])
            ],
        }
    if uri == "veriscope://specimens/summary":
        by_room: Dict[str, int] = {}
        by_track: Dict[str, int] = {}
        anchors = []
        for s in corpus.get("specimens", []):
            rm = s["room"]
            tk = s["trackKey"]
            by_room[rm] = by_room.get(rm, 0) + 1
            by_track[tk] = by_track.get(tk, 0) + 1
            if s.get("isAnchor"):
                anchors.append({"id": s["id"], "room": rm, "title": s["title"], "work": s["work"]})
        return {
            "total": len(corpus.get("specimens", [])),
            "by_room": by_room,
            "by_track": by_track,
            "typographic_only_cards": ["S02-48"],
            "anchors_count": len(anchors),
            "anchors": anchors,
            "hub_url": "https://veriscope.cc/specimens/",
            "index_json_url": "https://veriscope.cc/specimens/specimens_index.json",
        }
    return None


def call_archive_tool(name: str, args: Optional[Dict[str, Any]] = None) -> Optional[Dict[str, Any]]:
    if name == "verify_historical_claim":
        return verify_historical_claim(args)
    if name == "search_veriscope_archive":
        return search_veriscope_archive(args)
    if name == "get_primary_source_quote":
        return get_primary_source_quote(args)
    if name == "get_specimen_card":
        return get_specimen_card(args)
    if name == "get_archive_manifest":
        return get_archive_manifest(args)
    return None

