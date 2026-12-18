// Emberfall Duels rules engine: pure state, no DOM. The renderer draws whatever
// this holds; main.js feeds it clicks and keys. Both hands are face-up — this is
// a duel of arithmetic and nerve, not hidden information.
//
// A trick: the leader plays a card (paying its aether cost), the other side
// answers. Higher effective strength (rank, +3 if your suit beats theirs) wins
// the trick and deals damage equal to the margin (minimum 1) to the loser,
// through shield first. The winning suit's power also fires. Leadership swaps
// every trick. Aether refills by 2 each trick; if you cannot afford any card
// you may Gather (+3 aether) instead of playing, conceding the trick's tempo.

import { buildDeck, shuffle, rng, strength, SUIT_BY_ID } from './cards.js';
import { chooseCard, MODES } from './ai.js';

export const AETHER_START = 5;
export const AETHER_PER_TRICK = 2;
export const AETHER_CAP = 10;
export const GATHER_GAIN = 3;

function duelist(life) {
  return { life, maxLife: life, shield: 0, aether: AETHER_START, hand: [], tricks: 0, streak: 0 };
}

export class Duel {
  constructor({ seed = 1, difficulty = 'adept', mode = 'duel' } = {}) {
    this.rand = rng(seed);
    this.difficulty = difficulty;
    this.mode = MODES.find((m) => m.id === mode) || MODES[0];
    this.deck = shuffle(buildDeck(), this.rand);
    this.discard = [];
    this.player = duelist(this.mode.life);
    this.warden = duelist(this.mode.life);
    this.trick = 1;
    this.leader = 'player';        // who leads the current trick
    this.led = null;               // { side, card } once the leader has played
    this.lastTrick = null;         // resolved trick, kept on the table to read
    this.phase = 'play';           // 'play' | 'over'
    this.winner = null;            // 'player' | 'warden'
    this.log = [];
    this.say(`The duel begins. You lead trick 1 — pick a card.`);
    for (let i = 0; i < this.mode.hand; i++) { this.draw(this.player); this.draw(this.warden); }
    this.sortHand(this.player);
    this.sortHand(this.warden);
  }

  say(text) {
    this.log.unshift(text);
    if (this.log.length > 6) this.log.length = 6;
  }

  sortHand(side) {
    side.hand.sort((a, b) => a.suit.localeCompare(b.suit) || a.rank - b.rank);
  }

  draw(side) {
    if (!this.deck.length) {
      this.deck = shuffle(this.discard.splice(0), this.rand);
      if (this.deck.length) this.say('The discard pile is reshuffled into a fresh deck.');
    }
    const card = this.deck.pop();
    if (card) side.hand.push(card);
    return card;
  }

  /** Whose move it is: the leader first, then the answerer. */
  get turn() {
    if (this.phase !== 'play') return null;
    if (!this.led) return this.leader;
    return this.leader === 'player' ? 'warden' : 'player';
  }

  affordable(side) {
    return side.hand.filter((c) => c.cost <= side.aether);
  }

  canPlay(sideName, card) {
    const side = this[sideName];
    return this.phase === 'play' && this.turn === sideName &&
      side.hand.includes(card) && card.cost <= side.aether;
  }

  /**
   * Play `card` for `sideName`. Returns an event describing what happened:
   * { type:'led' } or { type:'resolved', ... } — main.js animates from it.
   */
  play(sideName, card) {
    if (!this.canPlay(sideName, card)) return null;
    const side = this[sideName];
    side.hand.splice(side.hand.indexOf(card), 1);
    side.aether -= card.cost;
    if (!this.led) {
      this.led = { side: sideName, card };
      this.say(`${sideName === 'player' ? 'You lead' : 'The Warden leads'} ${card.name} (${card.rank} ${SUIT_BY_ID[card.suit].name}).`);
      return { type: 'led', side: sideName, card };
    }
    const ledSide = this.led.side;
    const ledCard = this.led.card;
    this.led = null;
    return this.resolve(ledSide, ledCard, sideName, card);
  }

  /** Gather aether instead of playing: only legal with no affordable card. */
  gather(sideName) {
    const side = this[sideName];
    if (this.phase !== 'play' || this.turn !== sideName || this.affordable(side).length) return null;
    side.aether = Math.min(AETHER_CAP, side.aether + GATHER_GAIN);
    this.say(`${sideName === 'player' ? 'You gather' : 'The Warden gathers'} aether (+${GATHER_GAIN}).`);
    if (!this.led) {
      // Gathering as leader passes the lead; the trick restarts with roles swapped.
      this.leader = sideName === 'player' ? 'warden' : 'player';
      return { type: 'gathered', side: sideName, passedLead: true };
    }
    // Gathering as answerer concedes: the led card wins unopposed for half margin.
    const ledSide = this.led.side;
    const ledCard = this.led.card;
    this.led = null;
    return this.resolve(ledSide, ledCard, sideName, null);
  }

  resolve(ledSide, ledCard, ansSide, ansCard) {
    const sides = { [ledSide]: ledCard, [ansSide]: ansCard };
    const pCard = sides.player;
    const wCard = sides.warden;
    const pStr = pCard ? strength(pCard, wCard) : 0;
    const wStr = wCard ? strength(wCard, pCard) : 0;
    let winner = null;
    let damage = 0;
    let powerText = '';
    if (pStr !== wStr) {
      winner = pStr > wStr ? 'player' : 'warden';
      const loser = winner === 'player' ? 'warden' : 'player';
      const winCard = winner === 'player' ? pCard : wCard;
      damage = Math.max(1, Math.abs(pStr - wStr)) + (winCard.suit === 'ember' ? 1 : 0);
      if (!ansCard) damage = Math.max(1, Math.ceil(damage / 2)); // unopposed: half
      const soaked = Math.min(this[loser].shield, damage);
      this[loser].shield -= soaked;
      this[loser].life -= damage - soaked;
      this[winner].tricks += 1;
      this[winner].streak += 1;
      this[loser].streak = 0;
      powerText = this.applyPower(winner, winCard);
      const adv = SUIT_BY_ID[winCard.suit].beats === (winner === 'player' ? wCard : pCard)?.suit;
      this.say(
        `${winner === 'player' ? 'You win' : 'Warden wins'} trick ${this.trick} ` +
        `${pStr}–${wStr}${adv ? ` (${SUIT_BY_ID[winCard.suit].name} ${SUIT_BY_ID[winCard.suit].verb}!)` : ''}: ` +
        `${damage} damage${soaked ? `, ${soaked} soaked by shield` : ''}.${powerText ? ' ' + powerText : ''}`,
      );
    } else {
      this.player.streak = 0;
      this.warden.streak = 0;
      this.say(`Trick ${this.trick} is a draw at ${pStr}–${wStr}. No damage.`);
    }
    if (pCard) this.discard.push(pCard);
    if (wCard) this.discard.push(wCard);
    this.lastTrick = { playerCard: pCard, wardenCard: wCard, pStr, wStr, winner, damage };
    // Refill hands and aether, swap the lead, advance the trick counter.
    while (this.player.hand.length < this.mode.hand) this.draw(this.player);
    while (this.warden.hand.length < this.mode.hand) this.draw(this.warden);
    this.sortHand(this.player);
    this.sortHand(this.warden);
    for (const side of [this.player, this.warden]) {
      side.aether = Math.min(AETHER_CAP, side.aether + AETHER_PER_TRICK);
    }
    this.trick += 1;
    this.leader = this.leader === 'player' ? 'warden' : 'player';
    if (this.player.life <= 0 || this.warden.life <= 0) {
      this.phase = 'over';
      this.winner = this.warden.life <= 0 && this.player.life > 0 ? 'player'
        : this.player.life <= 0 && this.warden.life > 0 ? 'warden'
        : (this.player.life >= this.warden.life ? 'player' : 'warden');
      this.say(this.winner === 'player' ? 'The Warden falls. The Emberfall crown is yours!' : 'You fall. The Warden keeps the crown… this time.');
    }
    return { type: 'resolved', winner, damage, pStr, wStr, powerText };
  }

  applyPower(winner, card) {
    const side = this[winner];
    const who = winner === 'player' ? 'You' : 'The Warden';
    switch (card.suit) {
      case 'ember': return 'Burn adds +1.';
      case 'thorn': side.shield = Math.min(8, side.shield + 2); return `${who} gain${winner === 'player' ? '' : 's'} 2 shield.`;
      case 'gale': side.aether = Math.min(AETHER_CAP, side.aether + 2); return `${who} gain${winner === 'player' ? '' : 's'} 2 aether.`;
      case 'tide': {
        const healed = Math.min(2, side.maxLife - side.life);
        side.life += healed;
        return healed ? `${who} mend${winner === 'player' ? '' : 's'} ${healed} life.` : '';
      }
      default: return '';
    }
  }

  /** The Warden takes its move (play or gather). Returns the event, or null. */
  wardenMove() {
    if (this.turn !== 'warden') return null;
    const card = chooseCard({
      hand: this.warden.hand,
      aether: this.warden.aether,
      led: this.led && this.led.side === 'player' ? this.led.card : null,
      playerHand: this.player.hand,
      playerAether: this.player.aether,
      playerLife: this.player.life,
      difficulty: this.difficulty,
      rand: this.rand,
    });
    return card ? this.play('warden', card) : this.gather('warden');
  }
}
