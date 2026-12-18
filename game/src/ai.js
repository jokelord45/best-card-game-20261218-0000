// The Warden's brain. Three difficulties share one evaluator; they differ in how
// much of the future they bother to price in. The Warden's hand is face-up, so the
// player can always see exactly what it might do — the challenge is aether maths.

import { strength } from './cards.js';

export const DIFFICULTIES = [
  { id: 'apprentice', name: 'Apprentice', blurb: 'Plays on instinct. A gentle first duel.' },
  { id: 'adept', name: 'Adept', blurb: 'Wins cheaply, loses cheaply. The intended duel.' },
  { id: 'archmage', name: 'Archmage', blurb: 'Prices every aether and hunts lethal.' },
];

export const MODES = [
  { id: 'duel', name: 'Duel', life: 24, hand: 5, blurb: '24 life, five cards. The full duel.' },
  { id: 'blitz', name: 'Blitz', life: 14, hand: 4, blurb: '14 life, four cards. Over in a flash.' },
];

function affordable(hand, aether) {
  return hand.filter((c) => c.cost <= aether);
}

/** Score a responding card: damage dealt, aether spent, suit power, card kept. */
function responseScore(card, led, foeLife) {
  const mine = strength(card, led);
  const theirs = strength(led, card);
  if (mine > theirs) {
    const dmg = Math.max(1, mine - theirs) + (card.suit === 'ember' ? 1 : 0);
    let score = 10 + dmg * 3 - card.cost * 1.6 - card.rank * 0.35;
    if (card.suit === 'tide') score += 2.2;      // healing is worth real life
    if (card.suit === 'thorn') score += 1.8;     // shield soaks the next hit
    if (card.suit === 'gale') score += 1.5;      // aether now is options later
    if (dmg >= foeLife) score += 100;             // lethal ends the argument
    return score;
  }
  if (mine === theirs) return 2 - card.cost;      // a draw wastes the cheapest card
  // Losing: shed the least valuable card, but never gift a huge margin for free
  // when a slightly bigger card would blunt the damage.
  const taken = Math.max(1, theirs - mine);
  return -taken * 2.4 - card.rank * 0.5 - card.cost;
}

/** Score a leading card against the player's visible hand: how hard is it to answer? */
function leadScore(card, playerHand, playerAether, foeLife) {
  const answers = playerHand.filter((c) => c.cost <= playerAether);
  let bestReply = -Infinity; // from the player's side
  for (const reply of answers) bestReply = Math.max(bestReply, responseScore(reply, card, foeLife));
  // A lead nobody can answer profitably is gold; an expensive lead that still
  // loses is a donation. Price both.
  return -bestReply * 0.8 + card.rank * 0.45 - card.cost * 1.1;
}

/**
 * Pick the Warden's card. `led` is the player's card when responding, null when
 * leading. Returns null when nothing is affordable (the Warden must gather).
 */
export function chooseCard({ hand, aether, led, playerHand, playerAether, playerLife, difficulty, rand }) {
  const options = affordable(hand, aether);
  if (!options.length) return null;
  if (difficulty === 'apprentice') {
    // Mostly instinct: random, with a slight pull toward bigger cards.
    const weighted = options.flatMap((c) => Array(1 + Math.floor(c.rank / 4)).fill(c));
    return weighted[Math.floor(rand() * weighted.length)];
  }
  const scored = options.map((card) => ({
    card,
    score: led
      ? responseScore(card, led, playerLife)
      : leadScore(card, playerHand, playerAether, playerLife),
  }));
  scored.sort((a, b) => b.score - a.score);
  if (difficulty === 'adept') {
    // Good but human: sometimes takes the second-best line.
    if (scored.length > 1 && rand() < 0.22) return scored[1].card;
    return scored[0].card;
  }
  return scored[0].card; // archmage: always the priced optimum
}
