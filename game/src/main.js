// Emberfall Duels entry point: wires the rules engine to the DOM renderer,
// mouse + keyboard input, sound, and the Warden's timed replies.

import { Duel } from './game.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { sfx, setMuted, isMuted } from './audio.js';

const root = document.getElementById('app');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || 7;

const ui = {
  screen: 'title',           // 'title' | 'play' | 'help' | 'over'
  difficulty: 'adept',
  mode: 'duel',
  selected: 0,
  muted: false,
  flash: null,               // side that just took damage, for the panel flash
};
let duel = new Duel({ seed: shot ? seed : (Date.now() % 100000), difficulty: ui.difficulty, mode: ui.mode });
let helpReturn = 'title';
let wardenTimer = null;

if (shot) {
  const staged = stageShot(shot, seed);
  duel = staged.duel;
  ui.screen = staged.screen;
  ui.difficulty = duel.difficulty;
  ui.mode = duel.mode.id;
}

function announce(text) { status.textContent = text; }

function draw() {
  render(root, duel, ui);
  announce(duel.log[0] || '');
}

function clearTimer() {
  if (wardenTimer) { clearTimeout(wardenTimer); wardenTimer = null; }
}

function newDuel() {
  clearTimer();
  duel = new Duel({
    seed: shot ? seed : Math.floor(Math.random() * 1e9),
    difficulty: ui.difficulty,
    mode: ui.mode,
  });
  ui.selected = 0;
  ui.flash = null;
  ui.screen = 'play';
  draw();
  maybeWarden();
}

function afterEvent(event) {
  if (!event) return;
  if (event.type === 'resolved') {
    if (event.winner === 'player') { sfx.clash(); sfx.win(); ui.flash = 'warden'; }
    else if (event.winner === 'warden') { sfx.clash(); sfx.lose(); ui.flash = 'player'; }
    else sfx.clash();
    if (event.powerText && /mend/i.test(event.powerText)) sfx.heal();
    if (event.powerText && /shield/i.test(event.powerText)) sfx.shield();
    setTimeout(() => { ui.flash = null; if (ui.screen === 'play') draw(); }, 650);
  }
  if (duel.phase === 'over') {
    ui.screen = 'over';
    if (duel.winner === 'player') sfx.fanfare(); else sfx.dirge();
  }
  draw();
  maybeWarden();
}

/** The Warden replies after a beat so the player can read the table. */
function maybeWarden() {
  clearTimer();
  if (ui.screen !== 'play' || duel.phase !== 'play' || duel.turn !== 'warden') return;
  wardenTimer = setTimeout(() => {
    const event = duel.wardenMove();
    if (event && event.type === 'led') sfx.play(event.card.rank);
    if (event && event.type === 'gathered') sfx.gather();
    afterEvent(event);
  }, 780);
}

function playCard(card) {
  if (ui.screen !== 'play') return;
  const event = duel.play('player', card);
  if (!event) return;
  sfx.play(card.rank);
  ui.selected = Math.min(ui.selected, Math.max(0, duel.player.hand.length - 1));
  afterEvent(event);
}

function gather() {
  if (ui.screen !== 'play') return;
  const event = duel.gather('player');
  if (!event) return;
  sfx.gather();
  afterEvent(event);
}

root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const action = el.dataset.action;
  if (action === 'play') {
    const card = duel.player.hand.find((c) => c.id === Number(el.dataset.card));
    if (card) playCard(card);
  } else if (action === 'gather') gather();
  else if (action === 'start' || action === 'restart') { sfx.click(); newDuel(); }
  else if (action === 'title') { sfx.click(); clearTimer(); ui.screen = 'title'; draw(); }
  else if (action === 'difficulty') { ui.difficulty = el.dataset.value; sfx.click(); draw(); }
  else if (action === 'mode') { ui.mode = el.dataset.value; sfx.click(); draw(); }
  else if (action === 'help') { helpReturn = ui.screen; ui.screen = 'help'; sfx.click(); draw(); }
  else if (action === 'close-help') { ui.screen = helpReturn === 'help' ? 'title' : helpReturn; sfx.click(); draw(); }
  else if (action === 'mute') {
    ui.muted = !ui.muted;
    setMuted(ui.muted);
    draw();
  }
});

document.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (key === 'm') { ui.muted = !ui.muted; setMuted(ui.muted); draw(); return; }
  if (key === 'h') {
    if (ui.screen === 'help') { ui.screen = helpReturn; } else { helpReturn = ui.screen; ui.screen = 'help'; }
    draw(); return;
  }
  if (ui.screen === 'title' || ui.screen === 'over') {
    if (key === 'enter' || key === ' ') { e.preventDefault(); sfx.click(); newDuel(); }
    if (key === 'd' && ui.screen === 'title') {
      const order = ['apprentice', 'adept', 'archmage'];
      ui.difficulty = order[(order.indexOf(ui.difficulty) + 1) % order.length];
      draw();
    }
    return;
  }
  if (ui.screen !== 'play') return;
  if (key === 'r') { newDuel(); return; }
  if (key === 'g') { gather(); return; }
  const hand = duel.player.hand;
  if (/^[1-9]$/.test(key)) {
    const card = hand[Number(key) - 1];
    if (card) playCard(card);
  } else if (key === 'arrowleft' || key === 'a') {
    ui.selected = (ui.selected + hand.length - 1) % hand.length; draw();
  } else if (key === 'arrowright' || key === 'd') {
    ui.selected = (ui.selected + 1) % hand.length; draw();
  } else if (key === 'enter' || key === ' ') {
    e.preventDefault();
    const card = hand[ui.selected];
    if (card) playCard(card);
  }
});

// Hovering a player card moves the keyboard selection to it.
root.addEventListener('mouseover', (e) => {
  const el = e.target.closest('[data-action="play"]');
  if (!el || ui.screen !== 'play') return;
  const idx = duel.player.hand.findIndex((c) => c.id === Number(el.dataset.card));
  if (idx >= 0 && idx !== ui.selected) { ui.selected = idx; draw(); }
});

draw();
if (ui.screen === 'play') maybeWarden();

// Test/debug handle (also handy for curious players in the console).
window.__emberfall = { get duel() { return duel; }, ui, newDuel, playCard, gather, isMuted };
