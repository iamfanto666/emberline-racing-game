// main.js — boot and the one loop: input is read every frame, the race
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// ?shot=race|start|drift|finish stages that scene instead of running the
// loop, paints it once and sets window.__shotReady for a screenshot.

import { createRace, updateRace } from './game.js';
import { createInput } from './input.js';
import { drawRaceFrame } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const race = createRace();
const input = createInput(canvas);

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

if (shot) {
  // A staged screenshot: paint the scene once, deterministically.
  stageShot(race, shot);
  drawRaceFrame(canvas.getContext('2d'), race, canvas.width, canvas.height);
  drawRaceFrame(canvas.getContext('2d'), race, canvas.width, canvas.height);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      updateRace(race, input, STEP);
      accumulator -= STEP;
    }
    drawRaceFrame(canvas.getContext('2d'), race, canvas.width, canvas.height);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
