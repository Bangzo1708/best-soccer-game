// Deterministic screenshot scenes for Tropika Kickoff.
// ?shot=cover|attack|goal|fulltime&seed=N arranges a real match state —
// the same simulation and renderer the player sees — so screenshots are
// honest renders of the game, frozen at a photogenic moment.

import { PITCH, makeSeededRandom } from "./config.js";

// Player spots in formation order: GK, DF, DF, MF, FW.
function placeTeam(match, teamId, spots) {
  const players = match.teamPlayers(teamId);
  spots.forEach(([x, y, facing], i) => {
    const player = players[i];
    player.x = x;
    player.y = y;
    player.vx = 0;
    player.vy = 0;
    player.facing = facing;
    player.runPhase = i * 1.3 + teamId;
  });
  return players;
}

function setBall(match, x, y, vx, vy, owner) {
  match.ball.x = x;
  match.ball.y = y;
  match.ball.vx = vx;
  match.ball.vy = vy;
  match.ball.owner = owner;
  match.ball.spin = 1.7;
  match.ballTrail = [];
  if (Math.hypot(vx, vy) > 260) {
    for (let i = 1; i <= 7; i += 1) {
      match.ballTrail.push({
        x: x - vx * 0.016 * i,
        y: y - vy * 0.016 * i,
        life: 0.34 - i * 0.04,
      });
    }
  }
}

function baseScene(match, score, clock, shots) {
  match.score = score;
  match.clock = clock;
  match.shots = shots;
  match.elapsed = 73;
  match.paused = false;
  match.banner = "";
  match.stateTimer = 0;
  match.kickoffFreeze = 0;
  match.confetti = [];
  match.stamina = 0.72;
}

// Cover: everything at once — full pitch, both goals, both teams spread in
// play, scoreboard + clock, and a Tropika shot flying at the Karang goal.
function coverScene(match) {
  baseScene(match, [2, 1], 47, [6, 4]);
  match.state = "playing";
  const home = placeTeam(match, 0, [
    [112, 444, 0],
    [372, 268, 0.4],
    [398, 612, -0.3],
    [640, 470, 0.1],
    [902, 512, -0.35],
  ]);
  placeTeam(match, 1, [
    [1164, 408, Math.PI],
    [958, 300, 2.7],
    [986, 596, -2.8],
    [742, 330, 3.0],
    [520, 392, Math.PI],
  ]);
  home[4].vx = 190;
  home[4].vy = -60;
  setBall(match, 1036, 462, 760, -120, null);
  match.controlled = home[4];
  return { mouse: { x: 1208, y: 402 } };
}

// Attack: the ringed Tropika midfielder dribbles through the centre circle
// with the aim guide on the far corner and Karang closing in.
function attackScene(match) {
  baseScene(match, [1, 1], 83, [4, 5]);
  match.state = "playing";
  match.stamina = 0.55;
  const home = placeTeam(match, 0, [
    [110, 452, 0],
    [330, 250, 0.2],
    [356, 626, -0.2],
    [612, 444, -0.12],
    [836, 330, 0.3],
  ]);
  placeTeam(match, 1, [
    [1168, 444, Math.PI],
    [920, 540, 2.9],
    [892, 268, -2.9],
    [706, 520, 2.6],
    [452, 560, Math.PI],
  ]);
  const carrier = home[3];
  carrier.vx = 230;
  carrier.vy = -28;
  setBall(match, carrier.x + 26, carrier.y - 3, 230, -28, carrier);
  match.controlled = carrier;
  return { mouse: { x: 1208, y: 398 } };
}

// Goal: the ball nestles in the Karang net, banner up, confetti everywhere.
function goalScene(match, random) {
  baseScene(match, [3, 1], 31, [8, 4]);
  match.state = "goal";
  match.lastScorer = 0;
  match.banner = "GOAL! TROPIKA!";
  match.bannerSub = "Tropika 3 : 1 Karang";
  match.stateTimer = 2.0;
  const home = placeTeam(match, 0, [
    [112, 444, 0],
    [470, 280, 0.3],
    [500, 610, -0.3],
    [790, 470, 0],
    [1006, 548, -0.5],
  ]);
  placeTeam(match, 1, [
    [1130, 520, Math.PI],
    [980, 320, 2.8],
    [1010, 612, -2.9],
    [700, 360, Math.PI],
    [540, 470, Math.PI],
  ]);
  setBall(match, PITCH.right + 14, PITCH.centerY - 26, 40, 12, null);
  match.controlled = home[4];
  match.spawnConfetti(PITCH.right - 30, PITCH.centerY, 150, random);
  match.spawnConfetti(PITCH.centerX, PITCH.top + 110, 90, random);
  match.spawnConfetti(320, 300, 60, random);
  // Let the confetti burst bloom before the shutter clicks.
  for (let i = 0; i < 26; i += 1) match.updateConfetti(1 / 60);
  return { mouse: { x: 1006, y: 548 } };
}

// Full time: final score, trophy panel and the winner announced.
function fullTimeScene(match, random) {
  baseScene(match, [3, 2], 0, [9, 7]);
  match.state = "fulltime";
  const home = placeTeam(match, 0, [
    [112, 444, 0],
    [372, 268, 0.4],
    [398, 612, -0.3],
    [640, 470, 0.1],
    [902, 512, -0.35],
  ]);
  placeTeam(match, 1, [
    [1164, 408, Math.PI],
    [958, 300, 2.7],
    [986, 596, -2.8],
    [742, 330, 3.0],
    [520, 392, Math.PI],
  ]);
  setBall(match, PITCH.centerX, PITCH.centerY, 0, 0, null);
  match.controlled = home[3];
  match.spawnConfetti(PITCH.centerX, 240, 120, random);
  for (let i = 0; i < 20; i += 1) match.updateConfetti(1 / 60);
  return { mouse: { x: 640, y: 620 } };
}

export const SHOT_NAMES = ["cover", "attack", "goal", "fulltime"];

export function applyShotScene(match, name, seed) {
  const random = makeSeededRandom(seed || 7);
  switch (name) {
    case "cover":
      return coverScene(match);
    case "attack":
      return attackScene(match);
    case "goal":
      return goalScene(match, random);
    case "fulltime":
      return fullTimeScene(match, random);
    default:
      return null;
  }
}
