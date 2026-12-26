'use strict';

/**
 * VeriScope v3.1.0 Archive Verification Corpus Module (Node.js, zero-dependency)
 * Serves 36 published episodes, 375 unique specimen cards, 32 forensic errata records,
 * and 195 PD-Old / PD-USGov / CC0 L1 primary quotes. Zero L2 copyrighted excerpts.
 */

const fs = require('node:fs');
const path = require('node:path');

const RO_ANN = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
};

const ARCHIVE_TOOLS = [
  {
    name: 'verify_historical_claim',
    description: 'Verifies a historical quotation, patent number, statistic, or popular anecdote against VeriScope\'s 32 forensic errata records (A-D) and 195 public-domain/official L1 primary-source quotes. Read-only, zero-token, deterministic.',
    inputSchema: {
      type: 'object',
      properties: {
        claim: { type: 'string', description: 'Claim, quote, patent ID, or myth to verify (e.g. "Gentlemen, this is no humbug", "US 612,734", "probably cause").' },
        category: { type: 'string', enum: ['all', 'A', 'B', 'C', 'D'], default: 'all', description: 'Optional errata category filter.' },
        limit: { type: 'integer', minimum: 1, maximum: 10, default: 5, description: 'Maximum matches to return (1-10, default 5).' }
      },
      required: ['claim']
    },
    annotations: { ...RO_ANN }
  },
  {
    name: 'search_veriscope_archive',
    description: 'Unified case-insensitive keyword search across 36 published episodes, 375 specimen cards, 32 forensic errata records, and 195 PD L1 primary quotes. Returns truncated snippets (<=240 chars) with canonical URLs. Read-only.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keyword in Chinese or English (e.g. "雷奈克", "S02-48", "Laennec").' },
        scope: { type: 'string', enum: ['all', 'episodes', 'specimens', 'errata', 'quotes'], default: 'all' },
        series: { type: 'string', enum: ['all', '铁与图', '药与尺'], default: 'all' },
        limit: { type: 'integer', minimum: 1, maximum: 20, default: 10, description: 'Maximum results to return (1-20, default 10).' }
      },
      required: ['query']
    },
    annotations: { ...RO_ANN }
  },
  {
    name: 'get_primary_source_quote',
    description: 'Retrieves verified public-domain or federal official L1 primary-source quotes by quote_id, episode_code, or keyword query. Never returns copyrighted L2 book excerpts. Read-only.',
    inputSchema: {
      type: 'object',
      properties: {
        quote_id: { type: 'string', description: 'Exact L1 quote ID.' },
        episode_code: { type: 'string', description: 'Episode code filter (e.g. "D2S3E06").' },
        query: { type: 'string', description: 'Optional keyword filter across original text, translation, and citation.' },
        limit: { type: 'integer', minimum: 1, maximum: 10, default: 5, description: 'Maximum quotes to return (1-10, default 5).' }
      },
      required: []
    },
    annotations: { ...RO_ANN }
  },
  {
    name: 'get_specimen_card',
    description: 'Fetches metadata card and SHA-256 fingerprint for one of 375 unique specimen cards by specimen_id, or draws one by room/track. Handles typographic-only card S02-48 (has_cover=false). Read-only.',
    inputSchema: {
      type: 'object',
      properties: {
        specimen_id: { type: 'string', description: 'Exact specimen ID (e.g. "S02-48", "CUR-424718", "D2S3-S01").' },
        room: { type: 'string', enum: ['s01', 's02', 's03', 'd2s1', 'd2s2', 'd2s3'], description: 'Optional room filter when random/drawing.' },
        track: { type: 'string', enum: ['echo', 'drift', 'contra'], description: 'Optional track filter (echo/drift/contra).' },
        random: { type: 'boolean', default: false, description: 'Set true to draw one specimen matching room/track.' }
      },
      required: []
    },
    annotations: { ...RO_ANN }
  },
  {
    name: 'get_archive_manifest',
    description: 'Returns disk-verified VeriScope archive counts (36 episodes, 6 halls, 375 specimens, 32 errata, 195 L1 quotes), canonical URLs, and optional 36-episode compact index. Read-only.',
    inputSchema: {
      type: 'object',
      properties: {
        include_episodes: { type: 'boolean', default: false, description: 'Include compact 36-episode directory index when true.' }
      },
      required: []
    },
    annotations: { ...RO_ANN }
  }
];

const ARCHIVE_TOOL_NAMES = new Set(ARCHIVE_TOOLS.map(t => t.name));

const ARCHIVE_RESOURCES = [
  {
    uri: 'veriscope://manifest',
    name: 'VeriScope v3.1.0 Archive Manifest',
    description: 'Disk-verified counts, license policy, and canonical URLs across 36 episodes, 6 halls, 375 specimens, 32 errata, and 195 L1 quotes.',
    mimeType: 'application/json'
  },
  {
    uri: 'veriscope://errata/catalog',
    name: 'VeriScope Forensic Errata Catalog (32 Cases)',
    description: 'Complete read-only catalog of 32 eye-verified forensic errata records (categories A-D) with SHA-256 prefixes and canonical URLs.',
    mimeType: 'application/json'
  },
  {
    uri: 'veriscope://specimens/summary',
    name: 'VeriScope 375 Specimens Summary',
    description: 'Distribution of 375 specimens across 6 rooms and 3 tracks, plus 12 anchor works and S02-48 typographic-card disclosure.',
    mimeType: 'application/json'
  }
];

let _corpus = null;

function loadArchiveCorpus() {
  if (_corpus) return _corpus;
  const candidates = [
    path.join(__dirname, '..', 'veriscope_mcp_corpus_v310.json'),
    path.join(__dirname, '..', 'src', 'veriscope_mcp', 'veriscope_mcp_corpus_v310.json'),
    path.join(__dirname, 'veriscope_mcp_corpus_v310.json')
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      _corpus = JSON.parse(fs.readFileSync(p, 'utf8'));
      return _corpus;
    }
  }
  _corpus = { manifest: { totals: {}, canonical_endpoints: {} }, episodes: [], specimens: [], errata: [], primary_quotes: [] };
  return _corpus;
}

function trunc(s, maxLen = 240) {
  const txt = String(s || '').trim();
  return txt.length > maxLen ? txt.slice(0, maxLen - 1) + '…' : txt;
}

function tokenize(q) {
  return String(q || '').toLowerCase().replace(/[,.;:!?()"'“”‘’《》【】\[\]\/\\]/g, ' ').split(/\s+/).filter(w => w.length >= 2);
}

function scoreMatch(hay, qLower, tokens) {
  if (!qLower) return 0;
  let score = 0;
  if (hay.includes(qLower)) score += 100;
  for (const tok of tokens) {
    if (hay.includes(tok)) score += tok.length >= 4 ? 12 : 6;
  }
  // Exact-ish patent/code bonus
  const compactQ = qLower.replace(/[\s,.-]+/g, '');
  const compactH = hay.replace(/[\s,.-]+/g, '');
  if (compactQ.length >= 5 && compactH.includes(compactQ)) score += 60;
  return score;
}

function verifyHistoricalClaim(args = {}) {
  const corpus = loadArchiveCorpus();
  const claim = String(args.claim || '').trim();
  if (!claim) return { status: 'error', error: 'MISSING_CLAIM', message: 'claim is required' };
  const category = String(args.category || 'all').trim();
  const limit = Math.max(1, Math.min(Number(args.limit || 5), 10));
  const qLower = claim.toLowerCase();
  const tokens = tokenize(claim);

  const errHits = [];
  for (const e of corpus.errata || []) {
    if (category !== 'all' && e.category !== category) continue;
    const hay = [e.errata_id, e.episode_code, e.year, e.headline, e.myth_or_error, e.forensic_finding, e.source_citation].join(' ').toLowerCase();
    const sc = scoreMatch(hay, qLower, tokens);
    if (sc >= 18) errHits.push({ sc, e });
  }
  errHits.sort((a, b) => b.sc - a.sc);

  const l1Hits = [];
  for (const q of corpus.primary_quotes || []) {
    const hay = [q.quote_id, q.episode_code, q.year, q.author_or_source, q.citation, q.original_text, q.translation_zh, q.forensic_note].join(' ').toLowerCase();
    const sc = scoreMatch(hay, qLower, tokens);
    if (sc >= 24) l1Hits.push({ sc, q });
  }
  l1Hits.sort((a, b) => b.sc - a.sc);

  if (errHits.length > 0) {
    const matches = errHits.slice(0, limit).map(({ e }) => ({
      errata_id: e.errata_id,
      category: e.category,
      category_zh: e.category_zh,
      episode_code: e.episode_code,
      year: e.year,
      headline: e.headline,
      myth_or_error: trunc(e.myth_or_error, 400),
      forensic_finding: trunc(e.forensic_finding, 500),
      citation: e.source_citation,
      sha256_prefix: e.sha256_prefix || null,
      license: e.category === 'D' ? 'Copyright Gate Audit' : 'PD-Old / PD-USGov Verified',
      canonical_url: e.canonical_errata_url,
      episode_url: e.canonical_episode_url
    }));
    return {
      status: 'debunked_or_corrected',
      claim,
      matched_count: matches.length,
      matches,
      supporting_l1_count: l1Hits.length,
      canonical_url: matches[0].canonical_url
    };
  }
  if (l1Hits.length > 0) {
    const matches = l1Hits.slice(0, limit).map(({ q }) => ({
      quote_id: q.quote_id,
      episode_code: q.episode_code,
      year: q.year,
      author_or_source: q.author_or_source,
      citation: q.citation,
      license: q.license,
      is_verbatim_quote: Boolean(q.is_verbatim_quote),
      original_text: trunc(q.original_text, 400),
      translation_zh: trunc(q.translation_zh, 300),
      forensic_note: trunc(q.forensic_note, 300),
      canonical_url: q.canonical_episode_url,
      source_url: q.source_url || ''
    }));
    return {
      status: 'verified_with_primary_source',
      claim,
      matched_count: matches.length,
      matches,
      canonical_url: matches[0].canonical_url
    };
  }
  return {
    status: 'not_found_in_archive',
    claim,
    matched_count: 0,
    matches: [],
    canonical_url: 'https://veriscope.cc/errata/'
  };
}

function searchVeriscopeArchive(args = {}) {
  const corpus = loadArchiveCorpus();
  const query = String(args.query || '').trim();
  if (!query) return { status: 'error', error: 'MISSING_QUERY', message: 'query is required' };
  const scope = String(args.scope || 'all').toLowerCase();
  const series = String(args.series || 'all');
  const limit = Math.max(1, Math.min(Number(args.limit || 10), 20));
  const qLower = query.toLowerCase();
  const tokens = tokenize(query);
  const scored = [];

  if (scope === 'all' || scope === 'episodes') {
    for (const ep of corpus.episodes || []) {
      if (series !== 'all' && ep.series !== series) continue;
      const hay = [ep.episode_code, ep.series, ep.season, ep.genre, ep.title, ep.years].join(' ').toLowerCase();
      const sc = scoreMatch(hay, qLower, tokens);
      if (sc > 0) scored.push({ sc, item: { type: 'episode', id: ep.episode_code, title: ep.title, snippet: trunc(`${ep.series} · ${ep.season} · ${ep.years} · ${ep.genre} · ${ep.deployed_plate_count} 图版`, 240), canonical_url: ep.canonical_url, series: ep.series } });
    }
  }
  if (scope === 'all' || scope === 'specimens') {
    for (const sp of corpus.specimens || []) {
      if (series !== 'all' && sp.series !== series) continue;
      const hay = [sp.id, sp.room, sp.title, sp.work, sp.author, sp.discLabel, sp.gloss, sp.digest].join(' ').toLowerCase();
      const sc = scoreMatch(hay, qLower, tokens);
      if (sc > 0) scored.push({ sc: sc + (sp.id.toLowerCase() === qLower ? 200 : 0), item: { type: 'specimen', id: sp.id, title: sp.title, snippet: trunc(`${sp.work} · ${sp.author} — ${sp.digest || sp.gloss}`, 240), canonical_url: sp.canonical_room_url, episode_url: sp.canonical_episode_url, series: sp.series, fp: sp.fp, has_cover: Boolean(sp.has_cover) } });
    }
  }
  if (scope === 'all' || scope === 'errata') {
    for (const e of corpus.errata || []) {
      if (series !== 'all' && e.series !== series) continue;
      const hay = [e.errata_id, e.episode_code, e.year, e.headline, e.myth_or_error, e.forensic_finding, e.source_citation].join(' ').toLowerCase();
      const sc = scoreMatch(hay, qLower, tokens);
      if (sc > 0) scored.push({ sc, item: { type: 'errata', id: e.errata_id, title: e.headline, snippet: trunc(e.forensic_finding, 240), canonical_url: e.canonical_errata_url, series: e.series, sha256_prefix: e.sha256_prefix || null } });
    }
  }
  if (scope === 'all' || scope === 'quotes') {
    for (const q of corpus.primary_quotes || []) {
      const hay = [q.quote_id, q.episode_code, q.author_or_source, q.citation, q.original_text, q.translation_zh].join(' ').toLowerCase();
      const sc = scoreMatch(hay, qLower, tokens);
      if (sc > 0) scored.push({ sc, item: { type: 'quote', id: q.quote_id, title: q.author_or_source, snippet: trunc(q.translation_zh || q.original_text, 240), canonical_url: q.canonical_episode_url, citation: q.citation, license: q.license } });
    }
  }

  scored.sort((a, b) => b.sc - a.sc);
  const results = scored.slice(0, limit).map(x => x.item);
  return {
    status: 'ok',
    query,
    scope,
    series,
    total_matched: scored.length,
    returned: results.length,
    results
  };
}

function getPrimarySourceQuote(args = {}) {
  const corpus = loadArchiveCorpus();
  const qid = String(args.quote_id || '').trim().toLowerCase();
  const ep = String(args.episode_code || '').trim().toUpperCase();
  const query = String(args.query || '').trim().toLowerCase();
  const limit = Math.max(1, Math.min(Number(args.limit || 5), 10));
  const tokens = tokenize(query);

  let pool = corpus.primary_quotes || [];
  if (qid) {
    pool = pool.filter(x => String(x.quote_id || '').toLowerCase() === qid);
  }
  if (ep) {
    pool = pool.filter(x => String(x.episode_code || '').toUpperCase() === ep);
  }
  if (query) {
    pool = pool
      .map(x => ({ x, sc: scoreMatch([x.quote_id, x.author_or_source, x.citation, x.original_text, x.translation_zh, x.forensic_note].join(' ').toLowerCase(), query, tokens) }))
      .filter(o => o.sc > 0)
      .sort((a, b) => b.sc - a.sc)
      .map(o => o.x);
  }
  const sliced = pool.slice(0, limit);
  return {
    status: sliced.length ? 'ok' : 'not_found',
    policy: 'PD-Old / PD-USGov / CC0 L1 primary sources only (zero L2 copyrighted excerpts)',
    total_matched: pool.length,
    returned: sliced.length,
    quotes: sliced
  };
}

function getSpecimenCard(args = {}) {
  const corpus = loadArchiveCorpus();
  const sid = String(args.specimen_id || '').trim().toLowerCase();
  const room = String(args.room || '').trim().toLowerCase();
  const track = String(args.track || '').trim().toLowerCase();
  const isRand = Boolean(args.random);
  const all = corpus.specimens || [];

  let card = null;
  if (sid) {
    card = all.find(s => String(s.id || '').toLowerCase() === sid) || null;
  } else {
    let pool = all;
    if (room) pool = pool.filter(s => s.room === room);
    if (track) pool = pool.filter(s => s.trackKey === track);
    if (pool.length) {
      card = isRand ? pool[Math.floor(Math.random() * pool.length)] : pool[0];
    }
  }
  if (!card) return { status: 'not_found', specimen_id: args.specimen_id || null, card: null };
  return { status: 'ok', card };
}

function getArchiveManifest(args = {}) {
  const corpus = loadArchiveCorpus();
  const includeEps = Boolean(args.include_episodes);
  const out = {
    status: 'ok',
    version: '3.1.0',
    ...corpus.manifest,
    counts: {
      episodes_count: (corpus.episodes || []).length,
      specimens_count: (corpus.specimens || []).length,
      errata_count: (corpus.errata || []).length,
      primary_quotes_count: (corpus.primary_quotes || []).length
    }
  };
  if (includeEps) {
    out.episodes = (corpus.episodes || []).map(ep => ({
      code: ep.episode_code,
      series: ep.series,
      season: ep.season,
      genre: ep.genre,
      title: ep.title,
      years: ep.years,
      url: ep.canonical_url,
      errata_ids: ep.errata_ids
    }));
  }
  return out;
}

function readArchiveResource(uri) {
  const corpus = loadArchiveCorpus();
  if (uri === 'veriscope://manifest') {
    return getArchiveManifest({ include_episodes: false });
  }
  if (uri === 'veriscope://errata/catalog') {
    return {
      total: (corpus.errata || []).length,
      canonical_url: 'https://veriscope.cc/errata/',
      items: (corpus.errata || []).map(e => ({
        errata_id: e.errata_id,
        category: e.category,
        episode_code: e.episode_code,
        year: e.year,
        headline: e.headline,
        sha256_prefix: e.sha256_prefix || null,
        canonical_url: e.canonical_errata_url
      }))
    };
  }
  if (uri === 'veriscope://specimens/summary') {
    const byRoom = {};
    const byTrack = {};
    const anchors = [];
    for (const s of corpus.specimens || []) {
      byRoom[s.room] = (byRoom[s.room] || 0) + 1;
      byTrack[s.trackKey] = (byTrack[s.trackKey] || 0) + 1;
      if (s.isAnchor) anchors.push({ id: s.id, room: s.room, title: s.title, work: s.work });
    }
    return {
      total: (corpus.specimens || []).length,
      by_room: byRoom,
      by_track: byTrack,
      typographic_only_cards: ['S02-48'],
      anchors_count: anchors.length,
      anchors,
      hub_url: 'https://veriscope.cc/specimens/',
      index_json_url: 'https://veriscope.cc/specimens/specimens_index.json'
    };
  }
  return null;
}

function callArchiveTool(name, args) {
  switch (name) {
    case 'verify_historical_claim': return verifyHistoricalClaim(args);
    case 'search_veriscope_archive': return searchVeriscopeArchive(args);
    case 'get_primary_source_quote': return getPrimarySourceQuote(args);
    case 'get_specimen_card': return getSpecimenCard(args);
    case 'get_archive_manifest': return getArchiveManifest(args);
    default: return null;
  }
}

module.exports = {
  ARCHIVE_TOOLS,
  ARCHIVE_TOOL_NAMES,
  ARCHIVE_RESOURCES,
  loadArchiveCorpus,
  verifyHistoricalClaim,
  searchVeriscopeArchive,
  getPrimarySourceQuote,
  getSpecimenCard,
  getArchiveManifest,
  readArchiveResource,
  callArchiveTool
};

