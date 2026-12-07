// Tropika Kickoff entry point: wires input, audio, match simulation and
// rendering together, and handles the on-screen buttons.

import { Input } from "./input.js";
import { MatchAudio } from "./audio.js";
import { Match } from "./world.js";
import { drawMatch, BUTTONS } from "./render.js";
import { applyShotScene, SHOT_NAMES } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const input = new Input(canvas);
const audio = new MatchAudio();
const match = new Match(audio);

input.onAnyGesture = () => audio.unlock();

// Screenshot mode: ?shot=cover|attack|goal|fulltime&seed=N freezes a
// deterministic match scene for the entry screenshots.
const params = new URLSearchParams(window.location.search);
const shotName = params.get("shot");
const shotSeed = Number(params.get("seed") || 7);
let frozenShot = false;
if (shotName && SHOT_NAMES.includes(shotName)) {
  const scene = applyShotScene(match, shotName, shotSeed);
  if (scene) {
    frozenShot = true;
    input.mouse.x = scene.mouse.x;
    input.mouse.y = scene.mouse.y;
  }
}

function pointInButton(button, x, y) {
  return x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h;
}

// Returns true when the click landed on a UI button and was consumed.
function handleButtonClick(x, y) {
  if (pointInButton(BUTTONS.pause, x, y)) {
    if (match.state === "playing" || match.state === "goal") {
      match.paused = !match.paused;
      audio.uiClick();
    }
    return true;
  }
  if (pointInButton(BUTTONS.sound, x, y)) {
    audio.unlock();
    audio.toggleMute();
    return true;
  }
  if (pointInButton(BUTTONS.length, x, y)) {
    match.cycleLength();
    audio.uiClick();
    return true;
  }
  if (match.state === "menu" && pointInButton(BUTTONS.start, x, y)) {
    audio.unlock();
    match.startMatch();
    return true;
  }
  if (match.state === "fulltime" && pointInButton(BUTTONS.again, x, y)) {
    audio.unlock();
    match.startMatch();
    return true;
  }
  return false;
}

function handleAction(action) {
  if (action === "click") {
    if (handleButtonClick(input.mouse.x, input.mouse.y)) return;
    if (match.state === "playing" && !match.paused) {
      match.humanShoot(input.mouse.x, input.mouse.y);
    }
    return;
  }
  if (action === "shoot") {
    if (match.state === "menu" || match.state === "fulltime") match.startMatch();
    else if (!match.paused) match.humanShoot(input.mouse.x, input.mouse.y);
    return;
  }
  if (action === "pass") {
    if (!match.paused) match.humanPass(input.mouse.x, input.mouse.y);
    return;
  }
  if (action === "switch") {
    if (match.state === "playing" && !match.paused) match.switchControlled();
    return;
  }
  if (action === "pause") {
    if (match.state === "playing" || match.state === "goal") match.paused = !match.paused;
    return;
  }
  if (action === "restart") {
    match.startMatch();
    return;
  }
  if (action === "mute") {
    audio.unlock();
    audio.toggleMute();
    return;
  }
  if (action === "confirm") {
    if (match.state === "menu" || match.state === "fulltime") match.startMatch();
    return;
  }
  if (action.startsWith("length:")) {
    match.setLengthIndex(Number(action.slice("length:".length)) - 1);
    audio.uiClick();
  }
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0, (now - lastTimestamp) / 1000));
  lastTimestamp = now;
  if (!frozenShot) {
    for (const action of input.drainActions()) handleAction(action);
    match.update(dt, input);
  }
  drawMatch(ctx, match, input, audio.muted, frozenShot ? 1.2 : now / 1000);
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);
