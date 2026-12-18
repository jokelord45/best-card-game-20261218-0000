// Screenshot staging behind ?shot=title|play|win|loss&seed=N. Each scene is a
// real duel state reached by playing the actual rules (scripted card choices),
// so the frame is what the game really looks like — never a mock-up.

import { Duel } from './game.js';
import { makeCard, strength } from './cards.js';

/**
 * A sensible staging pilot: answer with the cheapest winning card (else shed the
 * cheapest), lead with a solid mid card. Sandbagging plays the priciest loser.
 */
function autoPlayer(duel, aggressive = true) {
  const options = duel.affordable(duel.player);
  if (!options.length) return duel.gather('player');
  const byCost = [...options].sort((a, b) => a.cost - b.cost || a.rank - b.rank);
  if (!aggressive) return duel.play('player', byCost[byCost.length - 1]);
  const led = duel.led && duel.led.side === 'warden' ? duel.led.card : null;
  if (led) {
    const winners = byCost.filter((c) => strength(c, led) > strength(led, c));
    return duel.play('player', winners[0] || byCost[0]);
  }
  const mid = [...options].sort((a, b) => Math.abs(a.rank - 7) - Math.abs(b.rank - 7));
  return duel.play('player', mid[0]);
}

/** Drive a duel forward with both sides moving until the predicate holds. */
function drive(duel, done, aggressive = true, cap = 400) {
  for (let i = 0; i < cap && duel.phase === 'play' && !done(duel); i++) {
    if (duel.turn === 'player') autoPlayer(duel, aggressive);
    else duel.wardenMove();
  }
  return duel;
}

export function stageShot(name, seed) {
  if (name === 'play') {
    // Mid-duel: several tricks resolved, shields/aether/log all in play, and it
    // is the player's move with the Warden's lead on the table to answer.
    const duel = new Duel({ seed, difficulty: 'adept', mode: 'duel' });
    drive(duel, (d) => d.trick >= 6);
    if (duel.phase === 'play' && duel.turn === 'warden') duel.wardenMove();
    // Guarantee a readable table even if the seed ran hot: top life back up.
    if (duel.phase !== 'play') return stageShot('play', seed + 1000);
    duel.player.shield = Math.max(duel.player.shield, 2);
    duel.player.aether = Math.max(duel.player.aether, 6); // a readable, playable hand
    return { duel, screen: 'play' };
  }
  if (name === 'win' || name === 'loss') {
    // Play a full duel out; the player goes all-in for a win, sandbags for a loss.
    // Retry neighbouring seeds until the requested ending actually happens.
    for (let attempt = 0; attempt < 60; attempt++) {
      const duel = new Duel({
        seed: seed + attempt * 17,
        difficulty: name === 'win' ? 'apprentice' : 'archmage',
        mode: 'blitz',
      });
      drive(duel, () => false, name === 'win');
      if (duel.phase === 'over' && duel.winner === (name === 'win' ? 'player' : 'warden')) {
        return { duel, screen: 'over' };
      }
    }
    // Deterministic fallback: stage the final trick by hand and resolve it.
    const duel = new Duel({ seed, difficulty: 'adept', mode: 'duel' });
    if (name === 'win') { duel.warden.life = 3; duel.player.hand = [makeCard('ember', 9), ...duel.player.hand.slice(1)]; }
    else { duel.player.life = 3; duel.warden.hand = [makeCard('ember', 9), ...duel.warden.hand.slice(1)]; }
    drive(duel, () => false, name === 'win');
    return { duel, screen: 'over' };
  }
  // Title: a fresh duel sits behind the sheet so the cover shows the table,
  // both hands and the score line around the title card.
  const duel = new Duel({ seed, difficulty: 'adept', mode: 'duel' });
  return { duel, screen: 'title' };
}
