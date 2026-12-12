import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAspectDemandFromTaste,
  detectSentenceAspects,
  sanitizeReviewText,
  splitReviewSentences,
  synthesizeSeerExplanation,
  type SeerReviewInput,
} from '../packages/engine/src/seer.ts';

test('SEER sanitizer strips AniList spoiler blocks, embeds, and spoiler sentences', () => {
  const raw = [
    'The hand-drawn cel animation and cinematography look stunning throughout the entire series.',
    '~!Spike dies at the end of the final episode after the big fight.!~',
    'img420(https://example.com/pic.jpg) The iconic jazz soundtrack by Yoko Kanno elevates every single action scene.',
    'In the final episode he gets killed by his former partner.',
  ].join(' ');
  const cleaned = sanitizeReviewText(raw);
  assert.ok(!cleaned.includes('Spike dies'));
  assert.ok(!cleaned.includes('img420'));
  const sents = splitReviewSentences(raw);
  assert.equal(sents.length, 2);
  assert.ok(sents.some((s) => s.includes('cinematography')));
  assert.ok(sents.some((s) => s.includes('jazz soundtrack')));
});

test('SEER buildAspectDemandFromTaste aligns aspect demand with Discovery Mode and Taste DNA', () => {
  const eyeDemand = buildAspectDemandFromTaste({
    mode: 'eyecandy',
    denseVisualSim: 0.48,
    genres: ['Action', 'Sci-Fi'],
    themes: ['Space'],
  });
  assert.equal(eyeDemand.visual, 1);
  assert.equal(eyeDemand.atmosphere, 1);

  const contentDemand = buildAspectDemandFromTaste({
    mode: 'content',
    denseVisualSim: 0.1,
    genres: ['Action', 'Sci-Fi'],
    themes: ['Adult Cast', 'Space'],
  });
  assert.equal(contentDemand.story, 1);
  assert.equal(contentDemand.characters, 1);
  assert.equal(contentDemand.theme, 1);
});

test('SEER-Greedy prefers a single coherent high-compatibility review covering multiple demanded aspects', () => {
  const reviews: SeerReviewInput[] = [
    {
      id: 1,
      author: 'CoherentCritic',
      score: 95,
      rating: 48,
      ratingAmount: 50,
      source: 'AniList',
      body: [
        'The episodic story weaves together existential sci-fi themes with razor-sharp writing and memorable arcs.',
        'Its iconic jazz soundtrack and blues score elevate every space bounty hunt into pure cinema.',
        'The fluid hand-drawn animation and noir cinematography make every frame feel timeless and gorgeous.',
      ].join(' '),
    },
    {
      id: 2,
      author: 'FragmentOne',
      score: 70,
      rating: 5,
      ratingAmount: 10,
      source: 'AniList',
      body: 'The story has several episodic arcs that gradually develop the wider world.',
    },
    {
      id: 3,
      author: 'FragmentTwo',
      score: 72,
      rating: 4,
      ratingAmount: 10,
      source: 'AniList',
      body: 'The music uses a memorable jazz soundtrack with lively brass melodies.',
    },
    {
      id: 4,
      author: 'FragmentThree',
      score: 68,
      rating: 3,
      ratingAmount: 10,
      source: 'AniList',
      body: 'The hand-drawn animation and visual direction look fluid and detailed.',
    },
  ];

  const res = synthesizeSeerExplanation(reviews, { story: 1, music: 1, visual: 1 }, { extraThemeTerms: ['Space', 'Sci-Fi'] });
  assert.equal(res.coverage, 1);
  assert.equal(res.sentences.length, 3);
  assert.equal(res.reviewsUsed, 1);
  assert.equal(res.sentences[0].author, 'CoherentCritic');
  assert.ok(res.overallCost > 0);
});

test('SEER-Greedy filters out harsh negative sentences when target recommendation is positive', () => {
  const reviews: SeerReviewInput[] = [
    {
      id: 10,
      author: 'Hater',
      score: 30,
      rating: 2,
      ratingAmount: 20,
      source: 'Jikan',
      body: 'The story is terribly boring, weak, and utterly disappointing with flat characters.',
    },
    {
      id: 11,
      author: 'Fan',
      score: 92,
      rating: 30,
      ratingAmount: 32,
      source: 'AniList',
      body: 'The sharp writing and episodic story create an unforgettable cast of complex characters.',
    },
  ];
  const res = synthesizeSeerExplanation(reviews, { story: 1 }, { targetPositive: true });
  assert.equal(res.sentences.length, 1);
  assert.equal(res.sentences[0].author, 'Fan');
  assert.ok(detectSentenceAspects(res.sentences[0].text).includes('story'));
});

test('SEER-Greedy degrades cleanly when no reviews exist', () => {
  const res = synthesizeSeerExplanation([], { story: 1, visual: 1 });
  assert.equal(res.sentences.length, 0);
  assert.equal(res.coverage, 0);
  assert.equal(res.synthesizedText, '');
});
