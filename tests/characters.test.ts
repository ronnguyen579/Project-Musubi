import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractEarlyPremiseBio,
  inferEarlyRelationships,
  type MediaCharacterItem,
} from '../apps/api/src/characters.ts';

test('extractEarlyPremiseBio strips AniList spoilers, stat tables, and late-story spoiler sentences', () => {
  const raw = [
    'Age: 27',
    'Height: 185 cm',
    'Status: Deceased',
    'Spike Spiegel is a laid-back bounty hunter traveling across space aboard the Bebop with his partner Jet Black.',
    '~!In the final episode he dies fighting Vicious.!~',
    'He later turns out to be the mastermind behind the syndicate.',
  ].join('\n');

  const bio = extractEarlyPremiseBio(raw);
  assert.ok(bio.includes('Spike Spiegel is a laid-back bounty hunter'));
  assert.ok(!bio.includes('Deceased'));
  assert.ok(!bio.includes('Vicious'));
  assert.ok(!bio.includes('mastermind'));
});

test('inferEarlyRelationships extracts spoiler-free partner/crewmate bonds from opening bios and synopsis', () => {
  const chars: MediaCharacterItem[] = [
    {
      id: 1,
      name: 'Spike Spiegel',
      nativeName: 'スパイク・スピーゲル',
      role: 'MAIN',
      imageUrl: 'https://example.com/spike.jpg',
      voiceActor: 'Koichi Yamadera',
      earlyBio: 'Spike Spiegel is a bounty hunter traveling aboard the Bebop with his partner Jet Black.',
    },
    {
      id: 2,
      name: 'Jet Black',
      nativeName: 'ジェット・ブラック',
      role: 'MAIN',
      imageUrl: 'https://example.com/jet.jpg',
      voiceActor: 'Unsho Ishizuka',
      earlyBio: 'Jet Black is the captain and former cop who owns the spaceship Bebop.',
    },
    {
      id: 3,
      name: 'Faye Valentine',
      nativeName: 'フェイ・ヴァレンタイン',
      role: 'MAIN',
      imageUrl: 'https://example.com/faye.jpg',
      voiceActor: 'Megumi Hayashibara',
      earlyBio: 'Faye Valentine is a sly gambler who joins the crew aboard the Bebop alongside Spike.',
    },
  ];

  const rels = inferEarlyRelationships(chars, 'Spike Spiegel and Jet Black travel across space as bounty hunters.');
  assert.ok(rels.length >= 2);
  const spikeJet = rels.find((r) => (r.fromId === 1 && r.toId === 2) || (r.fromId === 2 && r.toId === 1));
  assert.ok(spikeJet);
  assert.equal(spikeJet.label, 'Partner');
  const fayeSpike = rels.find((r) => (r.fromId === 3 && r.toId === 1) || (r.fromId === 1 && r.toId === 3));
  assert.ok(fayeSpike);
  assert.equal(fayeSpike.label, 'Crewmate');
});

test('inferEarlyRelationships falls back to Main Cast Co-Lead when multiple MAIN characters lack explicit mentions', () => {
  const chars: MediaCharacterItem[] = [
    { id: 10, name: 'Frieren', nativeName: '', role: 'MAIN', imageUrl: '', voiceActor: null, earlyBio: 'An immortal elf mage.' },
    { id: 11, name: 'Fern', nativeName: '', role: 'MAIN', imageUrl: '', voiceActor: null, earlyBio: 'A young human mage.' },
  ];
  const rels = inferEarlyRelationships(chars, '');
  assert.equal(rels.length, 1);
  assert.equal(rels[0].label, 'Main Cast Co-Lead');
});
