// Match world: players, ball, goals, physics, AI and scoring.
// One job: the rules of soccer on this pitch. Rendering lives in render.js.
import { PITCH, TEAMS, TUNING, FORMATION, MATCH_SECONDS } from './config.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export class World {
  constructor(seed = 1) {
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.resetMatch();
  }

  pitchLeft() { return PITCH.marginX; }
  pitchRight() { return PITCH.marginX + PITCH.width; }
  pitchTop() { return PITCH.marginY; }
  pitchBottom() { return PITCH.marginY + PITCH.height; }
  pitchCenterY() { return PITCH.marginY + PITCH.height / 2; }

  resetMatch() {
    this.scoreHome = 0;
    this.scoreAway = 0;
    this.timeLeft = MATCH_SECONDS;
    this.goalScorer = null; // 'home' | 'away' | null
    this.goalTimer = 0;
    this.lastTouch = null;
    this.shotsHome = 0;
    this.shotsAway = 0;
    this.passesHome = 0;
    this.passesAway = 0;
    this.players = [];
    for (const team of [TEAMS.home, TEAMS.away]) {
      FORMATION.forEach((slot, i) => {
        this.players.push(this.makePlayer(team, slot, i));
      });
    }
    this.controlledIndex = 4; // home forward starts with the ball
    this.resetKickoff('home');
  }

  makePlayer(team, slot, index) {
    return {
      team: team.key,
      role: slot.role,
      index,
      x: 0, y: 0, vx: 0, vy: 0,
      stamina: TUNING.staminaMax,
      tackleTimer: 0,
      homeX: 0, homeY: 0,
      name: `${team.short}-${slot.role}${index}`,
    };
  }

  formationSpot(player) {
    const team = player.team === 'home' ? TEAMS.home : TEAMS.away;
    const slot = FORMATION[player.index];
    const dir = team.attackDir;
    const left = this.pitchLeft();
    const top = this.pitchTop();
    // x measured from the team's own goal line toward the attack.
    const fx = dir === 1 ? slot.x : 1 - slot.x;
    return {
      x: left + fx * PITCH.width,
      y: top + slot.y * PITCH.height,
    };
  }

  resetKickoff(kickingTeam) {
    for (const p of this.players) {
      const spot = this.formationSpot(p);
      p.x = spot.x; p.y = spot.y; p.vx = 0; p.vy = 0;
      p.homeX = spot.x; p.homeY = spot.y;
      p.stamina = TUNING.staminaMax;
    }
    const cx = this.pitchLeft() + PITCH.width / 2;
    const cy = this.pitchCenterY();
    this.ball = { x: cx, y: cy, z: 0, vz: 0, vx: 0, vy: 0, owner: null, lastKick: null };
    // Kickoff taker stands on the ball; the other forward waits just behind.
    const taker = this.players.find((p) => p.team === kickingTeam && p.role === 'FW');
    if (taker) { taker.x = cx - (kickingTeam === 'home' ? 26 : -26); taker.y = cy; }
    const other = this.players.find((p) => p.team === kickingTeam && p.role === 'MF');
    if (other) { other.x = cx - (kickingTeam === 'home' ? 70 : -70); other.y = cy + 40; }
    this.ball.owner = taker || null;
    this.lastTouch = kickingTeam;
    this.controlledIndex = this.players.indexOf(taker);
    this.goalScorer = null;
    this.goalTimer = 0;
  }

  controlledPlayer() { return this.players[this.controlledIndex]; }

  nearestHomePlayerToBall() {
    let best = null; let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== 'home' || p.role === 'GK') continue;
      const d = dist(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best || this.players[4];
  }

  // Switch control to the home outfield player nearest the ball.
  autoSwitch() {
    const next = this.nearestHomePlayerToBall();
    this.controlledIndex = this.players.indexOf(next);
  }

  kickBall(player, dirX, dirY, speed, height = 0) {
    const len = Math.hypot(dirX, dirY) || 1;
    this.ball.vx = (dirX / len) * speed;
    this.ball.vy = (dirY / len) * speed;
    this.ball.vz = height;
    this.ball.owner = null;
    this.ball.lastKick = player.team;
    this.lastTouch = player.team;
  }

  passBall(player, aimX, aimY) {
    // Best teammate in the aim direction: most aligned, not too far.
    let best = null; let bestScore = -Infinity;
    for (const mate of this.players) {
      if (mate.team !== player.team || mate === player) continue;
      const dx = mate.x - player.x;
      const dy = mate.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d < 30 || d > 620) continue;
      const align = (dx * aimX + dy * aimY) / d;
      const score = align * 2 - d / 620;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    if (!best) return false;
    const dx = best.x - player.x;
    const dy = best.y - player.y;
    const d = Math.hypot(dx, dy);
    const speed = Math.min(TUNING.ballMaxSpeed, TUNING.passSpeed + d * 0.55);
    this.kickBall(player, dx, dy, speed, 0);
    this.ball.owner = best; // soft lead: receiver traps it on arrival
    this.ball.passTarget = best;
    if (player.team === 'home') this.passesHome++; else this.passesAway++;
    return true;
  }

  shootBall(player, aimX, aimY, power) {
    const targetY = this.pitchCenterY() + (this.rng() - 0.5) * PITCH.goalWidth * 0.7;
    const goalX = player.team === 'home' ? this.pitchRight() : this.pitchLeft();
    let dx = goalX - player.x;
    let dy = targetY - player.y;
    // Blend the aim direction in so the mouse matters.
    dx = dx * 0.7 + aimX * 260;
    dy = dy * 0.7 + aimY * 260;
    const speed = TUNING.shotBaseSpeed + power * TUNING.shotChargeMax;
    const height = 90 + power * 220; // rising shot: arcs up, shadow stays on the ground
    this.kickBall(player, dx, dy, speed, height);
    if (player.team === 'home') this.shotsHome++; else this.shotsAway++;
  }

  // --- per-frame update -------------------------------------------------
  update(dt, input, sound, state) {
    if (state !== 'play') return;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      return; // main.js moves to full-time
    }
    if (this.goalTimer > 0) {
      this.goalTimer -= dt;
      this.updateBall(dt, sound);
      if (this.goalTimer <= 0) {
        const conceding = this.goalScorer === 'home' ? 'away' : 'home';
        this.resetKickoff(conceding);
      }
      return;
    }

    const me = this.controlledPlayer();
    const move = input.moveVector();
    const sprinting = input.sprinting() && me.stamina > 1 && (move.x !== 0 || move.y !== 0);
    if (sprinting) me.stamina = Math.max(0, me.stamina - TUNING.staminaDrainPerSecond * dt);
    else me.stamina = Math.min(TUNING.staminaMax, me.stamina + TUNING.staminaRegenPerSecond * dt);
    const speed = TUNING.playerMaxSpeed * (sprinting ? TUNING.sprintMultiplier : 1);
    me.vx += move.x * TUNING.playerAccel * dt;
    me.vy += move.y * TUNING.playerAccel * dt;
    const mSpeed = Math.hypot(me.vx, me.vy);
    if (mSpeed > speed) { me.vx = (me.vx / mSpeed) * speed; me.vy = (me.vy / mSpeed) * speed; }

    // Passing and shooting from the controlled player.
    if (this.ball.owner === me) {
      if (input.passing()) {
        const aim = input.aimFrom(me.x, me.y);
        if (this.passBall(me, aim.x, aim.y)) sound.pass();
        else sound.click();
      }
      if (input.shooting()) {
        this.charge = Math.min(1, (this.charge || 0) + dt / TUNING.shotChargeSeconds);
      } else if (this.charge > 0.05) {
        const aim = input.aimFrom(me.x, me.y);
        this.shootBall(me, aim.x, aim.y, this.charge);
        sound.kick(this.charge);
        this.charge = 0;
      }
    } else {
      this.charge = 0;
    }

    this.updateAI(dt, sound);
    this.updatePlayers(dt);
    this.updateBall(dt, sound);
    this.checkGoal(sound);
    this.checkOutOfBounds(sound);
  }

  updateAI(dt, sound) {
    const ball = this.ball;
    for (const p of this.players) {
      if (p === this.controlledPlayer()) continue;
      if (p.tackleTimer > 0) p.tackleTimer -= dt;
      const team = p.team === 'home' ? TEAMS.home : TEAMS.away;
      const spot = this.formationSpot(p);
      let tx = spot.x;
      let ty = spot.y;
      const hasBall = ball.owner === p;
      const teamHasBall = ball.owner && ball.owner.team === p.team;
      const ballLoose = !ball.owner;

      if (p.role === 'GK') {
        // Goalkeeper: guard the goal line, track the ball's y, dive at close shots.
        const goalX = team.attackDir === 1 ? this.pitchLeft() : this.pitchRight();
        const guardX = goalX + (team.attackDir === 1 ? 26 : -26);
        tx = guardX;
        ty = clamp(this.pitchCenterY() + (ball.y - this.pitchCenterY()) * 0.55,
          this.pitchCenterY() - PITCH.goalWidth / 2 - 10,
          this.pitchCenterY() + PITCH.goalWidth / 2 + 10);
        const dBall = dist(p.x, p.y, ball.x, ball.y);
        if (dBall < 46 && ball.owner !== p && ball.z < 40) {
          // Smother the ball.
          this.kickBall(p, team.attackDir * -1, (this.pitchCenterY() - ball.y) * 0.01, 260, 60);
          sound.kick(0.3);
          ball.owner = null;
        }
      } else if (hasBall) {
        // Dribble toward the enemy goal, veering away from the nearest marker.
        const goalX = team.attackDir === 1 ? this.pitchRight() : this.pitchLeft();
        tx = goalX; ty = this.pitchCenterY();
        const dGoal = dist(p.x, p.y, goalX, this.pitchCenterY());
        if (dGoal < 300 && Math.random() < dt * 1.4) {
          this.shootBall(p, team.attackDir, (this.rng() - 0.5) * 0.6, 0.35 + this.rng() * 0.5);
          sound.kick(0.6);
        } else if (dGoal < 520 && Math.random() < dt * 0.5) {
          const aimX = team.attackDir;
          const aimY = (this.rng() - 0.5) * 1.2;
          if (this.passBall(p, aimX, aimY)) sound.pass();
        }
      } else if (teamHasBall) {
        // Make runs: push upfield, spread wide.
        tx = spot.x + team.attackDir * 90;
        ty = spot.y + (ball.y - this.pitchCenterY()) * 0.25;
      } else {
        // Defending: nearest outfield player presses the ball, others mark / hold shape.
        const mates = this.players.filter((q) => q.team === p.team && q.role !== 'GK');
        const nearest = mates.reduce((a, b) => (dist(a.x, a.y, ball.x, ball.y) < dist(b.x, b.y, ball.x, ball.y) ? a : b));
        if (p === nearest || ballLoose) {
          tx = ball.x; ty = ball.y;
          const dBall = dist(p.x, p.y, ball.x, ball.y);
          if (dBall < TUNING.tackleRadius && p.tackleTimer <= 0 && ball.owner && ball.owner.team !== p.team) {
            // Tackle: knock the ball loose toward the side.
            const side = this.rng() > 0.5 ? 1 : -1;
            this.kickBall(p, team.attackDir * 0.4, side * 0.9, 300, 40);
            ball.owner = null;
            p.tackleTimer = TUNING.tackleCooldown;
            sound.kick(0.35);
            if (p.team === 'away') this.autoSwitch();
          }
        } else {
          tx = spot.x + (ball.x - this.pitchLeft() - PITCH.width / 2) * 0.18;
          ty = spot.y + (ball.y - this.pitchCenterY()) * 0.2;
        }
      }

      // Steer toward target with simple acceleration + speed cap.
      const dx = tx - p.x;
      const dy = ty - p.y;
      const d = Math.hypot(dx, dy);
      const aiSpeed = p.role === 'GK' ? 235 : 208;
      if (d > 6) {
        p.vx += (dx / d) * TUNING.playerAccel * 0.9 * dt;
        p.vy += (dy / d) * TUNING.playerAccel * 0.9 * dt;
      }
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > aiSpeed) { p.vx = (p.vx / sp) * aiSpeed; p.vy = (p.vy / sp) * aiSpeed; }
      // AI stamina: slow shuffle back when tired is skipped — keep the game flowing.
    }
  }

  updatePlayers(dt) {
    for (const p of this.players) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.12, dt);
      p.vy *= Math.pow(0.12, dt);
      // Keep players on the pitch (goalkeepers may step into the goal mouth).
      const pad = TUNING.playerRadius;
      p.x = clamp(p.x, this.pitchLeft() - 30, this.pitchRight() + 30);
      p.y = clamp(p.y, this.pitchTop() - pad, this.pitchBottom() + pad);
    }
    // Gentle separation so players never stack on one spot.
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = TUNING.playerRadius * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
  }

  updateBall(dt, sound) {
    const b = this.ball;
    if (b.owner) {
      // Dribble: ball stays at the owner's feet, nudged ahead of movement.
      const sp = Math.hypot(b.owner.vx, b.owner.vy);
      const nx = sp > 20 ? b.owner.vx / sp : (b.owner.team === 'home' ? 1 : -1);
      const ny = sp > 20 ? b.owner.vy / sp : 0;
      b.x = b.owner.x + nx * (TUNING.playerRadius + 8);
      b.y = b.owner.y + ny * (TUNING.playerRadius + 8);
      b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
      return;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const damp = Math.exp(-TUNING.ballFriction * dt);
    b.vx *= damp; b.vy *= damp;
    // Height arc: gravity pulls a rising shot back down.
    if (b.z > 0 || b.vz > 0) {
      b.z += b.vz * dt;
      b.vz -= 620 * dt;
      if (b.z <= 0) { b.z = 0; if (Math.abs(b.vz) > 120) sound.bounce(); b.vz = 0; }
    }
    // Loose-ball pickup: nearest player within reach traps it.
    if (b.z < 30) {
      let best = null; let bestD = 26;
      for (const p of this.players) {
        const d = dist(p.x, p.y, b.x, b.y);
        if (d < bestD) { bestD = d; best = p; }
      }
      if (best) {
        // A pass target traps cleanly; anyone else traps a slow ball.
        const speed = Math.hypot(b.vx, b.vy);
        if (b.passTarget === best || speed < 420) {
          b.owner = best;
          b.passTarget = null;
          b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
          this.lastTouch = best.team;
          if (best.team === 'home') this.autoSwitch();
          return;
        }
      }
      b.passTarget = null;
    }
    // Posts and crossbar: bounce off the goal frame.
    this.bounceOffPosts(sound);
  }

  bounceOffPosts(sound) {
    const b = this.ball;
    if (b.z > 70) return; // high shots fly over the frame
    const cy = this.pitchCenterY();
    const half = PITCH.goalWidth / 2;
    for (const gx of [this.pitchLeft(), this.pitchRight()]) {
      for (const py of [cy - half, cy + half]) {
        const d = dist(b.x, b.y, gx, py);
        if (d < TUNING.ballRadius + 6 && d > 0.01) {
          const nx = (b.x - gx) / d;
          const ny = (b.y - py) / d;
          const dot = b.vx * nx + b.vy * ny;
          if (dot < 0) {
            b.vx -= 2 * dot * nx;
            b.vy -= 2 * dot * ny;
            b.vx *= 0.7; b.vy *= 0.7;
            sound.bounce();
          }
        }
      }
    }
  }

  inGoalMouth(y) {
    const cy = this.pitchCenterY();
    return Math.abs(y - cy) < PITCH.goalWidth / 2 - 4;
  }

  checkGoal(sound) {
    const b = this.ball;
    if (b.owner || this.goalTimer > 0) return;
    if (b.z > 70) return; // over the bar is not a goal
    if (b.x < this.pitchLeft() - 4 && this.inGoalMouth(b.y)) {
      this.onGoal('away', sound); // away attacked the left goal
    } else if (b.x > this.pitchRight() + 4 && this.inGoalMouth(b.y)) {
      this.onGoal('home', sound);
    }
  }

  onGoal(team, sound) {
    if (team === 'home') this.scoreHome++; else this.scoreAway++;
    this.goalScorer = team;
    this.goalTimer = TUNING.goalBannerSeconds;
    this.ball.vx = 0; this.ball.vy = 0;
    this.ball.x = clamp(this.ball.x, this.pitchLeft(), this.pitchRight());
    sound.goalHorn();
    sound.cheer();
  }

  checkOutOfBounds(sound) {
    const b = this.ball;
    if (b.owner || this.goalTimer > 0) return;
    const outTop = b.y < this.pitchTop() - 6;
    const outBottom = b.y > this.pitchBottom() + 6;
    const outLeft = b.x < this.pitchLeft() - PITCH.goalDepth - 6 && !this.inGoalMouth(b.y);
    const outRight = b.x > this.pitchRight() + PITCH.goalDepth + 6 && !this.inGoalMouth(b.y);
    if (!outTop && !outBottom && !outLeft && !outRight) return;
    // Simple, fair restart: throw-in style — ball back to the nearest
    // player of the team that did NOT touch it last, near the touchline.
    const other = this.lastTouch === 'home' ? 'away' : 'home';
    const taker = this.players.find((p) => p.team === other && p.role === 'MF')
      || this.players.find((p) => p.team === other);
    const nx = clamp(b.x, this.pitchLeft() + 60, this.pitchRight() - 60);
    const ny = clamp(b.y, this.pitchTop() + 40, this.pitchBottom() - 40);
    taker.x = nx; taker.y = ny;
    b.x = nx; b.y = ny; b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
    b.owner = taker;
    this.lastTouch = other;
    if (other === 'home') this.autoSwitch();
    sound.whistle(1);
  }

  clockText() {
    const total = Math.max(0, Math.ceil(this.timeLeft));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  result() {
    if (this.scoreHome > this.scoreAway) return 'win';
    if (this.scoreHome < this.scoreAway) return 'lose';
    return 'draw';
  }
}
