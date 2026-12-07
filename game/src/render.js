// Canvas rendering for Tropika Kickoff: floodlit pitch, two teams, ball,
// scoreboard + clock, banners, menu and full-time screens. All art is drawn
// with code — no image files.

import { VIEW, PITCH, TEAMS, TUNING, MATCH_LENGTHS, clamp } from "./config.js";

export const BUTTONS = {
  start: { x: 490, y: 560, w: 300, h: 64, label: "▶  KICK OFF" },
  again: { x: 490, y: 586, w: 300, h: 60, label: "↻  PLAY AGAIN" },
  pause: { x: 1032, y: 22, w: 66, h: 40, label: "❚❚" },
  sound: { x: 1108, y: 22, w: 66, h: 40, label: "♪" },
  length: { x: 1184, y: 22, w: 78, h: 40, label: "2:00" },
};

const SKIN_TONES = ["#f2c79b", "#c98a5e", "#8a5a3b", "#6e452a", "#e8b088"];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStadiumBackdrop(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, "#04231e");
  sky.addColorStop(0.18, "#07332b");
  sky.addColorStop(1, "#052a21");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Crowd band behind the far touchline: rows of tiny coloured heads.
  for (let row = 0; row < 3; row += 1) {
    for (let x = 14; x < VIEW.width - 10; x += 17) {
      const wobble = Math.sin(x * 0.7 + row * 2.1) * 2;
      ctx.fillStyle = ["#0fb5a8", "#ffd23f", "#ff5a4e", "#e8f6f3", "#4cc9f0"][(x + row * 7) % 5];
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(x + (row % 2) * 8, 112 + row * 13 + wobble, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Floodlight glows in the four corners.
  for (const [gx, gy] of [[40, 30], [1240, 30], [40, 770], [1240, 770]]) {
    const glow = ctx.createRadialGradient(gx, gy, 4, gx, gy, 300);
    glow.addColorStop(0, "rgba(255,250,200,0.30)");
    glow.addColorStop(1, "rgba(255,250,200,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(gx - 300, gy - 300, 600, 600);
    ctx.fillStyle = "#fffbe8";
    ctx.beginPath();
    ctx.arc(gx, gy, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 12;
  const stripeW = PITCH.width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? "#1d9e57" : "#178a4b";
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.height);
  }
  const sheen = ctx.createLinearGradient(0, PITCH.top, 0, PITCH.bottom);
  sheen.addColorStop(0, "rgba(255,255,255,0.10)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(0,0,0,0.16)");
  ctx.fillStyle = sheen;
  ctx.fillRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);

  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);

  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes, spots and arcs at both ends.
  for (const side of [-1, 1]) {
    const lineX = side < 0 ? PITCH.left : PITCH.right;
    const inward = -side;
    ctx.strokeRect(
      Math.min(lineX, lineX + inward * 168),
      PITCH.centerY - 168,
      168,
      336,
    );
    ctx.strokeRect(
      Math.min(lineX, lineX + inward * 66),
      PITCH.centerY - 92,
      66,
      184,
    );
    ctx.beginPath();
    ctx.arc(lineX + inward * 118, PITCH.centerY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(
      lineX + inward * 118,
      PITCH.centerY,
      74,
      side < 0 ? -0.93 : Math.PI - 0.93,
      side < 0 ? 0.93 : Math.PI + 0.93,
      side > 0,
    );
    ctx.stroke();
  }

  // Corner arcs.
  for (const [cx, cy, start] of [
    [PITCH.left, PITCH.top, 0],
    [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.left, PITCH.bottom, Math.PI * 1.5],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, start, start + Math.PI / 2);
    ctx.stroke();
  }

  drawGoal(ctx, -1);
  drawGoal(ctx, 1);
}

function drawGoal(ctx, side) {
  const lineX = side < 0 ? PITCH.left : PITCH.right;
  const x0 = side < 0 ? lineX - PITCH.goalDepth : lineX;
  const y0 = PITCH.centerY - PITCH.goalHalf;
  const h = PITCH.goalHalf * 2;
  // Net box with a woven pattern.
  ctx.fillStyle = "rgba(240,255,250,0.20)";
  ctx.fillRect(x0, y0, PITCH.goalDepth, h);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x0 + (PITCH.goalDepth / 4) * i, y0);
    ctx.lineTo(x0 + (PITCH.goalDepth / 4) * i, y0 + h);
    ctx.stroke();
  }
  for (let i = 1; i < 9; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x0, y0 + (h / 9) * i);
    ctx.lineTo(x0 + PITCH.goalDepth, y0 + (h / 9) * i);
    ctx.stroke();
  }
  // Posts and crossbar line, bright so both goals read at a glance.
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.strokeRect(x0, y0, PITCH.goalDepth, h);
  ctx.fillStyle = "#ffd23f";
  for (const py of [y0, y0 + h]) {
    ctx.beginPath();
    ctx.arc(lineX, py, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, player, match, time) {
  const team = TEAMS[player.team];
  const isKeeper = player.role === "GK";
  const shirt = isKeeper ? (player.team === 0 ? "#ffd23f" : "#9b5de5") : team.shirt;
  const shirtDark = isKeeper ? "#b8860b" : team.shirtDark;
  const r = TUNING.playerRadius;
  const speed = Math.hypot(player.vx, player.vy);
  const bob = speed > 20 ? Math.abs(Math.sin(player.runPhase)) * 2.4 : 0;

  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.30)";
  ctx.beginPath();
  ctx.ellipse(player.x + 3, player.y + r + 4, r * 0.95, r * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled-player ring with a bouncing marker.
  if (player === match.controlled && match.state === "playing") {
    ctx.strokeStyle = "#ffe74c";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + r + 3, r + 7, (r + 7) * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    const markerY = player.y - r - 20 + Math.sin(time * 5) * 3;
    ctx.fillStyle = "#ffe74c";
    ctx.beginPath();
    ctx.moveTo(player.x - 8, markerY);
    ctx.lineTo(player.x + 8, markerY);
    ctx.lineTo(player.x, markerY + 11);
    ctx.closePath();
    ctx.fill();
  }

  // Legs scissoring while running.
  const legSwing = speed > 20 ? Math.sin(player.runPhase) * 10 : 4;
  ctx.strokeStyle = team.shorts;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(player.x, player.y + 4 - bob);
    ctx.lineTo(
      player.x + Math.cos(player.facing) * legSwing * s - Math.sin(player.facing) * 6 * s,
      player.y + r + 2 - bob * 0.4,
    );
    ctx.stroke();
  }

  // Torso: shirt disc with darker lower half and trim ring.
  const bodyY = player.y - bob;
  const grad = ctx.createRadialGradient(player.x - 5, bodyY - 6, 3, player.x, bodyY, r + 2);
  grad.addColorStop(0, shirt);
  grad.addColorStop(1, shirtDark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(player.x, bodyY, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Sleeve stripe across the chest.
  ctx.save();
  ctx.beginPath();
  ctx.arc(player.x, bodyY, r - 1.5, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(player.x - r, bodyY + 5);
  ctx.lineTo(player.x + r, bodyY + 5);
  ctx.stroke();
  ctx.restore();

  // Head leaning into the run direction.
  const headX = player.x + Math.cos(player.facing) * 4;
  const headY = bodyY - 3 + Math.sin(player.facing) * 2;
  ctx.fillStyle = SKIN_TONES[player.number % SKIN_TONES.length];
  ctx.beginPath();
  ctx.arc(headX, headY, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2b2118";
  ctx.beginPath();
  ctx.arc(headX, headY - 2.2, 6.4, Math.PI, Math.PI * 2);
  ctx.fill();

  // Shirt number.
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 13px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(player.number), player.x, bodyY + 8.5);
}

function drawBall(ctx, match) {
  const ball = match.ball;
  // Speed trail on hard shots.
  for (const point of match.ballTrail) {
    ctx.fillStyle = `rgba(255,255,255,${point.life * 0.9})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y, TUNING.ballRadius * point.life * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.beginPath();
  ctx.ellipse(ball.x + 3, ball.y + TUNING.ballRadius + 2, TUNING.ballRadius, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const grad = ctx.createRadialGradient(ball.x - 3, ball.y - 4, 2, ball.x, ball.y, TUNING.ballRadius + 1);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(1, "#c9d4d0");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, TUNING.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#33413c";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Black panels rotating with the ball's spin.
  ctx.fillStyle = "#1d2b26";
  for (let i = 0; i < 5; i += 1) {
    const angle = ball.spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(
      ball.x + Math.cos(angle) * 5.4,
      ball.y + Math.sin(angle) * 5.4,
      2.7,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawAimGuide(ctx, match, input) {
  const me = match.controlled;
  if (!me || match.ball.owner !== me || match.state !== "playing") return;
  ctx.save();
  ctx.strokeStyle = "rgba(255,231,76,0.75)";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 8]);
  ctx.beginPath();
  ctx.moveTo(match.ball.x, match.ball.y);
  ctx.lineTo(input.mouse.x, input.mouse.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(input.mouse.x, input.mouse.y, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawButton(ctx, button, label, active) {
  ctx.fillStyle = active ? "#ffd23f" : "rgba(6,42,36,0.88)";
  roundRect(ctx, button.x, button.y, button.w, button.h, 10);
  ctx.fill();
  ctx.strokeStyle = active ? "#fff3b0" : "rgba(255,255,255,0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = active ? "#17301f" : "#eafff8";
  ctx.font = "800 19px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, button.x + button.w / 2, button.y + button.h / 2 + 1);
}

function drawScoreboard(ctx, match, muted) {
  // Title block, top-left.
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd23f";
  ctx.font = "900 28px 'Trebuchet MS', sans-serif";
  ctx.fillText("⚽ TROPIKA KICKOFF", 22, 34);
  ctx.fillStyle = "rgba(234,255,248,0.85)";
  ctx.font = "700 16px 'Trebuchet MS', sans-serif";
  ctx.fillText("5v5 arcade soccer — you are the teal team", 28, 66);

  // Central scoreboard: both teams, big score, match clock pill.
  const panel = { x: 392, y: 12, w: 496, h: 78 };
  ctx.fillStyle = "rgba(4,26,22,0.92)";
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,210,63,0.8)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.font = "900 27px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillText("TROPIKA", panel.x + 108, panel.y + 28);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText("KARANG", panel.x + panel.w - 108, panel.y + 28);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 46px 'Trebuchet MS', sans-serif";
  ctx.fillText(`${match.score[0]} – ${match.score[1]}`, panel.x + panel.w / 2, panel.y + 34);

  const clockLow = match.clock <= 10 && match.state === "playing";
  ctx.fillStyle = clockLow ? "#ff5a4e" : "#ffd23f";
  roundRect(ctx, panel.x + panel.w / 2 - 52, panel.y + 56, 104, 26, 13);
  ctx.fill();
  ctx.fillStyle = "#17301f";
  ctx.font = "900 19px 'Trebuchet MS', sans-serif";
  ctx.fillText(`⏱ ${match.clockText()}`, panel.x + panel.w / 2, panel.y + 70);
  ctx.fillStyle = "rgba(234,255,248,0.75)";
  ctx.font = "700 13px 'Trebuchet MS', sans-serif";
  ctx.fillText(`shots ${match.shots[0]}`, panel.x + 108, panel.y + 66);
  ctx.fillText(`shots ${match.shots[1]}`, panel.x + panel.w - 108, panel.y + 66);

  // Possession marker: a small ball dot under the team holding the ball.
  if (match.ball.owner) {
    const ownerX = match.ball.owner.team === 0 ? panel.x + 108 : panel.x + panel.w - 108;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(ownerX, panel.y + 48, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1d2b26";
    ctx.beginPath();
    ctx.arc(ownerX, panel.y + 48, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawButton(ctx, BUTTONS.pause, match.paused ? "▶" : "❚❚", match.paused);
  drawButton(ctx, BUTTONS.sound, muted ? "♪̸" : "♪", false);
  const length = MATCH_LENGTHS[match.lengthIndex];
  drawButton(ctx, BUTTONS.length, `${Math.floor(length / 60)}:00`, false);
}

function drawBottomHud(ctx, match) {
  ctx.fillStyle = "rgba(4,26,22,0.85)";
  roundRect(ctx, 18, 752, 1244, 38, 12);
  ctx.fill();
  ctx.fillStyle = "#eafff8";
  ctx.font = "700 16.5px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(
    "WASD / arrows move   •   SHIFT sprint   •   CLICK shoot at cursor   •   J pass   •   Q switch player   •   P pause   •   R restart",
    36,
    772,
  );
  // Sprint stamina bar, bottom-right.
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  roundRect(ctx, 1086, 764, 150, 14, 7);
  ctx.fill();
  ctx.fillStyle = match.stamina > 0.25 ? "#2ee66b" : "#ff5a4e";
  if (match.stamina > 0.01) {
    roundRect(ctx, 1086, 764, 150 * clamp(match.stamina, 0, 1), 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = "#eafff8";
  ctx.font = "800 13px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("STAMINA", 1078, 772);
}

function drawBanner(ctx, match) {
  if (!match.banner || match.stateTimer <= 0) return;
  if (match.state !== "goal" && match.state !== "playing") return;
  const scale = match.state === "goal" ? 1 : 0.72;
  ctx.save();
  ctx.translate(VIEW.width / 2, 300);
  ctx.scale(scale, scale);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 92px 'Trebuchet MS', sans-serif";
  ctx.lineWidth = 14;
  ctx.strokeStyle = "rgba(4,26,22,0.9)";
  ctx.strokeText(match.banner, 0, 0);
  ctx.fillStyle = "#ffd23f";
  ctx.fillText(match.banner, 0, 0);
  ctx.font = "800 34px 'Trebuchet MS', sans-serif";
  ctx.lineWidth = 8;
  ctx.strokeText(match.bannerSub, 0, 68);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(match.bannerSub, 0, 68);
  ctx.restore();
}

function drawMenuOverlay(ctx, match) {
  ctx.fillStyle = "rgba(3,20,17,0.55)";
  ctx.fillRect(0, 96, VIEW.width, VIEW.height - 96);
  const panel = { x: 330, y: 196, w: 620, h: 452 };
  ctx.fillStyle = "rgba(5,36,30,0.96)";
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 24);
  ctx.fill();
  ctx.strokeStyle = "#ffd23f";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd23f";
  ctx.font = "900 54px 'Trebuchet MS', sans-serif";
  ctx.fillText("⚽ TROPIKA KICKOFF", VIEW.width / 2, panel.y + 62);
  ctx.fillStyle = "#eafff8";
  ctx.font = "700 21px 'Trebuchet MS', sans-serif";
  ctx.fillText("Floodlit 5v5 soccer: Tropika (teal, you) vs Karang (coral).", VIEW.width / 2, panel.y + 112);
  ctx.fillText("Score in the right-hand goal before the clock runs out!", VIEW.width / 2, panel.y + 142);
  ctx.font = "700 19px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "rgba(234,255,248,0.92)";
  const lines = [
    "🏃  WASD / arrow keys — move (you steer the ringed player)",
    "💨  SHIFT — sprint (watch the stamina bar)",
    "🎯  Mouse aim + CLICK or SPACE — shoot where you point",
    "👟  J or right-click — pass to a teammate",
    "🧱  Run into the ball carrier / click — tackle",
    `⏱  Match length: ${Math.floor(MATCH_LENGTHS[match.lengthIndex] / 60)} minute(s) — press 1, 2 or 3`,
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, panel.y + 192 + i * 34);
  });
  drawButton(ctx, BUTTONS.start, BUTTONS.start.label, true);
}

function drawTrophy(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffd23f";
  ctx.strokeStyle = "#b8860b";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-34, -44);
  ctx.lineTo(34, -44);
  ctx.lineTo(28, 6);
  ctx.quadraticCurveTo(0, 26, -28, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s * 42, -26, 16, Math.PI * 0.5, Math.PI * 1.5, s > 0);
    ctx.stroke();
  }
  ctx.fillRect(-7, 18, 14, 20);
  ctx.fillRect(-26, 38, 52, 10);
  ctx.fillStyle = "#fff3b0";
  ctx.font = "900 30px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("★", 0, -18);
  ctx.restore();
}

function drawFullTimeOverlay(ctx, match) {
  ctx.fillStyle = "rgba(3,20,17,0.58)";
  ctx.fillRect(0, 96, VIEW.width, VIEW.height - 96);
  const panel = { x: 340, y: 178, w: 600, h: 492 };
  ctx.fillStyle = "rgba(5,36,30,0.96)";
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 24);
  ctx.fill();
  ctx.strokeStyle = "#ffd23f";
  ctx.lineWidth = 3;
  ctx.stroke();
  drawTrophy(ctx, VIEW.width / 2, panel.y + 92, 1.15);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd23f";
  ctx.font = "900 52px 'Trebuchet MS', sans-serif";
  ctx.fillText("FULL TIME", VIEW.width / 2, panel.y + 178);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 40px 'Trebuchet MS', sans-serif";
  ctx.fillText(
    `TROPIKA  ${match.score[0]} – ${match.score[1]}  KARANG`,
    VIEW.width / 2,
    panel.y + 238,
  );
  ctx.fillStyle = "#2ee66b";
  ctx.font = "900 34px 'Trebuchet MS', sans-serif";
  ctx.fillText(match.winnerText(), VIEW.width / 2, panel.y + 296);
  ctx.fillStyle = "rgba(234,255,248,0.9)";
  ctx.font = "700 20px 'Trebuchet MS', sans-serif";
  ctx.fillText(
    `Shots: Tropika ${match.shots[0]} · Karang ${match.shots[1]}   •   Clock 0:00`,
    VIEW.width / 2,
    panel.y + 342,
  );
  drawButton(ctx, BUTTONS.again, BUTTONS.again.label, true);
}

function drawPausedOverlay(ctx) {
  ctx.fillStyle = "rgba(3,20,17,0.5)";
  ctx.fillRect(0, 96, VIEW.width, VIEW.height - 96);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 72px 'Trebuchet MS', sans-serif";
  ctx.lineWidth = 12;
  ctx.strokeStyle = "rgba(4,26,22,0.9)";
  ctx.strokeText("❚❚ PAUSED", VIEW.width / 2, 400);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("❚❚ PAUSED", VIEW.width / 2, 400);
  ctx.font = "700 22px 'Trebuchet MS', sans-serif";
  ctx.fillText("Press P or click ❚❚ to resume", VIEW.width / 2, 458);
}

function drawConfetti(ctx, match) {
  for (const piece of match.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rot);
    ctx.globalAlpha = clamp(piece.life, 0, 1);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawMatch(ctx, match, input, muted, timeSeconds) {
  drawStadiumBackdrop(ctx);
  drawPitch(ctx);
  drawAimGuide(ctx, match, input);
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, player, match, timeSeconds);
  drawBall(ctx, match);
  drawConfetti(ctx, match);
  drawScoreboard(ctx, match, muted);
  drawBottomHud(ctx, match);
  drawBanner(ctx, match);
  if (match.state === "menu") drawMenuOverlay(ctx, match);
  if (match.state === "fulltime") drawFullTimeOverlay(ctx, match);
  if (match.paused && match.state === "playing") drawPausedOverlay(ctx);
}
