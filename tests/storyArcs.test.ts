import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCatchUpDelta,
  extractArcsFromWikiExtract,
  extractRangeLabel,
  splitPremiseAndRecap,
} from '../apps/api/src/storyArcs.ts';

test('extractRangeLabel parses chapter, episode, and volume ranges', () => {
  assert.equal(extractRangeLabel('Jeju Island Arc (Chapters 90-110)', '', 'manga'), 'Ch. 90-110');
  assert.equal(extractRangeLabel('Shibuya Incident', 'Covers Episodes 30 to 47 of the anime.', 'anime'), 'Ep. 30–47');
  assert.equal(extractRangeLabel('Prologue', 'First volume introduction (Vol. 1–2).', 'manga'), 'Vol. 1–2');
});

test('splitPremiseAndRecap separates 1-sentence spoiler-safe hook from fuller recap', () => {
  const { premise, recapSummary } = splitPremiseAndRecap(
    'Jinwoo enters the double dungeon with a low-rank party. Inside, the statue room activates deadly trials. He barely survives and awakens the System.'
  );
  assert.equal(premise, 'Jinwoo enters the double dungeon with a low-rank party.');
  assert.ok(recapSummary.includes('awakens the System'));
});

test('extractArcsFromWikiExtract builds structured Story Arc cards and skips non-story sections', () => {
  const sampleExtract = `
== Plot ==
Overview of the series.

=== Double Dungeon Arc (Ch. 1–12) ===
Sung Jinwoo is known as the weakest hunter of all mankind. During a routine D-rank raid, his party discovers a hidden temple with deadly rules. Jinwoo stays behind and unlocks the mysterious System.

=== Jeju Island Arc (Ch. 90–110) ===
A joint Korean and Japanese S-Rank raid team launches an operation to reclaim Jeju Island from mutated ants. When the Ant King ambushes the hunters, Jinwoo teleports in and defeats it in single combat.

== Reception ==
The manhwa won multiple awards worldwide and sold millions of copies.
`;
  const arcs = extractArcsFromWikiExtract(sampleExtract, 'manga', 'wikipedia', 'https://en.wikipedia.org/wiki/Solo_Leveling');
  assert.equal(arcs.length, 2);
  assert.equal(arcs[0].title, 'Double Dungeon Arc');
  assert.equal(arcs[0].rangeLabel, 'Ch. 1–12');
  assert.equal(arcs[1].title, 'Jeju Island Arc');
  assert.equal(arcs[1].rangeLabel, 'Ch. 90–110');
  assert.ok(arcs[1].recapSummary.includes('Ant King'));
});

test('computeCatchUpDelta calculates new units and lapsed status accurately', () => {
  const now = Date.parse('2026-12-14T12:00:00Z');
  const stale = computeCatchUpDelta({
    currentUnit: 85,
    totalUnits: 120,
    updatedAt: '2026-11-01T12:00:00Z',
    nowMs: now,
  });
  assert.equal(stale.newUnitsAvailable, 35);
  assert.equal(stale.daysSinceUpdate, 43);
  assert.equal(stale.isLapsed, true);

  const fresh = computeCatchUpDelta({
    currentUnit: 24,
    totalUnits: 24,
    updatedAt: '2026-12-13T12:00:00Z',
    nowMs: now,
  });
  assert.equal(fresh.newUnitsAvailable, 0);
  assert.equal(fresh.daysSinceUpdate, 1);
  assert.equal(fresh.isLapsed, false);
});
