// Match simulation for Tropika Kickoff: players, ball physics, team AI,
// goals, clock and match states (menu, playing, goal celebration, full time).

import {
  PITCH,
  TEAMS,
  FORMATION,
  TUNING,
  MATCH_LENGTHS,
  DEFAULT_MATCH_INDEX,
  clamp,
  distance,
} from "./config.js";

const CONFETTI_COLORS = ["#0fb5a8", "#ffd23f", "#ff5a4e", "#ffffff", "#4cc9f0"];

export function homeSpot(teamId, spot) {
  const dir = TEAMS[teamId].attackDir;
  const fx = dir > 0 ? spot.fx : 1 - spot.fx;
  return {
    x: PITCH.left + fx * PITCH.width,
    y: PITCH.top + spot.fy * PITCH.height,
  };
}

export function goalMouth(teamId) {
  // The goal a team attacks: Tropika shoots right, Karang shoots left.
  const dir = TEAMS[teamId].attackDir;
  return { x: dir > 0 ? PITCH.right : PITCH.left, y: PITCH.centerY };
}

export class Match {
  constructor(audio) {
    this.audio = audio;
    this.state = "menu"; // menu | playing | goal | fulltime
    this.paused = false;
    this.lengthIndex = DEFAULT_MATCH_INDEX;
    this.score = [0, 0];
    this.clock = MATCH_LENGTHS[this.lengthIndex];
    this.elapsed = 0;
    this.banner = "";
    this.bannerSub = "";
    this.stateTimer = 0;
    this.kickoffFreeze = 0;
    this.stamina = 1;
    this.lastScorer = -1;
    this.shots = [0, 0];
    this.confetti = [];
    this.ballTrail = [];
    this.players = [];
    this.ball = { x: PITCH.centerX, y: PITCH.centerY, vx: 0, vy: 0, owner: null, spin: 0, lastKicker: null, kickLock: 0 };
    this.passTarget = null;
    this.controlled = null;
    this.switchHold = 0;
    this.buildTeams();
    this.resetKickoff(0);
  }

  buildTeams() {
    this.players = [];
    for (const team of TEAMS) {
      for (const spot of FORMATION) {
        const home = homeSpot(team.id, spot);
        this.players.push({
          team: team.id,
          role: spot.role,
          number: spot.number,
          x: home.x,
          y: home.y,
          vx: 0,
          vy: 0,
          homeX: home.x,
          homeY: home.y,
          facing: team.attackDir > 0 ? 0 : Math.PI,
          runPhase: Math.random() * Math.PI * 2,
          kickCooldown: 0,
          stealCooldown: 0,
          lunge: 0,
        });
      }
    }
  }

  teamPlayers(teamId) {
    return this.players.filter((p) => p.team === teamId);
  }

  resetKickoff(kickoffTeam) {
    for (const player of this.players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.facing = TEAMS[player.team].attackDir > 0 ? 0 : Math.PI;
      player.kickCooldown = 0;
      player.stealCooldown = 0.4;
    }
    const taker = this.teamPlayers(kickoffTeam).find((p) => p.role === "FW");
    taker.x = PITCH.centerX - TEAMS[kickoffTeam].attackDir * 26;
    taker.y = PITCH.centerY;
    this.ball.x = PITCH.centerX;
    this.ball.y = PITCH.centerY;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.owner = taker;
    this.ball.lastKicker = null;
    this.ball.kickLock = 0;
    this.passTarget = null;
    this.ballTrail = [];
    this.kickoffFreeze = TUNING.kickoffFreezeSeconds;
    this.pickControlled();
  }

  startMatch() {
    this.score = [0, 0];
    this.shots = [0, 0];
    this.clock = MATCH_LENGTHS[this.lengthIndex];
    this.elapsed = 0;
    this.stamina = 1;
    this.confetti = [];
    this.paused = false;
    this.state = "playing";
    this.banner = "KICK OFF!";
    this.bannerSub = "Tropika vs Karang — first to glory";
    this.stateTimer = 1.1;
    this.resetKickoff(0);
    this.audio.whistle(1);
  }

  cycleLength() {
    this.lengthIndex = (this.lengthIndex + 1) % MATCH_LENGTHS.length;
    if (this.state === "menu" || this.state === "fulltime") {
      this.clock = MATCH_LENGTHS[this.lengthIndex];
    }
    return MATCH_LENGTHS[this.lengthIndex];
  }

  setLengthIndex(index) {
    this.lengthIndex = clamp(index, 0, MATCH_LENGTHS.length - 1);
    if (this.state === "menu" || this.state === "fulltime") {
      this.clock = MATCH_LENGTHS[this.lengthIndex];
    }
  }

  // The human steers the Tropika player nearest the ball (never the keeper).
  pickControlled() {
    if (this.ball.owner && this.ball.owner.team === 0 && this.ball.owner.role !== "GK") {
      this.controlled = this.ball.owner;
      return;
    }
    let best = null;
    let bestDist = Infinity;
    for (const player of this.teamPlayers(0)) {
      if (player.role === "GK") continue;
      const d = distance(player.x, player.y, this.ball.x, this.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    this.controlled = best;
  }

  // Q / Tab: hand control to the next-nearest Tropika outfield player.
  switchControlled() {
    const candidates = this.teamPlayers(0)
      .filter((p) => p.role !== "GK" && p !== this.controlled)
      .sort((a, b) =>
        distance(a.x, a.y, this.ball.x, this.ball.y) -
        distance(b.x, b.y, this.ball.x, this.ball.y));
    if (candidates.length > 0) {
      this.controlled = candidates[0];
      this.switchHold = 1.4; // keep the manual pick briefly before auto-switch resumes
    }
  }

  update(dt, input) {
    this.updateConfetti(dt);
    if (this.stateTimer > 0) this.stateTimer -= dt;
    if (this.paused) return;

    if (this.state === "goal") {
      this.stateTimer -= dt;
      this.updateBallTrail(dt);
      if (this.stateTimer <= 0) {
        if (this.clock <= 0) this.finishMatch();
        else {
          this.state = "playing";
          this.resetKickoff(1 - this.lastScorer);
          this.audio.whistle(1);
        }
      }
      return;
    }
    if (this.state !== "playing") return;

    this.elapsed += dt;
    this.clock = Math.max(0, this.clock - dt);
    if (this.kickoffFreeze > 0) this.kickoffFreeze -= dt;
    if (this.ball.kickLock > 0) this.ball.kickLock -= dt;

    if (this.switchHold > 0) this.switchHold -= dt;
    else this.pickControlled();
    this.updateControlledPlayer(dt, input);
    this.updateAiPlayers(dt);
    this.updateBall(dt);
    this.updateBallTrail(dt);
    this.resolveSteals(dt);

    if (this.clock <= 0 && this.state === "playing") this.finishMatch();
  }

  finishMatch() {
    this.state = "fulltime";
    this.ball.owner = null;
    this.audio.whistle(3);
    this.spawnConfetti(PITCH.centerX, PITCH.centerY - 120, 90, Math.random);
  }

  winnerText() {
    if (this.score[0] > this.score[1]) return "TROPIKA WIN THE CUP!";
    if (this.score[1] > this.score[0]) return "KARANG TAKE THE CUP";
    return "IT ENDS ALL SQUARE";
  }

  movePlayerToward(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      player.vx = 0;
      player.vy = 0;
      return;
    }
    const step = Math.min(dist, speed * dt);
    player.vx = (dx / dist) * speed;
    player.vy = (dy / dist) * speed;
    player.x += (dx / dist) * step;
    player.y += (dy / dist) * step;
    player.facing = Math.atan2(dy, dx);
    player.runPhase += dt * (6 + speed / 28);
    this.keepOnPitch(player);
  }

  keepOnPitch(player) {
    player.x = clamp(player.x, PITCH.left + 12, PITCH.right - 12);
    player.y = clamp(player.y, PITCH.top + 12, PITCH.bottom - 12);
  }

  updateControlledPlayer(dt, input) {
    const me = this.controlled;
    if (!me) return;
    const move = input.moveVector();
    const wantSprint = input.sprinting && this.stamina > 0.02 && (move.x !== 0 || move.y !== 0);
    if (wantSprint) this.stamina = Math.max(0, this.stamina - TUNING.staminaDrain * dt);
    else this.stamina = Math.min(1, this.stamina + TUNING.staminaRegen * dt);
    const speed = wantSprint ? TUNING.sprintSpeed : TUNING.walkSpeed;
    me.vx = move.x * speed;
    me.vy = move.y * speed;
    me.x += me.vx * dt;
    me.y += me.vy * dt;
    if (move.x !== 0 || move.y !== 0) {
      me.facing = Math.atan2(move.y, move.x);
      me.runPhase += dt * (wantSprint ? 15 : 10);
    }
    this.keepOnPitch(me);
  }

  updateAiPlayers(dt) {
    const ball = this.ball;
    const ownerTeam = ball.owner ? ball.owner.team : -1;
    // Rank each team's chasers so only the closest press the ball.
    const chasers = new Map();
    for (const teamId of [0, 1]) {
      const sorted = this.teamPlayers(teamId)
        .filter((p) => p.role !== "GK" && p !== ball.owner)
        .sort((a, b) =>
          distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
      chasers.set(teamId, sorted);
    }

    for (const player of this.players) {
      if (player.kickCooldown > 0) player.kickCooldown -= dt;
      if (player.stealCooldown > 0) player.stealCooldown -= dt;
      if (player.lunge > 0) player.lunge -= dt;
      if (player === this.controlled && player.team === 0) continue;
      if (player.role === "GK") {
        this.updateKeeper(player, dt);
        continue;
      }
      if (player === ball.owner) {
        this.updateAiDribbler(player, dt);
        continue;
      }
      const rank = chasers.get(player.team).indexOf(player);
      const myTeamHasBall = ownerTeam === player.team;
      const loose = ownerTeam === -1;
      const pressCount = player.team === 1 ? 2 : 1;
      if ((loose || !myTeamHasBall) && rank >= 0 && rank < pressCount) {
        // Press: run at the ball, or at the dribbler's next touch.
        const lead = ball.owner ? 0.25 : 0.12;
        this.movePlayerToward(
          player,
          ball.x + ball.vx * lead,
          ball.y + ball.vy * lead,
          player.team === 1 ? TUNING.aiSprintSpeed : TUNING.aiSpeed,
          dt,
        );
      } else if (this.passTarget === player) {
        this.movePlayerToward(player, ball.x, ball.y, TUNING.aiSprintSpeed, dt);
      } else {
        // Hold shape: home spot shifted toward the ball as play moves.
        const shiftX = (ball.x - PITCH.centerX) * 0.32;
        const shiftY = (ball.y - PITCH.centerY) * 0.22;
        const spread = myTeamHasBall ? TEAMS[player.team].attackDir * 55 : 0;
        this.movePlayerToward(
          player,
          player.homeX + shiftX + spread,
          player.homeY + shiftY,
          TUNING.aiSpeed * 0.82,
          dt,
        );
      }
    }
  }

  updateKeeper(keeper, dt) {
    const dir = TEAMS[keeper.team].attackDir;
    const lineX = dir > 0 ? PITCH.left + 34 : PITCH.right - 34;
    const ballNear = distance(keeper.x, keeper.y, this.ball.x, this.ball.y) < 150;
    if (this.ball.owner === keeper) {
      // Punt it upfield after a short hold.
      keeper.kickCooldown -= dt;
      if (keeper.kickCooldown <= 0) {
        const target = this.teamPlayers(keeper.team).find((p) => p.role === "MF");
        this.kickBall(keeper, target.x, target.y, TUNING.passPower * 1.08);
      }
      return;
    }
    if (!this.ball.owner && ballNear && Math.abs(this.ball.x - lineX) < 170) {
      this.movePlayerToward(keeper, this.ball.x, this.ball.y, TUNING.keeperSpeed, dt);
      return;
    }
    const guardY = clamp(
      PITCH.centerY + (this.ball.y - PITCH.centerY) * 0.7,
      PITCH.centerY - PITCH.goalHalf + 8,
      PITCH.centerY + PITCH.goalHalf - 8,
    );
    this.movePlayerToward(keeper, lineX, guardY, TUNING.keeperSpeed, dt);
    keeper.facing = dir > 0 ? 0 : Math.PI;
  }

  updateAiDribbler(player, dt) {
    const goal = goalMouth(player.team);
    const distToGoal = distance(player.x, player.y, goal.x, goal.y);
    const weave = Math.sin(this.elapsed * 2.4 + player.number) * 70;
    const targetY = clamp(goal.y + weave * 0.4, PITCH.top + 60, PITCH.bottom - 60);
    this.movePlayerToward(player, goal.x, targetY, TUNING.aiSprintSpeed * 0.92, dt);

    if (player.kickCooldown > 0 || this.kickoffFreeze > 0) return;
    const pressured = this.players.some(
      (p) => p.team !== player.team && distance(p.x, p.y, player.x, player.y) < 78,
    );
    if (distToGoal < 330) {
      const corner = goal.y + (Math.random() < 0.5 ? -1 : 1) * (PITCH.goalHalf - 14);
      this.shots[player.team] += 1;
      this.kickBall(player, goal.x + TEAMS[player.team].attackDir * 24, corner, TUNING.aiShotPower);
    } else if (pressured && Math.random() < dt * 1.6) {
      const mate = this.bestPassOption(player, goal.x, goal.y);
      if (mate) this.kickBall(player, mate.x + mate.vx * 0.3, mate.y + mate.vy * 0.3, TUNING.passPower);
    }
  }

  bestPassOption(from, aimX, aimY) {
    let best = null;
    let bestScore = -Infinity;
    for (const mate of this.teamPlayers(from.team)) {
      if (mate === from || mate.role === "GK") continue;
      const toMate = Math.atan2(mate.y - from.y, mate.x - from.x);
      const toAim = Math.atan2(aimY - from.y, aimX - from.x);
      let angleGap = Math.abs(toMate - toAim);
      if (angleGap > Math.PI) angleGap = Math.PI * 2 - angleGap;
      const forward = (mate.x - from.x) * TEAMS[from.team].attackDir;
      const score = -angleGap * 260 + forward * 0.55 - distance(from.x, from.y, mate.x, mate.y) * 0.12;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  kickBall(kicker, targetX, targetY, power) {
    const dx = targetX - this.ball.x;
    const dy = targetY - this.ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    this.ball.vx = (dx / dist) * power;
    this.ball.vy = (dy / dist) * power;
    this.ball.owner = null;
    this.ball.lastKicker = kicker;
    this.ball.kickLock = 0.28;
    kicker.kickCooldown = 0.45;
    kicker.facing = Math.atan2(dy, dx);
    this.audio.kick(clamp(power / TUNING.shotPower, 0.15, 1));
  }

  // Human actions: shoot at the cursor, pass to the best-placed teammate,
  // or lunge for a tackle when the other team has the ball.
  humanShoot(aimX, aimY) {
    const me = this.controlled;
    if (!me || this.state !== "playing" || this.kickoffFreeze > 0) return;
    if (this.ball.owner === me) {
      if (me.kickCooldown > 0) return; // still settling the last touch
      this.shots[0] += 1;
      this.passTarget = null;
      this.kickBall(me, aimX, aimY, TUNING.shotPower);
    } else {
      this.humanTackle();
    }
  }

  humanPass(aimX, aimY) {
    const me = this.controlled;
    if (!me || this.state !== "playing" || this.kickoffFreeze > 0) return;
    if (this.ball.owner === me) {
      if (me.kickCooldown > 0) return;
      const mate = this.bestPassOption(me, aimX, aimY);
      if (mate) {
        this.passTarget = mate;
        this.kickBall(me, mate.x + mate.vx * 0.35, mate.y + mate.vy * 0.35, TUNING.passPower);
      }
    } else {
      this.humanTackle();
    }
  }

  humanTackle() {
    const me = this.controlled;
    const owner = this.ball.owner;
    if (!me || !owner || owner.team === 0) return;
    me.lunge = 0.28;
    if (distance(me.x, me.y, owner.x, owner.y) < TUNING.stealRange + 16) {
      this.ball.owner = me;
      this.ball.vx = 0;
      this.ball.vy = 0;
      owner.stealCooldown = 0.8;
      this.audio.tackleThud();
    }
  }

  resolveSteals(dt) {
    const owner = this.ball.owner;
    if (!owner || this.kickoffFreeze > 0) return;
    for (const defender of this.players) {
      if (defender.team === owner.team || defender.role === "GK") continue;
      if (defender === this.controlled) continue; // human tackles on purpose
      if (defender.stealCooldown > 0) continue;
      const gap = distance(defender.x, defender.y, owner.x, owner.y);
      const stealRate = defender.team === 0 ? 2.6 : 2.1;
      if (gap < TUNING.stealRange && Math.random() < dt * stealRate) {
        defender.stealCooldown = 1.1;
        owner.stealCooldown = 0.7;
        this.ball.owner = defender;
        this.ball.vx = 0;
        this.ball.vy = 0;
        this.passTarget = null;
        this.audio.kick(0.2);
        break;
      }
    }
  }

  updateBall(dt) {
    const ball = this.ball;
    if (ball.owner) {
      const owner = ball.owner;
      const speed = Math.hypot(owner.vx, owner.vy);
      const offset = TUNING.dribbleOffset + (speed > TUNING.walkSpeed ? 10 : 0);
      ball.x = owner.x + Math.cos(owner.facing) * offset;
      ball.y = owner.y + Math.sin(owner.facing) * offset;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      ball.spin += speed * dt * 0.05;
      ball.x = clamp(ball.x, PITCH.left + 6, PITCH.right - 6);
      ball.y = clamp(ball.y, PITCH.top + 6, PITCH.bottom - 6);
      return;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const keep = Math.pow(TUNING.ballFriction, dt);
    ball.vx *= keep;
    ball.vy *= keep;
    ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.045;
    if (Math.hypot(ball.vx, ball.vy) < 9) {
      ball.vx = 0;
      ball.vy = 0;
    }

    this.bounceOffPosts();
    this.bounceOffBoundaries();
    if (this.state === "playing") this.tryCaptureBall();
  }

  bounceOffPosts() {
    const posts = [
      { x: PITCH.left, y: PITCH.centerY - PITCH.goalHalf },
      { x: PITCH.left, y: PITCH.centerY + PITCH.goalHalf },
      { x: PITCH.right, y: PITCH.centerY - PITCH.goalHalf },
      { x: PITCH.right, y: PITCH.centerY + PITCH.goalHalf },
    ];
    for (const post of posts) {
      const dx = this.ball.x - post.x;
      const dy = this.ball.y - post.y;
      const dist = Math.hypot(dx, dy);
      const minDist = TUNING.ballRadius + 5;
      if (dist > 0 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        this.ball.x = post.x + nx * minDist;
        this.ball.y = post.y + ny * minDist;
        const dot = this.ball.vx * nx + this.ball.vy * ny;
        if (dot < 0) {
          this.ball.vx -= 1.72 * dot * nx;
          this.ball.vy -= 1.72 * dot * ny;
          this.audio.postClang();
        }
      }
    }
  }

  bounceOffBoundaries() {
    const ball = this.ball;
    const r = TUNING.ballRadius;
    if (ball.y < PITCH.top + r) {
      ball.y = PITCH.top + r;
      ball.vy = Math.abs(ball.vy) * 0.72;
    }
    if (ball.y > PITCH.bottom - r) {
      ball.y = PITCH.bottom - r;
      ball.vy = -Math.abs(ball.vy) * 0.72;
    }
    const inMouth = Math.abs(ball.y - PITCH.centerY) < PITCH.goalHalf - 4;
    if (ball.x < PITCH.left + r) {
      if (inMouth && ball.x < PITCH.left - 12) this.scoreGoal(1);
      else if (!inMouth) {
        ball.x = PITCH.left + r;
        ball.vx = Math.abs(ball.vx) * 0.72;
      }
    }
    if (ball.x > PITCH.right - r) {
      if (inMouth && ball.x > PITCH.right + 12) this.scoreGoal(0);
      else if (!inMouth) {
        ball.x = PITCH.right - r;
        ball.vx = -Math.abs(ball.vx) * 0.72;
      }
    }
    // Net back-stops so a scored ball settles inside the goal box.
    ball.x = clamp(ball.x, PITCH.left - PITCH.goalDepth + r, PITCH.right + PITCH.goalDepth - r);
  }

  scoreGoal(teamId) {
    if (this.state !== "playing") return;
    this.score[teamId] += 1;
    this.lastScorer = teamId;
    this.state = "goal";
    this.stateTimer = TUNING.goalCelebrationSeconds;
    this.banner = teamId === 0 ? "GOAL! TROPIKA!" : "GOAL — KARANG";
    this.bannerSub = `Tropika ${this.score[0]} : ${this.score[1]} Karang`;
    this.ball.vx *= 0.25;
    this.ball.vy *= 0.25;
    const mouth = goalMouth(teamId);
    this.spawnConfetti(mouth.x, mouth.y, 130, Math.random);
    this.spawnConfetti(PITCH.centerX, PITCH.top + 90, 70, Math.random);
    this.audio.goalRoar();
    this.audio.whistle(1);
  }

  tryCaptureBall() {
    const ball = this.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    for (const player of this.players) {
      if (player === ball.lastKicker && ball.kickLock > 0) continue;
      const reach = player.role === "GK" ? TUNING.keeperReach : TUNING.outfieldReach;
      const maxSpeed = player.role === "GK" ? 980 : 700;
      if (speed > maxSpeed) continue;
      if (distance(player.x, player.y, ball.x, ball.y) < reach) {
        ball.owner = player;
        ball.vx = 0;
        ball.vy = 0;
        // A fresh touch needs a beat before the next kick, so play breathes
        // instead of ping-ponging between instant shots.
        player.kickCooldown = Math.max(player.kickCooldown, 0.55);
        if (player.role === "GK") player.kickCooldown = 0.85;
        if (this.passTarget === player) this.passTarget = null;
        this.pickControlled();
        break;
      }
    }
  }

  updateBallTrail(dt) {
    const speed = Math.hypot(this.ball.vx, this.ball.vy);
    if (!this.ball.owner && speed > 260) {
      this.ballTrail.push({ x: this.ball.x, y: this.ball.y, life: 0.32 });
    }
    for (const point of this.ballTrail) point.life -= dt;
    this.ballTrail = this.ballTrail.filter((point) => point.life > 0);
  }

  spawnConfetti(x, y, count, random) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 90 + random() * 340;
      this.confetti.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 190,
        rot: random() * Math.PI,
        vr: (random() - 0.5) * 11,
        size: 5 + random() * 7,
        color: CONFETTI_COLORS[Math.floor(random() * CONFETTI_COLORS.length)],
        life: 1.6 + random() * 1.5,
      });
    }
  }

  updateConfetti(dt) {
    for (const piece of this.confetti) {
      piece.life -= dt;
      piece.vy += 330 * dt;
      piece.vx *= Math.pow(0.35, dt);
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.rot += piece.vr * dt;
    }
    this.confetti = this.confetti.filter((piece) => piece.life > 0 && piece.y < 820);
  }

  clockText() {
    const total = Math.ceil(this.clock);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${String(seconds).padStart(2, "0")}`;
  }
}
