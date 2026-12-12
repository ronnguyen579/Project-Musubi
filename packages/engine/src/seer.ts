// ============================================================================
// SEER-Greedy: Synthesizing Aspect-Driven Recommendation Explanations from Reviews
// Adapted from Trung-Hoang Le & Hady W. Lauw (IJCAI-20, pp. 2427-2434).
// Pure TypeScript post-hoc synthesizer using TF-IDF cosine representativeness
// (Table 4) and reviewer-level coherence + sentiment contextualization.
// ============================================================================

export type SeerAspect = 'story' | 'visual' | 'music' | 'characters' | 'atmosphere' | 'theme';

export const SEER_ASPECT_LABELS: Record<SeerAspect, { en: string; vi: string }> = {
  story: { en: 'Story & Writing', vi: 'Cốt truyện & Kịch bản' },
  visual: { en: 'Visuals & Animation', vi: 'Mỹ thuật & Hoạt họa' },
  music: { en: 'Music & Sound', vi: 'Âm nhạc & OST' },
  characters: { en: 'Characters', vi: 'Nhân vật' },
  atmosphere: { en: 'Atmosphere & Pacing', vi: 'Không khí & Nhịp độ' },
  theme: { en: 'Themes & Genre', vi: 'Chủ đề & Thể loại' },
};

export interface SeerReviewInput {
  id: string | number;
  author: string;
  score: number | null; // 0..100 normalized
  rating?: number; // helpful upvotes
  ratingAmount?: number; // total votes
  summary?: string;
  body: string;
  source: 'AniList' | 'Jikan' | 'VNDB' | 'Community';
}

export type SeerAspectDemand = Partial<Record<SeerAspect, number>>;

export interface SeerSentencePick {
  text: string;
  aspect: SeerAspect;
  aspectLabel: string;
  author: string;
  reviewId: string | number;
  reviewScore: number | null;
  source: string;
  representativeness: number; // 0..1 higher is more representative
}

export interface SeerSynthesisResult {
  sentences: SeerSentencePick[];
  synthesizedText: string;
  demandedAspects: SeerAspect[];
  coveredAspects: SeerAspect[];
  coverage: number; // 0..1
  reviewsUsed: number;
  totalReviewsScanned: number;
  totalSentencesScanned: number;
  coherenceCost: number;
  representativenessCost: number;
  overallCost: number;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'with', 'this', 'that', 'into', 'from', 'their',
  'they', 'have', 'has', 'was', 'were', 'been', 'being', 'about', 'there', 'their',
  'which', 'would', 'could', 'should', 'what', 'when', 'where', 'while', 'very',
  'really', 'just', 'like', 'more', 'most', 'much', 'many', 'some', 'such', 'than',
  'then', 'them', 'these', 'those', 'also', 'only', 'even', 'well', 'still', 'here',
  'your', 'you', 'our', 'its', 'but', 'not', 'can', 'all', 'any', 'one', 'two',
  'show', 'anime', 'series', 'watch', 'watching', 'watched', 'does', 'dont', 'did',
  'make', 'makes', 'made', 'feel', 'feels', 'felt', 'get', 'gets', 'got', 'every',
]);

const ASPECT_LEXICON: Record<SeerAspect, RegExp> = {
  story: /\b(story|plot|narrative|writing|written|script|arc|arcs|episodic|storytelling|premise|dialogue|screenplay|twist|conflict|world[\s-]?building|episodes?|masterpiece|journey|world)\b/i,
  visual: /\b(animation|animated|art\s*style|artstyle|artwork|art|visual|visuals|cinematography|aesthetic|aesthetics|palette|color|colors|colour|lighting|sakuga|direction|directing|frames?|scenery|background|backgrounds|choreography|fluid|gorgeous|stunning|hand[\s-]?drawn|cel|style)\b/i,
  music: /\b(music|soundtrack|ost|score|composer|jazz|blues|rock|song|songs|opening|ending|op|ed|audio|sound\s*design|sound|voice\s*acting|voice|seiyuu|melody|piano|orchestra|acoustic|tracks?)\b/i,
  characters: /\b(character|characters|protagonist|cast|chemistry|dynamic|dynamics|development|backstory|personality|personalities|ensemble|hero|heroine|villain|antagonist|relatable|growth|relationships?)\b/i,
  atmosphere: /\b(atmosphere|atmospheric|vibe|vibes|mood|tone|melanchol\w*|nostalg\w*|immersive|pacing|chill|dreamy|noir|bittersweet|emotional|heartwarming|intense|tense|thrilling|unforgettable|cozy|bleak|dark\s+tone|relaxing|funny|humor|comedy|experience|classic)\b/i,
  theme: /\b(theme|themes|existential|philosoph\w*|psychological|sci[\s-]?fi|cyberpunk|space|action|fights?|romance|comedy|drama|fantasy|mystery|thriller|horror|slice\s+of\s+life|mecha|historical|supernatural|adventure|satire|coming\s+of\s+age|humanity|loneliness|identity|freedom)\b/i,
};

const POS_WORDS = /\b(great|amazing|brilliant|masterpiece|incredible|fantastic|superb|excellent|phenomenal|gorgeous|stunning|beautiful|iconic|compelling|memorable|captivating|outstanding|wonderful|solid|engaging|unique|top[\s-]?notch|impressive|seamless|effortless|heartfelt|satisfying|rich|refined|clever|sharp|best|love|loved|shines|elevates|stands\s+out|timeless)\b/gi;
const NEG_WORDS = /\b(terrible|awful|boring|mediocre|bland|horrible|worst|disappointing|weak|shallow|cliche|clichéd|forgettable|messy|rushed|sloppy|annoying|tedious|dragged|uninspired|poorly|garbage|trash|overrated|flat|lifeless|generic|underwhelming|hate|hated)\b/gi;

const SPOILER_RE = /\b(spoiler|spoilers|dies\s+at|killed\s+by|kills\s+him|kills\s+her|in\s+the\s+final\s+episode|in\s+the\s+last\s+episode|ending\s+reveals|final\s+twist|turns\s+out\s+to\s+be|sacrifices\s+(himself|herself|themselves)|gets\s+killed|betrays\s+the|murdered\s+by|true\s+culprit)\b/i;
const META_NOISE_RE = /\b(in\s+this\s+review|my\s+review|read\s+the\s+full|click\s+here|thank\s+you\s+for\s+reading|spoiler\s+warning|disclaimer|final\s+verdict|overall\s+rating|pros\s*:|cons\s*:|tl;dr|tldr|\d+\s*\/\s*10)\b/i;

export function sanitizeReviewText(raw: string): string {
  return String(raw || '')
    // Strip AniList spoiler blocks ~!...!~
    .replace(/~!([\s\S]*?)!~/g, ' ')
    // Strip AniList image/youtube embeds
    .replace(/img\d*\([^)]*\)/gi, ' ')
    .replace(/youtube\([^)]*\)/gi, ' ')
    .replace(/webm\([^)]*\)/gi, ' ')
    // Strip markdown links [label](url) -> label
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    // Strip raw URLs
    .replace(/https?:\/\/\S+/g, ' ')
    // Strip HTML tags
    .replace(/<[^>]+>/g, ' ')
    // Strip markdown headings/formatting while turning paragraph breaks into sentence boundaries
    .replace(/^#{1,6}\s+.*$/gm, ' ')
    .replace(/[*_~`>|]/g, '')
    .replace(/\r?\n{2,}/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitReviewSentences(raw: string): string[] {
  const cleaned = sanitizeReviewText(raw);
  if (!cleaned) return [];
  // Protect common abbreviations before splitting
  const guarded = cleaned
    .replace(/\b(Mr|Mrs|Ms|Dr|Prof|St|vs|ep|vol|ch|no|etc)\./gi, '$1<DOT>');
  const chunks = guarded.split(/(?<=[.!?])\s+(?=[A-Z0-9"“'])/);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const chunk of chunks) {
    const s = chunk.replace(/<DOT>/g, '.').replace(/\s+/g, ' ').trim();
    if (s.length < 28 || s.length > 340) continue;
    const words = s.split(/\s+/);
    if (words.length < 5) continue;
    // Reject all-caps shouting or heavy punctuation noise
    const letters = s.replace(/[^a-zA-Z]/g, '');
    if (letters.length < 20) continue;
    const upperCount = (s.match(/[A-Z]/g) || []).length;
    if (upperCount / letters.length > 0.55) continue;
    if (SPOILER_RE.test(s) || META_NOISE_RE.test(s)) continue;
    const normKey = s.toLowerCase();
    if (seen.has(normKey)) continue;
    seen.add(normKey);
    out.push(s);
  }
  return out;
}

export function detectSentenceAspects(sentence: string, extraThemeTerms: string[] = []): SeerAspect[] {
  const aspects: SeerAspect[] = [];
  (Object.keys(ASPECT_LEXICON) as SeerAspect[]).forEach((aspect) => {
    if (ASPECT_LEXICON[aspect].test(sentence)) {
      aspects.push(aspect);
    }
  });
  if (!aspects.includes('theme') && extraThemeTerms.length > 0) {
    const lower = sentence.toLowerCase();
    if (extraThemeTerms.some((t) => t.length >= 4 && lower.includes(t.toLowerCase()))) {
      aspects.push('theme');
    }
  }
  return aspects;
}

function estimateSentenceSentiment(sentence: string, reviewScore: number | null): number {
  const pos = (sentence.match(POS_WORDS) || []).length;
  const neg = (sentence.match(NEG_WORDS) || []).length;
  const lexScore = pos + neg > 0 ? (pos - neg) / (pos + neg) : 0;
  const ratingBias = reviewScore !== null && Number.isFinite(reviewScore) ? (reviewScore - 65) / 35 : 0.25;
  return Math.max(-1, Math.min(1, 0.65 * lexScore + 0.35 * Math.max(-1, Math.min(1, ratingBias))));
}

function tokenizeForTfIdf(text: string): string[] {
  const raw = text.toLowerCase().match(/[a-z0-9]{2,}/g) ?? [];
  return raw.filter((w) => !STOP_WORDS.has(w));
}

function buildSentenceTfIdfVectors(sentences: string[]): Map<string, number>[] {
  const tokenized = sentences.map(tokenizeForTfIdf);
  const df = new Map<string, number>();
  for (const words of tokenized) {
    for (const w of new Set(words)) {
      df.set(w, (df.get(w) ?? 0) + 1);
    }
  }
  const N = Math.max(1, sentences.length);
  return tokenized.map((words) => {
    const tf = new Map<string, number>();
    for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1);
    const vec = new Map<string, number>();
    let sq = 0;
    for (const [w, count] of tf) {
      const val = (1 + Math.log(count)) * (Math.log((N + 1) / ((df.get(w) ?? 1) + 1)) + 1);
      vec.set(w, val);
      sq += val * val;
    }
    const norm = Math.sqrt(sq);
    if (norm > 0) {
      for (const [w, val] of vec) vec.set(w, val / norm);
    }
    return vec;
  });
}

function sparseCosine(a: Map<string, number>, b: Map<string, number>): number {
  let sum = 0;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  for (const [k, v] of small) {
    const bv = big.get(k);
    if (bv !== undefined) sum += v * bv;
  }
  return Math.max(0, Math.min(1, sum));
}

/**
 * Derives SEER Aspect Demand D from user's Taste DNA mode, dense visual match,
 * and item's genres/themes so the synthesized explanation highlights what THIS user cares about.
 */
export function buildAspectDemandFromTaste(input: {
  mode: 'eyecandy' | 'content' | 'lapsed';
  denseVisualSim: number | null;
  genres: string[];
  themes: string[];
  maxSentences?: number;
}): SeerAspectDemand {
  const hasMusicCue =
    input.genres.some((g) => /music/i.test(g)) ||
    input.themes.some((t) => /music|performing arts|idol|jazz/i.test(t));
  const hasAtmosphereCue =
    input.genres.some((g) => /slice of life|mystery|horror|suspense|sci-fi|fantasy/i.test(g)) ||
    input.themes.some((t) => /iyashikei|cyberpunk|space|psychological|historical|noir/i.test(t));

  const demand: SeerAspectDemand = {};
  const maxS = Math.max(2, Math.min(4, input.maxSentences ?? 3));

  if (input.mode === 'eyecandy' || (input.denseVisualSim !== null && input.denseVisualSim >= 0.32)) {
    demand.visual = 1;
    demand.atmosphere = 1;
    if (maxS >= 3) {
      if (hasMusicCue) demand.music = 1;
      else demand.story = 1;
    }
  } else if (input.mode === 'content') {
    demand.story = 1;
    demand.characters = 1;
    if (maxS >= 3) {
      if (hasMusicCue) demand.music = 1;
      else if (hasAtmosphereCue) demand.theme = 1;
      else demand.visual = 1;
    }
  } else {
    // Lapsed user: balance story hook + atmosphere/music + visual identity
    demand.story = 1;
    demand.atmosphere = 1;
    if (maxS >= 3) {
      if (hasMusicCue) demand.music = 1;
      else demand.characters = 1;
    }
  }

  return demand;
}

interface CandidateSentence {
  idx: number;
  reviewIdx: number;
  text: string;
  aspects: SeerAspect[];
  sentiment: number;
}

/**
 * Algorithm 1 (SEER-Greedy) from Le & Lauw (IJCAI-20):
 * Minimizes c_cost(tau) + r_cost(tau) subject to aspect demand D,
 * prioritizing reviews covering the most unmet aspects at lowest average covering cost.
 */
export function synthesizeSeerExplanation(
  reviews: SeerReviewInput[],
  demand: SeerAspectDemand,
  options?: {
    extraThemeTerms?: string[];
    targetPositive?: boolean;
  }
): SeerSynthesisResult {
  const demandedEntries = (Object.entries(demand) as Array<[SeerAspect, number]>).filter(
    ([, count]) => Number.isFinite(count) && count > 0
  );
  const demandedAspects: SeerAspect[] = [];
  for (const [asp, count] of demandedEntries) {
    for (let i = 0; i < count; i++) demandedAspects.push(asp);
  }

  const emptyResult: SeerSynthesisResult = {
    sentences: [],
    synthesizedText: '',
    demandedAspects,
    coveredAspects: [],
    coverage: 0,
    reviewsUsed: 0,
    totalReviewsScanned: reviews.length,
    totalSentencesScanned: 0,
    coherenceCost: 0,
    representativenessCost: 0,
    overallCost: 0,
  };

  if (!reviews.length || !demandedAspects.length) return emptyResult;

  const extraThemeTerms = options?.extraThemeTerms ?? [];
  const targetPositive = options?.targetPositive ?? true;

  // 1) Extract candidate aspect-bearing sentences from all reviews
  const candidates: CandidateSentence[] = [];
  const reviewMeta: Array<{ review: SeerReviewInput; theta: number; sentenceIdxs: number[] }> = [];

  for (let rIdx = 0; rIdx < reviews.length; rIdx++) {
    const rev = reviews[rIdx];
    const combinedText = [rev.summary || '', rev.body || ''].filter(Boolean).join('. ');
    const sentences = splitReviewSentences(combinedText).slice(0, 32);
    const revSentIdxs: number[] = [];

    for (const text of sentences) {
      const aspects = detectSentenceAspects(text, extraThemeTerms);
      if (!aspects.length) continue;
      const sentiment = estimateSentenceSentiment(text, rev.score);
      // Contextualize for sentiment compatibility (Section 4): avoid harsh negative quotes for a positive recommendation
      if (targetPositive && sentiment < -0.25) continue;
      const idx = candidates.length;
      candidates.push({ idx, reviewIdx: rIdx, text, aspects, sentiment });
      revSentIdxs.push(idx);
    }

    // Reviewer opening/coherence cost theta_{i'} (Equation 2 + Section 4 contextualization)
    // Lower theta = more compatible reviewer (positive rating alignment + community helpfulness)
    const helpfulRatio =
      rev.ratingAmount && rev.ratingAmount > 0
        ? Math.max(0, Math.min(1, (rev.rating ?? 0) / rev.ratingAmount))
        : 0.5;
    const scoreAlign =
      rev.score !== null && Number.isFinite(rev.score)
        ? targetPositive
          ? Math.max(0, Math.min(1, rev.score / 100))
          : Math.max(0, Math.min(1, 1 - rev.score / 100))
        : 0.7;
    // Scale theta to [0.22, 1.0] so coherent multi-aspect reviews are favored without overpowering representativeness
    const compatibility = 0.65 * scoreAlign + 0.35 * helpfulRatio;
    const theta = Number((1 - 0.78 * compatibility).toFixed(4));

    reviewMeta.push({ review: rev, theta, sentenceIdxs: revSentIdxs });
  }

  if (!candidates.length) return emptyResult;

  // 2) Compute TF-IDF vectors and pairwise representativeness cost delta_{s, s'} = (1 - cos(s, s')) / 2
  const tfidfVecs = buildSentenceTfIdfVectors(candidates.map((c) => c.text));
  const deltaCache = new Map<string, number>();
  const getDelta = (i: number, j: number): number => {
    if (i === j) return 0;
    const key = i < j ? `${i}:${j}` : `${j}:${i}`;
    let d = deltaCache.get(key);
    if (d === undefined) {
      d = (1 - sparseCosine(tfidfVecs[i], tfidfVecs[j])) / 2;
      deltaCache.set(key, d);
    }
    return d;
  };

  // Group candidate sentences by aspect
  const aspectPool = new Map<SeerAspect, number[]>();
  for (const c of candidates) {
    for (const asp of c.aspects) {
      const list = aspectPool.get(asp) ?? [];
      list.push(c.idx);
      aspectPool.set(asp, list);
    }
  }

  // 3) SEER-Greedy (Algorithm 1)
  const remainingDemand = new Map<SeerAspect, number>(demandedEntries);
  const usedReviews = new Set<number>();
  const selectedSentenceIdxs = new Set<number>();
  const picked: Array<{ cand: CandidateSentence; aspect: SeerAspect; avgDelta: number }> = [];
  let totalCoherenceCost = 0;

  // Track which sentences in S are still uncovered
  const uncovered = new Set<number>(candidates.map((c) => c.idx));

  while (remainingDemand.size > 0) {
    let bestChoice: {
      reviewIdx: number;
      picks: Array<{ cand: CandidateSentence; aspect: SeerAspect; avgDelta: number }>;
      coveredCount: number;
      coveredSet: Set<number>;
      aspectsCovered: number;
      avgCoveringCost: number;
      theta: number;
    } | null = null;

    for (let rIdx = 0; rIdx < reviewMeta.length; rIdx++) {
      if (usedReviews.has(rIdx)) continue;
      const meta = reviewMeta[rIdx];
      if (!meta.sentenceIdxs.length) continue;

      // For this review, pick the best sentence(s) for each unmet aspect it can express
      const localPicks: Array<{ cand: CandidateSentence; aspect: SeerAspect; avgDelta: number }> = [];
      const localUsedSent = new Set<number>();
      let repCostSum = 0;
      const localCovered = new Set<number>();

      for (const [asp, need] of remainingDemand) {
        const poolForAsp = (aspectPool.get(asp) ?? []).filter((idx) => uncovered.has(idx));
        const reviewAspCands = meta.sentenceIdxs.filter(
          (idx) => !selectedSentenceIdxs.has(idx) && !localUsedSent.has(idx) && candidates[idx].aspects.includes(asp)
        );
        if (!reviewAspCands.length) continue;

        // Rank sentences in this review for aspect `asp` by lowest average delta to uncovered same-aspect sentences
        const ranked = reviewAspCands
          .map((idx) => {
            const targetList = poolForAsp.length ? poolForAsp : [idx];
            let sumDelta = 0;
            for (const other of targetList) sumDelta += getDelta(idx, other);
            return { idx, sumDelta, avgDelta: sumDelta / targetList.length, coverCount: targetList.length };
          })
          .sort((a, b) => a.avgDelta - b.avgDelta || b.coverCount - a.coverCount);

        const take = Math.min(need, ranked.length);
        for (let k = 0; k < take; k++) {
          const chosen = ranked[k];
          localUsedSent.add(chosen.idx);
          localPicks.push({
            cand: candidates[chosen.idx],
            aspect: asp,
            avgDelta: chosen.avgDelta,
          });
          repCostSum += chosen.sumDelta;
          for (const other of poolForAsp) localCovered.add(other);
          localCovered.add(chosen.idx);
        }
      }

      if (!localPicks.length) continue;

      const coveredCount = Math.max(1, localCovered.size);
      const avgCoveringCost = (meta.theta + repCostSum) / coveredCount;
      const aspectsCovered = localPicks.length;

      // Algorithm 1 Line 4: maximize unmet aspects represented, then minimize average covering cost
      if (
        !bestChoice ||
        aspectsCovered > bestChoice.aspectsCovered ||
        (aspectsCovered === bestChoice.aspectsCovered && avgCoveringCost < bestChoice.avgCoveringCost)
      ) {
        bestChoice = {
          reviewIdx: rIdx,
          picks: localPicks,
          coveredCount,
          coveredSet: localCovered,
          aspectsCovered,
          avgCoveringCost,
          theta: meta.theta,
        };
      }
    }

    if (!bestChoice) break;

    usedReviews.add(bestChoice.reviewIdx);
    totalCoherenceCost += bestChoice.theta;
    for (const p of bestChoice.picks) {
      picked.push(p);
      selectedSentenceIdxs.add(p.cand.idx);
      const curNeed = remainingDemand.get(p.aspect) ?? 0;
      if (curNeed <= 1) remainingDemand.delete(p.aspect);
      else remainingDemand.set(p.aspect, curNeed - 1);
    }
    for (const cov of bestChoice.coveredSet) {
      uncovered.delete(cov);
    }
  }

  // Fallback fill: if some demanded aspects had 0 matching sentences in reviews, fill with highest-representative
  // remaining aspect sentence so explanation stays rich (up to demandedAspects.length)
  if (picked.length === 0 && candidates.length > 0) {
    let bestIdx = 0;
    let bestAvg = Infinity;
    for (let i = 0; i < candidates.length; i++) {
      let sum = 0;
      for (let j = 0; j < candidates.length; j++) sum += getDelta(i, j);
      const avg = sum / candidates.length;
      if (avg < bestAvg) {
        bestAvg = avg;
        bestIdx = i;
      }
    }
    const c = candidates[bestIdx];
    usedReviews.add(c.reviewIdx);
    totalCoherenceCost += reviewMeta[c.reviewIdx].theta;
    picked.push({ cand: c, aspect: c.aspects[0], avgDelta: bestAvg });
  }

  // Compute final r_cost(tau) using Equation 1 across same-aspect sentences
  let totalRepCost = 0;
  for (const sPrime of candidates) {
    let minD = Infinity;
    for (const p of picked) {
      if (sPrime.aspects.includes(p.aspect)) {
        const d = getDelta(p.cand.idx, sPrime.idx);
        if (d < minD) minD = d;
      }
    }
    if (Number.isFinite(minD)) totalRepCost += minD;
  }

  // Keep sentences ordered coherently: group by review first, then original order inside each review
  picked.sort((a, b) => a.cand.reviewIdx - b.cand.reviewIdx || a.cand.idx - b.cand.idx);

  const sentencesOut: SeerSentencePick[] = picked.map((p) => {
    const rev = reviewMeta[p.cand.reviewIdx].review;
    return {
      text: p.cand.text,
      aspect: p.aspect,
      aspectLabel: SEER_ASPECT_LABELS[p.aspect].en,
      author: rev.author,
      reviewId: rev.id,
      reviewScore: rev.score,
      source: rev.source,
      representativeness: Number(Math.max(0, Math.min(1, 1 - p.avgDelta)).toFixed(3)),
    };
  });

  const coveredAspects = sentencesOut.map((s) => s.aspect);
  const coverage = Number(
    Math.min(1, coveredAspects.filter((a) => demandedAspects.includes(a)).length / demandedAspects.length).toFixed(3)
  );

  return {
    sentences: sentencesOut,
    synthesizedText: sentencesOut.map((s) => s.text).join(' '),
    demandedAspects,
    coveredAspects,
    coverage,
    reviewsUsed: usedReviews.size,
    totalReviewsScanned: reviews.length,
    totalSentencesScanned: candidates.length,
    coherenceCost: Number(totalCoherenceCost.toFixed(4)),
    representativenessCost: Number(totalRepCost.toFixed(4)),
    overallCost: Number((totalCoherenceCost + totalRepCost).toFixed(4)),
  };
}
