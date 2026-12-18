// Card definitions for Emberfall Duels: four elemental suits in a beating cycle,
// ranks 1-10, and aether costs. Everything here is original to this game.

// The cycle: Ember scorches Thorn, Thorn roots Gale, Gale scatters Tide,
// Tide quenches Ember. A card whose suit beats the opposing suit fights at +3.
export const SUITS = [
  { id: 'ember', name: 'Ember', glyph: '▲', color: '#ff7a45', deep: '#8a2b12', beats: 'thorn',
    power: 'Burn: +1 damage when it wins', verb: 'scorches' },
  { id: 'thorn', name: 'Thorn', glyph: '✿', color: '#7fd069', deep: '#245c2a', beats: 'gale',
    power: 'Ward: gain 2 shield when it wins', verb: 'roots' },
  { id: 'gale', name: 'Gale', glyph: '≋', color: '#ffd166', deep: '#8a5a12', beats: 'tide',
    power: 'Gust: gain 2 aether when it wins', verb: 'scatters' },
  { id: 'tide', name: 'Tide', glyph: '●', color: '#4cc9f0', deep: '#144a6b', beats: 'ember',
    power: 'Mend: heal 2 when it wins', verb: 'quenches' },
];

export const SUIT_BY_ID = Object.fromEntries(SUITS.map((s) => [s.id, s]));

// Original card names per suit, one per rank 1..10.
const NAMES = {
  ember: ['Spark Imp', 'Cinder Dart', 'Coal Hound', 'Flame Juggler', 'Ash Knight',
    'Magma Serpent', 'Cinder Lance', 'Pyre Herald', 'Sunforge Giant', 'Heart of the Volcano'],
  thorn: ['Seed Sprite', 'Briar Pup', 'Moss Tortoise', 'Vine Dancer', 'Bramble Stag',
    'Elder Sapling', 'Thorn Captain', 'Grove Matriarch', 'Ancient Treant', 'Worldroot Titan'],
  gale: ['Dust Mote', 'Zephyr Finch', 'Kite Runner', 'Whirl Pup', 'Storm Dancer',
    'Cyclone Mare', 'Gale Lancer', 'Thunder Herald', 'Sky Leviathan', 'Eye of the Tempest'],
  tide: ['Droplet', 'Puddle Frog', 'Reef Crab', 'Mist Weaver', 'Wave Rider',
    'Kelp Serpent', 'Tide Caller', 'Abyss Lantern', 'Maelstrom Whale', 'Heart of the Deep'],
};

/** Aether cost of a rank: cheap tricks stay cheap, giants are an investment. */
export function costOf(rank) {
  return Math.ceil(rank / 2);
}

/** Effective strength of `card` against `opponent` (suit advantage +3). */
export function strength(card, opponent) {
  if (!opponent) return card.rank;
  return card.rank + (SUIT_BY_ID[card.suit].beats === opponent.suit ? 3 : 0);
}

let nextId = 1;
export function makeCard(suit, rank) {
  return { id: nextId++, suit, rank, cost: costOf(rank), name: NAMES[suit][rank - 1] };
}

/** A fresh 40-card deck: every suit, ranks 1-10. */
export function buildDeck() {
  const deck = [];
  for (const suit of SUITS) for (let rank = 1; rank <= 10; rank++) deck.push(makeCard(suit.id, rank));
  return deck;
}

/** Deterministic RNG (mulberry32) so ?seed= screenshots and tests repeat exactly. */
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(deck, rand) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
