import type pg from 'pg';

export type StoryArcMediaType = 'anime' | 'manga';

export interface StoryArcEntry {
  id: string;
  order: number;
  title: string;
  rangeLabel: string;
  premise: string;
  recapSummary: string;
  source: 'wikipedia' | 'fandom' | 'community';
  sourceUrl?: string;
  author?: string;
  createdAt?: string;
}

export interface MediaProgressRecord {
  mediaType: StoryArcMediaType;
  externalId: number;
  title: string;
  imageUrl: string;
  currentUnit: number | null;
  totalUnits: number | null;
  currentArcTitle: string;
  memoryNote: string;
  status: 'in_progress' | 'on_hold' | 'completed' | 'dropped';
  updatedAt: string;
  newUnitsAvailable: number;
  daysSinceUpdate: number;
  isLapsed: boolean;
}

export interface MediaStoryArcsPayload {
  mediaType: StoryArcMediaType;
  externalId: number;
  source: 'wikipedia' | 'fandom' | 'community' | 'none';
  sourceUrl: string;
  arcs: StoryArcEntry[];
  progress: MediaProgressRecord | null;
}

const SKIP_SECTION_TITLES = new Set([
  'plot',
  'synopsis',
  'premise',
  'setting',
  'story',
  'story arcs',
  'characters',
  'main characters',
  'supporting characters',
  'media',
  'manga',
  'anime',
  'light novel',
  'production',
  'development',
  'publication',
  'release',
  'reception',
  'awards',
  'references',
  'external links',
  'see also',
  'notes',
  'bibliography',
  'further reading',
  'cast',
  'voice cast',
  'music',
  'soundtrack',
  'theme music',
  'video games',
  'merchandise',
  'home media',
  'broadcast',
  'episode list',
  'episodes',
  'chapters',
  'volumes',
  'volume list',
  'chapter list',
  'spin-offs',
  'trivia',
  'gallery',
  'navigation',
  'overview',
]);

/** Clean raw MediaWiki markup or HTML fragments into crisp plain text. */
export function cleanWikiText(raw: string): string {
  return raw
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{\{[^{}]*\}\}/g, ' ')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/'''?/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extract a concise chapter/episode/volume range label from a heading or opening text. */
export function extractRangeLabel(heading: string, body: string, mediaType: StoryArcMediaType): string {
  const combined = `${heading} ${body.slice(0, 260)}`;
  const chMatch = combined.match(/\b(?:chapters?|ch\.?)\s*(\d+\s*[–\-~to]+\s*\d+|\d+\+?)/i);
  if (chMatch) return `Ch. ${chMatch[1].replace(/\s*to\s*/i, '–').replace(/\s+/g, '')}`;
  const epMatch = combined.match(/\b(?:episodes?|ep\.?)\s*(\d+\s*[–\-~to]+\s*\d+|\d+\+?)/i);
  if (epMatch) return `Ep. ${epMatch[1].replace(/\s*to\s*/i, '–').replace(/\s+/g, '')}`;
  const volMatch = combined.match(/\b(?:volumes?|vol\.?)\s*(\d+\s*[–\-~to]+\s*\d+|\d+)/i);
  if (volMatch) return `Vol. ${volMatch[1].replace(/\s*to\s*/i, '–').replace(/\s+/g, '')}`;
  const seasonMatch = combined.match(/\b(season\s*\d+|part\s*\d+|cour\s*\d+)/i);
  if (seasonMatch) return seasonMatch[1];
  return mediaType === 'manga' ? 'Story Arc' : 'Anime Arc';
}

/**
 * Split an arc text into:
 *  - Layer 1 (`premise`): 1 concise opening sentence (safe anchor so lapsed readers recognize the arc)
 *  - Layer 2 (`recapSummary`): fuller arc events (collapsed behind click-to-reveal to prevent accidental spoilers)
 */
export function splitPremiseAndRecap(rawText: string): { premise: string; recapSummary: string } {
  const text = cleanWikiText(rawText);
  if (!text) return { premise: '', recapSummary: '' };
  const sentences = text
    .split(/(?<=[.!?。])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16);
  if (sentences.length === 0) {
    const short = text.slice(0, 170).trim();
    return { premise: short, recapSummary: text.slice(0, 650).trim() };
  }
  const premise = sentences[0].length > 190 ? sentences[0].slice(0, 187).trim() + '…' : sentences[0];
  const recapSummary = sentences.slice(0, 5).join(' ').slice(0, 760).trim();
  return { premise, recapSummary };
}

/**
 * Parse a MediaWiki plain-text extract (with `== Heading ==` / `=== Subheading ===` markers)
 * into structured Story Arc cards.
 */
export function extractArcsFromWikiExtract(
  extractText: string,
  mediaType: StoryArcMediaType,
  source: 'wikipedia' | 'fandom',
  sourceUrl: string
): StoryArcEntry[] {
  if (!extractText || extractText.trim().length < 40) return [];
  const lines = extractText.split(/\r?\n/);
  const sections: Array<{ level: number; title: string; body: string[] }> = [];
  let current: { level: number; title: string; body: string[] } | null = null;

  for (const line of lines) {
    const h = line.match(/^(={2,4})\s*(.+?)\s*\1\s*$/);
    if (h) {
      if (current) sections.push(current);
      current = { level: h[1].length, title: cleanWikiText(h[2]), body: [] };
      continue;
    }
    if (current && line.trim()) current.body.push(line.trim());
  }
  if (current) sections.push(current);

  const arcs: StoryArcEntry[] = [];
  let inStoryZone = false;
  let order = 1;

  for (const sec of sections) {
    const lower = sec.title.toLowerCase();
    if (/^(plot|story|story arcs|synopsis|sagas|arcs|seasons)$/i.test(lower)) {
      inStoryZone = true;
      // If Plot itself has multiple paragraphs and no sub-arcs, we'll inspect later
      continue;
    }
    if (sec.level === 2 && SKIP_SECTION_TITLES.has(lower)) {
      inStoryZone = false;
      continue;
    }

    const looksLikeArcTitle =
      /\b(arc|saga|part|season|prologue|epilogue|tournament|invasion|academy|exam|war|rebellion|chronicle)\b/i.test(sec.title) ||
      (inStoryZone && sec.level >= 3 && !SKIP_SECTION_TITLES.has(lower));

    if (!looksLikeArcTitle || SKIP_SECTION_TITLES.has(lower)) continue;

    const rawBody = sec.body.join(' ');
    const { premise, recapSummary } = splitPremiseAndRecap(rawBody);
    if (recapSummary.length < 30) continue;

    const cleanTitle = sec.title.replace(/\s*\((?:ch|ep|vol)[^)]*\)/i, '').trim();
    arcs.push({
      id: `${source}-${order}-${cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}`,
      order,
      title: cleanTitle,
      rangeLabel: extractRangeLabel(sec.title, rawBody, mediaType),
      premise,
      recapSummary,
      source,
      sourceUrl,
    });
    order++;
    if (arcs.length >= 16) break;
  }

  return arcs;
}

/** Compute Lapsed User catch-up delta (new chapters/episodes since stopping & days elapsed). */
export function computeCatchUpDelta(input: {
  currentUnit: number | null;
  totalUnits: number | null;
  updatedAt: string | Date;
  nowMs?: number;
}): { newUnitsAvailable: number; daysSinceUpdate: number; isLapsed: boolean } {
  const now = input.nowMs ?? Date.now();
  const ts = input.updatedAt instanceof Date ? input.updatedAt.getTime() : new Date(input.updatedAt).getTime();
  const daysSinceUpdate = Number.isFinite(ts) ? Math.max(0, Math.floor((now - ts) / 86_400_000)) : 0;
  const newUnitsAvailable =
    input.currentUnit !== null &&
    input.totalUnits !== null &&
    input.totalUnits > input.currentUnit
      ? input.totalUnits - input.currentUnit
      : 0;
  return {
    newUnitsAvailable,
    daysSinceUpdate,
    isLapsed: daysSinceUpdate >= 14 || newUnitsAvailable >= 5,
  };
}

/** Fetch public Story Arcs from Wikipedia MediaWiki API (free, no API key, cached in PostgreSQL). */
async function fetchWikipediaArcs(
  title: string,
  mediaType: StoryArcMediaType
): Promise<{ arcs: StoryArcEntry[]; sourceUrl: string } | null> {
  const cleanTitle = title.trim();
  if (!cleanTitle) return null;
  const searchQueries =
    mediaType === 'manga'
      ? [`${cleanTitle} manhwa`, `${cleanTitle} manga`, cleanTitle]
      : [`${cleanTitle} anime`, cleanTitle];

  for (const q of searchQueries) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    try {
      const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        q
      )}&srlimit=2&format=json&origin=*`;
      const sRes = await fetch(searchUrl, {
        signal: ctrl.signal,
        headers: { 'User-Agent': 'ProjectMusubi/1.2 (Academic Computational Thinking Project)' },
      });
      if (!sRes.ok) continue;
      const sJson = (await sRes.json()) as { query?: { search?: Array<{ pageid: number; title: string }> } };
      const hits = sJson?.query?.search ?? [];
      const best = hits.find((h) => h.title.toLowerCase().includes(cleanTitle.toLowerCase().slice(0, 10))) ?? hits[0];
      if (!best) continue;

      const extractUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts|info&inprop=url&explaintext=1&pageids=${best.pageid}&format=json&origin=*`;
      const eRes = await fetch(extractUrl, {
        signal: ctrl.signal,
        headers: { 'User-Agent': 'ProjectMusubi/1.2 (Academic Computational Thinking Project)' },
      });
      if (!eRes.ok) continue;
      const eJson = (await eRes.json()) as {
        query?: { pages?: Record<string, { fullurl?: string; extract?: string }> };
      };
      const page = eJson?.query?.pages?.[String(best.pageid)];
      if (!page?.extract) continue;
      const pageUrl = page.fullurl || `https://en.wikipedia.org/?curid=${best.pageid}`;
      const arcs = extractArcsFromWikiExtract(page.extract, mediaType, 'wikipedia', pageUrl);
      if (arcs.length > 0) {
        return { arcs, sourceUrl: pageUrl };
      }
    } catch {
      // Non-fatal fallback
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export async function fetchMediaStoryArcs(
  db: pg.Pool,
  input: {
    mediaType: StoryArcMediaType;
    externalId: number;
    title?: string;
    profileId?: string | null;
    totalUnits?: number | null;
  }
): Promise<MediaStoryArcsPayload> {
  const { mediaType, externalId, title = '', profileId, totalUnits = null } = input;

  const [cacheRes, commRes, progRes] = await Promise.all([
    db.query(
      "SELECT source, source_url, arcs FROM media_story_arcs_cache WHERE media_type=$1 AND external_id=$2 AND fetched_at > now() - interval '30 days'",
      [mediaType, externalId]
    ),
    db.query(
      'SELECT id, arc_order, arc_title, range_label, premise, recap_summary, author_name, created_at FROM media_story_arcs_community WHERE media_type=$1 AND external_id=$2 ORDER BY arc_order ASC, id ASC LIMIT 60',
      [mediaType, externalId]
    ),
    profileId
      ? db.query(
          'SELECT media_type, external_id, title, image_url, current_unit, total_units, current_arc_title, memory_note, status, updated_at FROM user_media_progress WHERE profile_id=$1 AND media_type=$2 AND external_id=$3',
          [profileId, mediaType, externalId]
        )
      : Promise.resolve({ rowCount: 0, rows: [] }),
  ]);

  let wikiArcs: StoryArcEntry[] = [];
  let source: MediaStoryArcsPayload['source'] = 'none';
  let sourceUrl = '';

  if (cacheRes.rowCount && cacheRes.rows[0]) {
    const row = cacheRes.rows[0];
    wikiArcs = Array.isArray(row.arcs) ? (row.arcs as StoryArcEntry[]) : [];
    source = (row.source as MediaStoryArcsPayload['source']) || 'none';
    sourceUrl = String(row.source_url || '');
  } else if (title.trim().length >= 2) {
    const fetched = await fetchWikipediaArcs(title, mediaType);
    if (fetched && fetched.arcs.length > 0) {
      wikiArcs = fetched.arcs;
      source = 'wikipedia';
      sourceUrl = fetched.sourceUrl;
    }
    await db
      .query(
        'INSERT INTO media_story_arcs_cache(media_type, external_id, title, source, source_url, arcs, fetched_at) VALUES ($1,$2,$3,$4,$5,$6::jsonb,now()) ON CONFLICT(media_type, external_id) DO UPDATE SET title=excluded.title, source=excluded.source, source_url=excluded.source_url, arcs=excluded.arcs, fetched_at=now()',
        [mediaType, externalId, title.slice(0, 200), source, sourceUrl, JSON.stringify(wikiArcs)]
      )
      .catch(() => {});
  }

  const communityArcs: StoryArcEntry[] = commRes.rows.map((r: any) => ({
    id: `comm-${r.id}`,
    order: Number(r.arc_order || 1),
    title: String(r.arc_title || 'Story Arc'),
    rangeLabel: String(r.range_label || (mediaType === 'manga' ? 'Ch. ?' : 'Ep. ?')),
    premise: String(r.premise || ''),
    recapSummary: String(r.recap_summary || ''),
    source: 'community',
    author: String(r.author_name || 'Reader'),
    createdAt: r.created_at ? new Date(r.created_at).toISOString().slice(0, 10) : undefined,
  }));

  // Merge community & wiki arcs ordered by arc order (community entries win if identical title/order)
  const merged = [...communityArcs, ...wikiArcs].sort((a, b) => a.order - b.order);
  const finalSource: MediaStoryArcsPayload['source'] =
    wikiArcs.length > 0 ? source : communityArcs.length > 0 ? 'community' : 'none';

  let progress: MediaProgressRecord | null = null;
  if (progRes.rowCount && progRes.rows[0]) {
    const p = progRes.rows[0];
    const resolvedTotal = totalUnits ?? (p.total_units !== null ? Number(p.total_units) : null);
    const curUnit = p.current_unit !== null ? Number(p.current_unit) : null;
    const updatedAt = p.updated_at ? new Date(p.updated_at).toISOString() : new Date().toISOString();
    const delta = computeCatchUpDelta({ currentUnit: curUnit, totalUnits: resolvedTotal, updatedAt });
    progress = {
      mediaType,
      externalId,
      title: String(p.title || title),
      imageUrl: String(p.image_url || ''),
      currentUnit: curUnit,
      totalUnits: resolvedTotal,
      currentArcTitle: String(p.current_arc_title || ''),
      memoryNote: String(p.memory_note || ''),
      status: (p.status || 'in_progress') as MediaProgressRecord['status'],
      updatedAt,
      ...delta,
    };
  }

  return {
    mediaType,
    externalId,
    source: finalSource,
    sourceUrl,
    arcs: merged,
    progress,
  };
}
