import type pg from 'pg';

export type StoryArcMediaType = 'anime' | 'manga';

export interface StoryArcEntry {
  id: string;
  order: number;
  title: string;
  rangeLabel: string;
  premise: string;
  recapSummary: string;
  source: 'fandom' | 'community';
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
  source: 'fandom' | 'community' | 'none';
  sourceUrl: string;
  arcs: StoryArcEntry[];
  progress: MediaProgressRecord | null;
}

const STORY_ARCS_CACHE_VERSION = 7;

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
  'contents',
  'site navigation',
]);

// Known Fandom subdomains where wiki slug differs from literal English/Romaji title
const FANDOM_SLUG_ALIASES: Array<[RegExp, string[]]> = [
  [/attack on titan|shingeki no kyojin/i, ['attackontitan', 'shingekinokyojin']],
  [/demon slayer|kimetsu no yaiba/i, ['kimetsu-no-yaiba']],
  [/my hero academia|boku no hero/i, ['myheroacademia', 'boku-no-hero-academia']],
  [/jujutsu kaisen/i, ['jujutsu-kaisen']],
  [/one piece/i, ['onepiece']],
  [/naruto/i, ['naruto']],
  [/bleach/i, ['bleach']],
  [/solo leveling|na honjaman/i, ['solo-leveling']],
  [/tower of god|kami no tou/i, ['towerofgod']],
  [/omniscient reader/i, ['omniscient-readers-viewpoint']],
  [/beginning after the end/i, ['tbate', 'the-beginning-after-the-end']],
  [/reincarnated as a slime|tensei shitara slime|tensura/i, ['tensura']],
  [/mushoku tensei|jobless reincarnation/i, ['mushokutensei']],
  [/re:zero|rezero/i, ['rezero']],
  [/overlord/i, ['overlordmaruyama']],
  [/classroom of the elite|youkoso jitsuryoku/i, ['you-zitsu']],
  [/chainsaw man/i, ['chainsaw-man']],
  [/blue lock/i, ['bluelock']],
  [/frieren|sousou no frieren/i, ['frieren']],
  [/hunter x hunter/i, ['hunterxhunter']],
  [/fullmetal alchemist|hagane no renkinjutsushi/i, ['fma']],
  [/tokyo revengers/i, ['tokyorevengers']],
  [/tokyo ghoul/i, ['tokyoghoul']],
  [/sword art online/i, ['swordartonline']],
  [/vinland saga/i, ['vinlandsaga']],
  [/black clover/i, ['blackclover']],
  [/fairy tail/i, ['fairytail']],
  [/dragon ball/i, ['dragonball']],
  [/gintama/i, ['gintama']],
  [/haikyu/i, ['haikyuu']],
  [/jojo/i, ['jojo']],
  [/death note/i, ['deathnote']],
  [/code geass/i, ['codegeass']],
  [/steins;gate|steins gate/i, ['steins-gate']],
  [/spy x family/i, ['spy-x-family']],
  [/oshi no ko/i, ['oshinoko']],
  [/kaguya-sama|love is war/i, ['kaguyasama-wa-kokurasetai']],
  [/one-punch man|one punch man/i, ['onepunchman']],
  [/mob psycho/i, ['mob-psycho-100']],
  [/dr\.?\s*stone/i, ['dr-stone']],
  [/dandadan/i, ['dandadan']],
  [/sakamoto days/i, ['sakamoto-days']],
  [/kaiju no\.?\s*8/i, ['kaiju-no-8']],
  [/lookism/i, ['lookism']],
  [/made in abyss/i, ['madeinabyss']],
  [/eminence in shadow|kage no jitsuryokusha/i, ['the-eminence-in-shadow']],
  [/apothecary diaries|kusuriya no hitorigoto/i, ['kusuriya-no-hitorigoto']],
  [/bungo stray dogs/i, ['bungostraydogs']],
  [/fire force|enen no shouboutai/i, ['fire-force']],
  [/seven deadly sins|nanatsu no taizai/i, ['nanatsu-no-taizai']],
  [/danmachi|pick up girls in a dungeon/i, ['danmachi']],
  [/konosuba/i, ['konosuba']],
  [/shield hero|tate no yuusha/i, ['shield-hero']],
  [/shangri-la frontier/i, ['shangri-la-frontier']],
  [/returner'?s magic/i, ['a-returners-magic-should-be-special']],
  [/sss-?class (?:suicide|revival) hunter/i, ['sss-class-suicide-hunter']],
  [/northern blade/i, ['legend-of-the-northern-blade']],
  [/nano machine/i, ['nano-machine']],
  [/eleceed/i, ['eleceed']],
  [/mercenary enrollment|teenage mercenary/i, ['mercenary-enrollment']],
  [/murim login/i, ['murim-login']],
  [/regressor instruction manual/i, ['regressor-instruction-manual']],
  [/world after the fall/i, ['the-world-after-the-fall']],
  [/martial peak/i, ['martial-peak']],
  [/tales of demons and gods/i, ['tales-of-demons-and-gods']],
];

/** Strip season/part/sequel suffixes so franchise-level Fandom pages match cleanly. */
export function normalizeBaseTitle(raw: string): string {
  return raw
    .replace(/\((?:tv|anime|manga|manhwa|novel|light novel|\d{4})\)/gi, ' ')
    .replace(/[:\-–—]\s*(?:season|part|cour|arc|chapter)\s*\d+.*$/i, '')
    .replace(/\b(?:season|part|cour)\s*\d+\b.*$/i, '')
    .replace(/\b\d+(?:st|nd|rd|th)\s+season\b.*$/i, '')
    .replace(/\b(?:final season|the final chapters?)\b.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Clean raw MediaWiki markup, `[edit]` / `[ ]` markers, or HTML fragments into crisp plain text. */
export function cleanWikiText(raw: string): string {
  return raw
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{\{[^{}]*\}\}/g, ' ')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/\[\s*(?:edit|edit source|sửa|source)?\s*\]/gi, ' ')
    .replace(/'''?/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Reject Chapter/Episode list or single-chapter wiki pages (too granular & noisy for Arc recaps). */
export function isChapterOrEpisodePage(titleOrUrl: string): boolean {
  return /(?:\/|_|\b)(?:chapters?|episodes?|list[_\s]+of[_\s]+(?:chapters?|episodes?))(?:[_\s:#\/-]|\b|\d)/i.test(
    titleOrUrl
  );
}

/** Reject structural/meta headings ("Season 1", "Part 2", "Characters", "Chapter 1") that are NOT story arcs. */
export function isNonArcHeading(title: string): boolean {
  const lower = title.toLowerCase().trim();
  if (!lower || lower.length < 3 || lower.length > 100) return true;
  if (SKIP_SECTION_TITLES.has(lower)) return true;
  if (isChapterOrEpisodePage(lower)) return true;
  if (
    /^(?:season|part|cour|act|book|volume|vol\.?|chapter|ch\.?|episode|ep\.?|arc|arcs|story|plot|synopsis|sagas?|canon|filler|sub-?arcs?|major\s+arcs?|minor\s+arcs?|#)\s*(?:\d+|[ivxlcdm]+)?$/i.test(
      lower
    )
  ) {
    return true;
  }
  if (
    /\b(?:characters?|cast|voice\s+actors?|staff|trivia|gallery|references|external\s+links|navigation|contents|see\s+also|merchandise|soundtrack|discography|reception|awards|adaptations?)\b/i.test(
      lower
    ) &&
    !/\b(?:arc|saga)\b/i.test(lower)
  ) {
    return true;
  }
  return false;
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
 * Parse a Fandom MediaWiki plain-text extract (headings `== Heading ==`, bullet lists, OR table rows)
 * into structured Story Arc cards — even when only the Arc title & chapter/episode range exist.
 */
export function extractArcsFromFandomExtract(
  extractText: string,
  mediaType: StoryArcMediaType,
  sourceUrl: string
): StoryArcEntry[] {
  if (!extractText || extractText.trim().length < 20) return [];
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
    else if (!current && line.trim()) {
      current = { level: 2, title: 'Story Arcs', body: [line.trim()] };
    }
  }
  if (current) sections.push(current);

  const arcs: StoryArcEntry[] = [];
  let order = 1;
  const MAX_ARCS = 45;

  const pushArc = (rawTitle: string, rawBody: string) => {
    const cleanTitle = cleanWikiText(rawTitle)
      .replace(/^\d+\.\s*/, '')
      .replace(/\s*\((?:ch|ep|vol|chapter|episode|volume)[^)]*\)/gi, '')
      .trim();
    if (isNonArcHeading(cleanTitle)) return;
    const lowerTitle = cleanTitle.toLowerCase();
    if (arcs.some((a) => a.title.toLowerCase() === lowerTitle)) return;

    // Strip pure chapter/episode metadata before checking if real narrative content exists
    const proseOnly = cleanWikiText(rawBody)
      .replace(/\b(?:chapters?|ch\.?|episodes?|ep\.?|volumes?|vol\.?)\s*:?\s*\d+(?:\s*[–\-~to]+\s*\d+)?/gi, '')
      .replace(/[|•·\-–—:]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const { premise, recapSummary } = proseOnly.length >= 30 ? splitPremiseAndRecap(rawBody) : { premise: '', recapSummary: '' };
    arcs.push({
      id: `fandom-${order}-${lowerTitle.replace(/[^a-z0-9]+/g, '-').slice(0, 28)}`,
      order,
      title: cleanTitle,
      rangeLabel: extractRangeLabel(rawTitle, rawBody, mediaType),
      premise,
      recapSummary,
      source: 'fandom',
      sourceUrl,
    });
    order++;
  };

  for (const sec of sections) {
    const lower = sec.title.toLowerCase();
    if (/^(plot|story|story arcs|list of story arcs|list of arcs|synopsis|sagas|arcs|seasons|canon arcs|anime arcs|manga arcs)$/i.test(lower)) {
      // Parse bullet lists or table rows (e.g. "* Romance Dawn Arc (Chapters 1–7)" or "* Land of Waves | Ch. 9–33")
      for (const rawLine of sec.body) {
        if (arcs.length >= MAX_ARCS) return arcs;
        const cleanLine = rawLine.replace(/^[*\-•]\s*/, '').trim();
        if (!cleanLine || cleanLine.length < 4) continue;

        // 1) Table row format converted with " | ": "Arc Name | Ch. 1–10 | Ep. 1–5 | optional summary"
        if (cleanLine.includes(' | ')) {
          const cells = cleanLine.split(' | ').map(cleanWikiText).filter(Boolean);
          if (cells.length >= 1 && !/^(arc|name|title|chapter|chapters|episode|episodes|no\.?|#)$/i.test(cells[0])) {
            const nameCell = cells[0];
            const rest = cells.slice(1).join(' ');
            const hasArcOrRange = /\b(arc|saga|prologue|epilogue|part|season|ch\.?|chapters?|ep\.?|episodes?|vol\.?)\b/i.test(`${nameCell} ${rest}`);
            if (hasArcOrRange) {
              pushArc(nameCell, rest);
              continue;
            }
          }
        }

        // 2) Bullet/line format: "Romance Dawn Arc (Chapters 1–7): optional description"
        const bullet = cleanLine.match(/^(.{3,90}?\b(?:Arc|Saga|Prologue|Epilogue)\b(?:\s*\([^)]+\))?)\s*(?:[:—–\-]\s*(.+))?$/i);
        if (bullet) {
          pushArc(bullet[1], bullet[2] || '');
          continue;
        }

        // 3) Line with explicit chapter/episode range even without the word "Arc": "Shibuya Incident (Ch. 79–136)"
        const rangeBullet = cleanLine.match(/^(.{3,75}?)\s*(\((?:ch|chapters?|ep|episodes?|vol|volumes?)\.?[^)]+\))\s*(?:[:—–\-]\s*(.+))?$/i);
        if (rangeBullet) {
          pushArc(`${rangeBullet[1]} ${rangeBullet[2]}`, `${rangeBullet[2]} ${rangeBullet[3] || ''}`);
        }
      }
      continue;
    }

    if (sec.level === 2 && SKIP_SECTION_TITLES.has(lower)) {
      continue;
    }

    const looksLikeArcTitle =
      (/\b(arc|saga|prologue|epilogue|tournament|invasion|academy|exam|war|rebellion|chronicle)\b/i.test(sec.title) ||
        (sec.level >= 2 && !isNonArcHeading(sec.title))) &&
      !isNonArcHeading(sec.title);

    if (!looksLikeArcTitle) continue;

    const rawBody = sec.body.join(' ');
    pushArc(sec.title, rawBody);
    if (arcs.length >= MAX_ARCS) break;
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

/** Build candidate Fandom subdomains for a series title + optional alternative title.
 * Handles apostrophes ("Returner's" -> "returners"), leading articles, compact joined names, and media suffixes. */
export function buildFandomSlugCandidates(titles: string[]): string[] {
  const slugs: string[] = [];
  const add = (s: string) => {
    const clean = s.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (clean.length >= 3 && !slugs.includes(clean)) slugs.push(clean);
  };

  for (const t of titles) {
    const base = normalizeBaseTitle(t);
    for (const [re, mapped] of FANDOM_SLUG_ALIASES) {
      if (re.test(t) || re.test(base)) mapped.forEach(add);
    }

    // Strip apostrophes BEFORE converting spaces/punctuation to hyphens ("Returner's" -> "returners")
    const variants = [base];
    const noLeadingArticle = base.replace(/^(?:the|a|an)\s+/i, '').trim();
    if (noLeadingArticle && noLeadingArticle !== base) variants.push(noLeadingArticle);
    const beforeColon = base.split(/[:–—]/)[0]?.trim();
    if (beforeColon && beforeColon.length >= 3 && beforeColon !== base) variants.push(beforeColon);

    for (const v of variants) {
      const noApostrophe = v.replace(/['’`]/g, '');
      const dashed = noApostrophe.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const compact = noApostrophe.toLowerCase().replace(/[^a-z0-9]+/g, '');
      add(dashed);
      add(compact);
    }
  }

  // Add common Fandom disambiguation suffixes for the primary dashed slug
  const primaryDashed = slugs[0];
  if (primaryDashed) {
    add(`${primaryDashed}-manhwa`);
    add(`${primaryDashed}-manga`);
    add(`${primaryDashed}-anime`);
  }
  return slugs.slice(0, 10);
}

/** Convert Fandom HTML (action=parse fallback) into MediaWiki heading-delimited plain text + pipe-delimited table rows. */
function fandomHtmlToExtractText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<h([2-4])[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, lvl, inner) => {
      const eq = '='.repeat(Number(lvl));
      return `\n${eq} ${cleanWikiText(inner)} ${eq}\n`;
    })
    .replace(/<tr[^>]*>([\s\S]*?)<\/tr>/gi, (_m, rowHtml) => {
      const cells: string[] = [];
      const cellRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
      let cm: RegExpExecArray | null;
      while ((cm = cellRe.exec(rowHtml)) !== null) {
        const txt = cleanWikiText(cm[1]);
        if (txt) cells.push(txt);
      }
      return cells.length ? `\n* ${cells.join(' | ')}\n` : '\n';
    })
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_m, inner) => `\n* ${cleanWikiText(inner)}\n`)
    .replace(/<\/(?:p|div)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Fetch Story Arcs purely from Fandom Wiki (MediaWiki API, free, no key). */
async function fetchFandomArcs(
  titles: string[],
  mediaType: StoryArcMediaType
): Promise<{ arcs: StoryArcEntry[]; sourceUrl: string } | null> {
  const slugs = buildFandomSlugCandidates(titles);
  if (slugs.length === 0) return null;

  const trySlug = async (slug: string): Promise<{ arcs: StoryArcEntry[]; sourceUrl: string } | null> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    try {
      const apiBase = `https://${slug}.fandom.com/api.php`;
      const qUrl = `${apiBase}?action=query&titles=Story_Arcs|Story_arcs|List_of_Story_Arcs|List_of_Arcs|List_of_arcs|Arcs|Story_Arc|Arc_List|Anime_Arcs|Manga_Arcs&prop=extracts|info&inprop=url&explaintext=1&redirects=1&format=json`;
      const res = await fetch(qUrl, {
        signal: ctrl.signal,
        headers: { 'User-Agent': 'ProjectMusubi/1.2 (Academic Computational Thinking Project)' },
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        query?: { pages?: Record<string, { pageid?: number; title?: string; fullurl?: string; extract?: string; missing?: string }> };
      };
      let pages = Object.values(json?.query?.pages ?? {}).filter((p) => p && !p.missing && p.pageid);

      // If exact Story_Arcs page names don't exist on this wiki, search inside this Fandom wiki for "Story Arcs"
      if (pages.length === 0) {
        const sUrl = `${apiBase}?action=query&list=search&srsearch=Story+Arcs&srlimit=3&format=json`;
        const sRes = await fetch(sUrl, {
          signal: ctrl.signal,
          headers: { 'User-Agent': 'ProjectMusubi/1.2 (Academic Computational Thinking Project)' },
        });
        if (sRes.ok) {
          const sJson = (await sRes.json()) as { query?: { search?: Array<{ pageid: number; title: string }> } };
          const hit = (sJson?.query?.search ?? []).find(
            (h) => /\b(arc|saga|story)\b/i.test(h.title) && !isChapterOrEpisodePage(h.title)
          );
          if (hit) {
            const exUrl = `${apiBase}?action=query&pageids=${hit.pageid}&prop=extracts|info&inprop=url&explaintext=1&format=json`;
            const exRes = await fetch(exUrl, {
              signal: ctrl.signal,
              headers: { 'User-Agent': 'ProjectMusubi/1.2 (Academic Computational Thinking Project)' },
            });
            if (exRes.ok) {
              const exJson = (await exRes.json()) as {
                query?: { pages?: Record<string, { pageid?: number; title?: string; fullurl?: string; extract?: string }> };
              };
              pages = Object.values(exJson?.query?.pages ?? {}).filter((p) => p && p.pageid);
            }
          }
        }
      }

      const enrichArcSummariesFromSubpages = async (arcs: StoryArcEntry[]): Promise<StoryArcEntry[]> => {
        const missing = arcs.filter((a) => !a.recapSummary.trim()).slice(0, 16);
        if (missing.length === 0) return arcs;
        try {
          const titlesParam = missing.map((a) => a.title.replace(/\s+/g, '_')).join('|');
          const subUrl = `${apiBase}?action=query&titles=${encodeURIComponent(titlesParam)}&prop=extracts|info&inprop=url&exintro=1&explaintext=1&redirects=1&format=json`;
          const subRes = await fetch(subUrl, {
            signal: ctrl.signal,
            headers: { 'User-Agent': 'ProjectMusubi/1.2 (Academic Computational Thinking Project)' },
          });
          if (!subRes.ok) return arcs;
          const subJson = (await subRes.json()) as {
            query?: {
              redirects?: Array<{ from: string; to: string }>;
              pages?: Record<string, { title?: string; fullurl?: string; extract?: string; missing?: string }>;
            };
          };
          const redirectMap = new Map<string, string>();
          for (const rd of subJson?.query?.redirects ?? []) {
            if (!isChapterOrEpisodePage(rd.to)) {
              redirectMap.set(rd.from.toLowerCase(), rd.to.toLowerCase());
            }
          }
          const byTitle = new Map<string, { extract: string; url?: string }>();
          for (const p of Object.values(subJson?.query?.pages ?? {})) {
            if (
              p &&
              !p.missing &&
              p.title &&
              !isChapterOrEpisodePage(p.title) &&
              !(p.fullurl && isChapterOrEpisodePage(p.fullurl)) &&
              p.extract &&
              p.extract.trim().length >= 35
            ) {
              byTitle.set(p.title.toLowerCase(), { extract: p.extract, url: p.fullurl });
            }
          }
          return arcs.map((arc) => {
            if (arc.recapSummary.trim()) return arc;
            const key = arc.title.toLowerCase();
            const resolved = redirectMap.get(key) ?? key;
            const hit = byTitle.get(resolved) ?? byTitle.get(key);
            if (!hit) return arc;
            const { premise, recapSummary } = splitPremiseAndRecap(hit.extract);
            if (recapSummary.length < 30) return arc;
            return {
              ...arc,
              premise: arc.premise || premise,
              recapSummary,
              sourceUrl: hit.url || arc.sourceUrl,
            };
          });
        } catch {
          return arcs;
        }
      };

      for (const page of pages) {
        const pageUrl =
          page.fullurl ||
          `https://${slug}.fandom.com/wiki/${encodeURIComponent(String(page.title || 'Story_Arcs').replace(/\s+/g, '_'))}`;
        if (page.extract && page.extract.trim().length >= 80) {
          const arcs = extractArcsFromFandomExtract(page.extract, mediaType, pageUrl);
          if (arcs.length > 0) return { arcs: await enrichArcSummariesFromSubpages(arcs), sourceUrl: pageUrl };
        }
        // Fallback: parse HTML if Fandom's TextExtracts returns empty on tables/templates
        const pUrl = `${apiBase}?action=parse&page=${encodeURIComponent(String(page.title || 'Story_Arcs'))}&prop=text&format=json`;
        const pRes = await fetch(pUrl, {
          signal: ctrl.signal,
          headers: { 'User-Agent': 'ProjectMusubi/1.2 (Academic Computational Thinking Project)' },
        });
        if (pRes.ok) {
          const pJson = (await pRes.json()) as { parse?: { text?: { '*'?: string } } };
          const rawHtml = pJson?.parse?.text?.['*'] || '';
          if (rawHtml.length > 100) {
            const plain = fandomHtmlToExtractText(rawHtml);
            const arcs = extractArcsFromFandomExtract(plain, mediaType, pageUrl);
            if (arcs.length > 0) return { arcs: await enrichArcSummariesFromSubpages(arcs), sourceUrl: pageUrl };
          }
        }
      }
      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  // Probe slug candidates in parallel batches so even 10 variants finish in ~1–2s
  for (let i = 0; i < slugs.length; i += 5) {
    const batch = slugs.slice(i, i + 5);
    const settled = await Promise.allSettled(batch.map((slug) => trySlug(slug)));
    for (const res of settled) {
      if (res.status === 'fulfilled' && res.value && res.value.arcs.length > 0) {
        return res.value;
      }
    }
  }

  // Final fallback: ask Fandom's UnifiedSearch for matching wiki subdomains we couldn't guess by slug rules
  const searchBase = normalizeBaseTitle(titles[0] || '');
  if (searchBase.length >= 3) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    try {
      const uUrl = `https://community.fandom.com/wikia.php?controller=UnifiedSearch&method=getWikis&query=${encodeURIComponent(searchBase)}&limit=4`;
      const uRes = await fetch(uUrl, {
        signal: ctrl.signal,
        headers: { 'User-Agent': 'ProjectMusubi/1.2 (Academic Computational Thinking Project)' },
      });
      if (uRes.ok) {
        const uJson = (await uRes.json()) as { items?: Array<{ url?: string; name?: string }> };
        const extraSlugs = (uJson?.items ?? [])
          .map((it) => String(it.url || '').match(/^https?:\/\/([a-z0-9-]+)\.fandom\.com/i)?.[1]?.toLowerCase() || '')
          .filter((s) => s.length >= 3 && !slugs.includes(s))
          .slice(0, 3);
        if (extraSlugs.length > 0) {
          const extraSettled = await Promise.allSettled(extraSlugs.map((slug) => trySlug(slug)));
          for (const res of extraSettled) {
            if (res.status === 'fulfilled' && res.value && res.value.arcs.length > 0) {
              return res.value;
            }
          }
        }
      }
    } catch {
      // Non-fatal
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
    altTitle?: string;
    profileId?: string | null;
    totalUnits?: number | null;
  }
): Promise<MediaStoryArcsPayload> {
  const { mediaType, externalId, title = '', altTitle = '', profileId, totalUnits = null } = input;
  const candidateTitles = [title, altTitle].map((s) => s.trim()).filter((s) => s.length >= 2);

  const [cacheRes, commRes, progRes] = await Promise.all([
    db.query(
      "SELECT source, source_url, arcs FROM media_story_arcs_cache WHERE media_type=$1 AND external_id=$2 AND cache_ver >= $3 AND fetched_at > now() - interval '30 days'",
      [mediaType, externalId, STORY_ARCS_CACHE_VERSION]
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

  let fandomArcs: StoryArcEntry[] = [];
  let source: MediaStoryArcsPayload['source'] = 'none';
  let sourceUrl = '';

  if (cacheRes.rowCount && cacheRes.rows[0]) {
    const row = cacheRes.rows[0];
    fandomArcs = Array.isArray(row.arcs) ? (row.arcs as StoryArcEntry[]) : [];
    source = row.source === 'fandom' ? 'fandom' : 'none';
    sourceUrl = String(row.source_url || '');
  } else if (candidateTitles.length > 0) {
    const fandomHit = await fetchFandomArcs(candidateTitles, mediaType).catch(() => null);
    if (fandomHit && fandomHit.arcs.length > 0) {
      fandomArcs = fandomHit.arcs;
      source = 'fandom';
      sourceUrl = fandomHit.sourceUrl;
    }

    await db
      .query(
        'INSERT INTO media_story_arcs_cache(media_type, external_id, title, source, source_url, arcs, cache_ver, fetched_at) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,now()) ON CONFLICT(media_type, external_id) DO UPDATE SET title=excluded.title, source=excluded.source, source_url=excluded.source_url, arcs=excluded.arcs, cache_ver=excluded.cache_ver, fetched_at=now()',
        [mediaType, externalId, candidateTitles[0].slice(0, 200), source, sourceUrl, JSON.stringify(fandomArcs), STORY_ARCS_CACHE_VERSION]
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

  const merged = [...communityArcs, ...fandomArcs].sort((a, b) => a.order - b.order);
  const finalSource: MediaStoryArcsPayload['source'] =
    fandomArcs.length > 0 ? 'fandom' : communityArcs.length > 0 ? 'community' : 'none';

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
      title: String(p.title || candidateTitles[0] || ''),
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
