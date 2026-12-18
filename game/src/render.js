// DOM renderer: builds the whole table from duel state + UI state each frame.
// Clicks are delegated in main.js via data-action attributes.

import { SUITS, SUIT_BY_ID, strength } from './cards.js';
import { DIFFICULTIES, MODES } from './ai.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function pips(n, cap, cls) {
  let out = '';
  for (let i = 0; i < cap; i++) out += `<span class="pip ${cls} ${i < n ? 'on' : ''}"></span>`;
  return `<span class="pips" aria-label="${n} of ${cap}">${out}</span>`;
}

function lifeBar(side, label) {
  const pct = Math.max(0, Math.min(100, (side.life / side.maxLife) * 100));
  const hurt = pct <= 30 ? ' hurt' : '';
  return `<div class="lifewrap">
    <div class="lifebar${hurt}"><div class="lifefill" style="width:${pct}%"></div></div>
    <div class="lifenum">${label} <strong>${Math.max(0, side.life)}</strong>/${side.maxLife} life
      ${side.shield ? `<span class="shieldtag">⛨ ${side.shield} shield</span>` : ''}</div>
  </div>`;
}

export function cardHtml(card, { side, playable = false, selected = false, versus = null, small = false, keyHint = null } = {}) {
  const suit = SUIT_BY_ID[card.suit];
  let badge = '';
  if (versus) {
    const mine = strength(card, versus);
    if (suit.beats === versus.suit) badge = `<span class="badge adv">+3 ${suit.verb}</span>`;
    else if (SUIT_BY_ID[versus.suit].beats === suit.id) badge = `<span class="badge weak">−3 vs ${SUIT_BY_ID[versus.suit].name}</span>`;
    badge += `<span class="badge str">fights at ${mine}</span>`;
  }
  const tag = playable || side === 'player' ? 'button' : 'div';
  return `<${tag} class="card suit-${card.suit} ${small ? 'small' : ''} ${playable ? 'playable' : ''} ${selected ? 'selected' : ''} ${side === 'player' && !playable ? 'dim' : ''}"
    ${side === 'player' ? `data-action="play" data-card="${card.id}" ${playable ? '' : 'disabled'}` : ''}
    style="--suit:${suit.color};--deep:${suit.deep}"
    aria-label="${esc(card.name)}, rank ${card.rank} ${suit.name}, cost ${card.cost} aether">
    <span class="cardtop"><span class="rank">${card.rank}</span><span class="glyph">${suit.glyph}</span>
      <span class="cost" title="Aether cost">◆${card.cost}</span></span>
    <span class="art art-${card.suit}"><span class="artglyph">${suit.glyph}</span><span class="artrank">${card.rank}</span></span>
    <span class="cardname">${esc(card.name)}</span>
    <span class="cardsuit">${suit.name} · ${esc(suit.power.split(':')[1].trim())}</span>
    ${badge ? `<span class="badges">${badge}</span>` : ''}
    ${keyHint ? `<span class="keyhint">${keyHint}</span>` : ''}
  </${tag}>`;
}

function handHtml(duel, sideName, ui) {
  const side = duel[sideName];
  const isPlayer = sideName === 'player';
  const versus = isPlayer && duel.led && duel.led.side === 'warden' ? duel.led.card : null;
  return `<div class="hand ${sideName}-hand" aria-label="${isPlayer ? 'Your' : "The Warden's"} hand">` +
    side.hand.map((card, i) => cardHtml(card, {
      side: sideName,
      small: !isPlayer,
      playable: isPlayer && duel.canPlay('player', card) && ui.screen === 'play',
      selected: isPlayer && ui.selected === i,
      versus,
      keyHint: isPlayer ? String(i + 1) : null,
    })).join('') + '</div>';
}

function centerHtml(duel, ui) {
  const led = duel.led;
  const last = duel.lastTrick;
  let left = '<div class="slot empty">Your card</div>';
  let right = '<div class="slot empty">Warden’s card</div>';
  let verdict = '';
  if (led) {
    const html = cardHtml(led.card, { side: led.side, small: true });
    if (led.side === 'player') left = `<div class="slot played">${html}</div>`;
    else right = `<div class="slot played">${html}</div>`;
    verdict = led.side === 'player' ? 'The Warden is choosing an answer…' : 'Answer the Warden’s card!';
  } else if (last) {
    if (last.playerCard) left = `<div class="slot ${last.winner === 'player' ? 'won' : ''}">${cardHtml(last.playerCard, { side: 'player', small: true })}</div>`;
    if (last.wardenCard) right = `<div class="slot ${last.winner === 'warden' ? 'won' : ''}">${cardHtml(last.wardenCard, { side: 'warden', small: true })}</div>`;
    verdict = last.winner
      ? `${last.pStr} – ${last.wStr} · ${last.winner === 'player' ? 'You take the trick' : 'Warden takes the trick'} · ${last.damage} damage`
      : `${last.pStr} – ${last.wStr} · drawn trick`;
  } else {
    verdict = 'You lead — play any card you can afford.';
  }
  const turnText = duel.phase === 'over' ? 'The duel is decided.'
    : duel.turn === 'player'
      ? (duel.led ? 'Your answer — beat it, blunt it, or shed a cheap card.' : 'Your lead — set a price the Warden hates to pay.')
      : 'The Warden moves…';
  return `<section class="center">
    <div class="trickline">Trick ${duel.trick} · ${duel.leader === 'player' ? 'You lead' : 'Warden leads'} · Deck ${duel.deck.length} · Discard ${duel.discard.length}</div>
    <div class="versus">${left}<div class="vs">VS</div>${right}</div>
    <div class="verdict ${ui.flash || ''}">${esc(verdict)}</div>
    <div class="turnhint">${esc(turnText)}</div>
  </section>`;
}

function panelHtml(duel, sideName, ui) {
  const side = duel[sideName];
  const isPlayer = sideName === 'player';
  const name = isPlayer ? 'You — the Challenger' : `The Warden · ${DIFFICULTIES.find((d) => d.id === duel.difficulty).name}`;
  const gatherBtn = isPlayer
    ? `<button class="btn gather" data-action="gather" ${duel.turn === 'player' && !duel.affordable(side).length && ui.screen === 'play' ? '' : 'disabled'} title="Only when no card is affordable (G)">Gather ◆+3</button>`
    : '';
  return `<section class="panel ${sideName}-panel ${ui.flash === sideName ? 'flash' : ''}">
    <div class="avatar ${isPlayer ? 'you' : 'warden'}">${isPlayer ? '✦' : '♜'}</div>
    <div class="panelmain">
      <div class="panelname">${esc(name)} ${duel.turn === sideName && duel.phase === 'play' ? '<span class="turndot" title="To move"></span>' : ''}</div>
      ${lifeBar(side, isPlayer ? '♥' : '♥')}
      <div class="resline"><span>Aether ${pips(side.aether, 10, 'aether')} <strong>${side.aether}</strong></span>
      <span class="tricks">Tricks won <strong>${side.tricks}</strong>${side.streak >= 2 ? ` · 🔥 streak ${side.streak}` : ''}</span>${gatherBtn}</div>
    </div>
  </section>`;
}

function cycleHtml() {
  return `<div class="cycle" aria-label="Suit cycle">
    ${SUITS.map((s) => `<span class="cyc" style="--suit:${s.color}"><b>${s.glyph} ${s.name}</b> ${s.verb} ${SUIT_BY_ID[s.beats].name}</span>`).join('<span class="cycarrow">→</span>')}
    <div class="cyclenote">Beating suit fights at <strong>+3</strong>. Winning suit fires its power.</div>
  </div>`;
}

function titleHtml(ui) {
  return `<div class="overlay">
    <div class="sheet title-sheet">
      <div class="crown">♜</div>
      <h1>EMBERFALL<br><span>DUELS</span></h1>
      <p class="tagline">An elemental card duel against the Warden. Both hands face-up —
        every trick is arithmetic, nerve, and aether.</p>
      <div class="pickrow" role="group" aria-label="Difficulty">
        ${DIFFICULTIES.map((d) => `<button class="pick ${ui.difficulty === d.id ? 'on' : ''}" data-action="difficulty" data-value="${d.id}"><b>${d.name}</b><small>${d.blurb}</small></button>`).join('')}
      </div>
      <div class="pickrow" role="group" aria-label="Mode">
        ${MODES.map((m) => `<button class="pick ${ui.mode === m.id ? 'on' : ''}" data-action="mode" data-value="${m.id}"><b>${m.name}</b><small>${m.blurb}</small></button>`).join('')}
      </div>
      <button class="btn big primary" data-action="start">Begin the duel ⏎</button>
      <button class="btn ghost" data-action="help">How to play (H)</button>
      <p class="keys">Click a card or press 1–5 · ←/→ + Enter also plays · G gather · M sound · R restart</p>
    </div>
  </div>`;
}

function helpHtml() {
  return `<div class="overlay"><div class="sheet help-sheet">
    <h2>How to play</h2>
    <ul>
      <li><b>Goal:</b> reduce the Warden to 0 life before it does the same to you.</li>
      <li><b>Tricks:</b> the leader plays a card, the other side answers. Leadership swaps every trick. Higher strength wins; the loser takes damage equal to the margin (minimum 1), shield first.</li>
      <li><b>Suits:</b> Ember ▲ scorches Thorn ✿, Thorn roots Gale ≋, Gale scatters Tide ●, Tide quenches Ember. A beating suit fights at <b>+3</b>.</li>
      <li><b>Powers:</b> winning with Ember burns +1, Thorn grants 2 shield, Gale grants 2 aether, Tide mends 2 life.</li>
      <li><b>Aether ◆:</b> cards cost 1–5. You regain 2 each trick (cap 10). Spend big now or save for a giant later — the Warden's hand is face-up, so price its answers before you lead.</li>
      <li><b>Gather:</b> if nothing is affordable, Gather for +3 aether. As answerer you concede the trick at half damage; as leader you pass the lead.</li>
      <li><b>Keys:</b> 1–5 or click to play, ←/→ select, Enter play, G gather, H help, M mute, R restart.</li>
    </ul>
    <button class="btn big primary" data-action="close-help">Back to the table</button>
  </div></div>`;
}

function endHtml(duel, ui) {
  const won = duel.winner === 'player';
  return `<div class="overlay"><div class="sheet end-sheet ${won ? 'won' : 'lost'}">
    <div class="crown">${won ? '👑' : '♜'}</div>
    <h1>${won ? 'VICTORY' : 'DEFEAT'}</h1>
    <p class="tagline">${won
      ? 'The Warden bows. The Emberfall crown is yours, Challenger.'
      : 'The Warden keeps the crown — study its hand, price its answers, and duel again.'}</p>
    <div class="scoreline">
      <span>Your life <strong>${Math.max(0, duel.player.life)}</strong></span>
      <span>Warden life <strong>${Math.max(0, duel.warden.life)}</strong></span>
      <span>Tricks <strong>${duel.player.tricks}–${duel.warden.tricks}</strong></span>
      <span>Tricks played <strong>${duel.trick - 1}</strong></span>
    </div>
    <button class="btn big primary" data-action="restart">Duel again ⏎</button>
    <button class="btn ghost" data-action="title">Change difficulty / mode</button>
  </div></div>`;
}

export function render(root, duel, ui) {
  root.innerHTML = `
  <header class="topbar">
    <div class="brand"><span class="brandmark">▲</span> EMBERFALL DUELS</div>
    <div class="topmeta">${esc(duel.mode.name)} · ${esc(DIFFICULTIES.find((d) => d.id === duel.difficulty).name)} Warden · Score — tricks ${duel.player.tricks} : ${duel.warden.tricks}</div>
    <nav class="topbtns">
      <button class="btn small" data-action="help">? Help</button>
      <button class="btn small" data-action="mute">${ui.muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
      <button class="btn small" data-action="restart">↻ Restart</button>
    </nav>
  </header>
  <main class="layout">
    <div class="table">
      ${panelHtml(duel, 'warden', ui)}
      ${handHtml(duel, 'warden', ui)}
      ${centerHtml(duel, ui)}
      ${handHtml(duel, 'player', ui)}
      ${panelHtml(duel, 'player', ui)}
    </div>
    <aside class="sidebar">
      <h3>The suit cycle</h3>
      ${cycleHtml()}
      <h3>Duel log</h3>
      <ol class="log">${duel.log.map((line) => `<li>${esc(line)}</li>`).join('')}</ol>
      <h3>Reading the table</h3>
      <p class="side-note">The Warden's hand is face-up. Before you lead, check what
      answers it can afford — a card it cannot beat cheaply is a tax on its aether,
      and a suit it cannot counter is a free +3.</p>
    </aside>
  </main>
  ${ui.screen === 'title' ? titleHtml(ui) : ''}
  ${ui.screen === 'help' ? helpHtml() : ''}
  ${ui.screen === 'over' ? endHtml(duel, ui) : ''}`;
}
