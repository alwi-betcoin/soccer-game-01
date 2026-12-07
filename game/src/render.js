// All drawing: pitch, stands and crowd, players, ball, HUD and screens.
// One job: what the game looks like. No game logic lives here.
import { PITCH, CANVAS, TEAMS, TUNING } from './config.js';
import { mulberry32 } from './world.js';

const STRIPES = ['#2f9e44', '#2b8f3e'];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowdRng = mulberry32(20261207);
    this.crowd = [];
    for (let i = 0; i < TUNING.crowdCount; i++) {
      this.crowd.push({
        x: this.crowdRng(),
        y: this.crowdRng(),
        hue: this.crowdRng(),
        phase: this.crowdRng() * Math.PI * 2,
        speed: 2 + this.crowdRng() * 3,
      });
    }
  }

  draw(world, state, opts) {
    const ctx = this.ctx;
    const time = opts.time;
    const cheering = world.goalTimer > 0 ? 1 : 0;
    ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
    this.drawStands(ctx, time, cheering);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    this.drawPlayers(ctx, world);
    this.drawBall(ctx, world);
    this.drawScoreboard(ctx, world);
    this.drawStamina(ctx, world);
    if (state === 'menu') this.drawMenu(ctx, world);
    else if (state === 'countdown') this.drawCountdown(ctx, opts.countdown);
    else if (state === 'goal') this.drawGoalBanner(ctx, world, time);
    else if (state === 'end') this.drawFullTime(ctx, world);
    else if (state === 'paused') this.drawPaused(ctx, world);
    if (state === 'play' && world.charge > 0.05) this.drawShotMeter(ctx, world);
  }

  drawStands(ctx, time, cheering) {
    // Arena bowl: dark surround, then two stands top and bottom.
    ctx.fillStyle = '#17251c';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    const standH = 62;
    ctx.fillStyle = '#24382c';
    ctx.fillRect(0, 0, CANVAS.width, standH);
    ctx.fillRect(0, CANVAS.height - standH, CANVAS.width, standH);
    ctx.fillStyle = '#2e4a38';
    ctx.fillRect(0, standH - 8, CANVAS.width, 8);
    ctx.fillRect(0, CANVAS.height - standH, CANVAS.width, 8);
    // Animated crowd dots; they jump and wave when a goal goes in.
    for (const fan of this.crowd) {
      const top = fan.y < 0.5;
      const x = 20 + fan.x * (CANVAS.width - 40);
      const y = top ? 8 + fan.y * 2 * (standH - 20) : CANVAS.height - standH + 8 + (fan.y - 0.5) * 2 * (standH - 20);
      const jump = cheering ? Math.abs(Math.sin(time * fan.speed + fan.phase)) * 10 : Math.sin(time * 1.2 + fan.phase) * 1.2;
      const palette = ['#f4d35e', '#ee964b', '#f95738', '#e0fbfc', '#8ecae6', '#ff8fa3'];
      ctx.fillStyle = palette[Math.floor(fan.hue * palette.length)];
      ctx.beginPath();
      ctx.arc(x, y - jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Arena name on the bottom stand, clear of the scoreboard up top.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('E M B E R F I E L D   A R E N A', CANVAS.width / 2, CANVAS.height - 24);
  }

  drawPitch(ctx) {
    const x = PITCH.marginX;
    const y = PITCH.marginY;
    const w = PITCH.width;
    const h = PITCH.height;
    // Mowed stripes.
    const stripeW = w / 12;
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = STRIPES[i % 2];
      ctx.fillRect(x + i * stripeW, y, stripeW + 1, h);
    }
    // Touchlines and halfway line.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
    // Centre circle and spot.
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty areas, six-yard boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dir * 150), y + h / 2 - 190, 150, 380);
      ctx.strokeRect(Math.min(gx, gx + dir * 62), y + h / 2 - 110, 62, 220);
      ctx.beginPath();
      ctx.arc(gx + dir * 105, y + h / 2, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx + dir * 150, y + h / 2, 72, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
      ctx.stroke();
    }
    // Corner arcs.
    for (const cx of [x, x + w]) {
      for (const cy of [y, y + h]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  drawGoals(ctx) {
    const cy = PITCH.marginY + PITCH.height / 2;
    const half = PITCH.goalWidth / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.marginX : PITCH.marginX + PITCH.width;
      const dir = side === 0 ? -1 : 1;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(gx, gx + dir * PITCH.goalDepth), cy - half, PITCH.goalDepth, PITCH.goalWidth);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const ny = cy - half + (i * PITCH.goalWidth) / 4;
        ctx.beginPath(); ctx.moveTo(gx, ny); ctx.lineTo(gx + dir * PITCH.goalDepth, ny); ctx.stroke();
      }
      // Frame: posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx, cy - half); ctx.lineTo(gx, cy + half);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gx, cy - half, 5, 0, Math.PI * 2);
      ctx.arc(gx, cy + half, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
  }

  drawPlayers(ctx, world) {
    const me = world.controlledPlayer();
    for (const p of world.players) {
      const team = p.team === 'home' ? TEAMS.home : TEAMS.away;
      // Control ring under the player you drive.
      if (p === me) {
        ctx.strokeStyle = '#ffd60a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 12, 22, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd60a';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 34);
        ctx.lineTo(p.x - 7, p.y - 44);
        ctx.lineTo(p.x + 7, p.y - 44);
        ctx.closePath();
        ctx.fill();
      }
      // Shadow, body, head, shirt number.
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 13, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = team.shirt;
      ctx.beginPath();
      ctx.arc(p.x, p.y, TUNING.playerRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.shirtDark;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#f8edeb';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 4, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(p.index + 1), p.x, p.y + 9);
      // Goalkeeper gloves: yellow cuffs.
      if (p.role === 'GK') {
        ctx.fillStyle = '#ffd60a';
        ctx.fillRect(p.x - 15, p.y - 2, 5, 5);
        ctx.fillRect(p.x + 10, p.y - 2, 5, 5);
      }
    }
  }

  drawBall(ctx, world) {
    const b = world.ball;
    // Ground shadow: stays on the pitch while the ball rises.
    const shadowScale = Math.max(0.45, 1 - b.z / 320);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 6, TUNING.ballRadius * shadowScale + 2, 4.5 * shadowScale + 1, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - b.z * 0.45;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, by, TUNING.ballRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1d3557';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Pentagon patches so the ball reads at speed.
    ctx.fillStyle = '#1d3557';
    ctx.beginPath();
    ctx.arc(b.x, by, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x - 6, by - 3, 2, 0, Math.PI * 2);
    ctx.arc(b.x + 6, by - 3, 2, 0, Math.PI * 2);
    ctx.arc(b.x, by + 6, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawScoreboard(ctx, world) {
    const cx = CANVAS.width / 2;
    const w = 340;
    const h = 44;
    const x = cx - w / 2;
    const y = 8;
    ctx.fillStyle = 'rgba(10,16,12,0.88)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = TEAMS.home.shirt;
    ctx.fillText('MER', x + 44, y + h / 2 + 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${world.scoreHome} — ${world.scoreAway}`, cx, y + h / 2 + 1);
    ctx.fillStyle = TEAMS.away.shirt;
    ctx.fillText('HAR', x + w - 44, y + h / 2 + 1);
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(world.clockText(), cx, y + h + 16);
    ctx.textBaseline = 'alphabetic';
  }

  drawStamina(ctx, world) {
    const me = world.controlledPlayer();
    if (!me) return;
    const x = 24;
    const y = CANVAS.height - 44;
    const w = 200;
    const h = 12;
    ctx.fillStyle = 'rgba(10,16,12,0.92)';
    ctx.beginPath();
    ctx.roundRect(x - 8, y - 20, w + 140, 40, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STAMINA', x, y - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.roundRect(x, y + 2, w, h, 6);
    ctx.fill();
    const frac = me.stamina / TUNING.staminaMax;
    ctx.fillStyle = frac > 0.35 ? '#80ed99' : '#ff6b6b';
    ctx.beginPath();
    ctx.roundRect(x, y + 2, Math.max(8, w * frac), h, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Shift = sprint', x + w + 12, y + 12);
  }

  drawShotMeter(ctx, world) {
    const me = world.controlledPlayer();
    const w = 90;
    const h = 10;
    const x = me.x - w / 2;
    const y = me.y - 52;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.beginPath();
    ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 6);
    ctx.fill();
    ctx.fillStyle = world.charge > 0.75 ? '#ff5964' : '#ffd60a';
    ctx.beginPath();
    ctx.roundRect(x, y, w * (world.charge || 0), h, 5);
    ctx.fill();
  }

  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(8,14,10,0.86)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  drawMenu(ctx, world) {
    ctx.fillStyle = 'rgba(6,12,8,0.55)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    this.panel(ctx, 290, 150, 700, 470);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('MERIDIAN STRIKERS', CANVAS.width / 2, 235);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('vs  HARBOR ROVERS', CANVAS.width / 2, 278);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Emberfield Arena  ·  5 v 5  ·  2-minute match', CANVAS.width / 2, 318);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('WASD / Arrows — move      Mouse — aim', CANVAS.width / 2, 372);
    ctx.fillText('Click or X — pass      Space (hold) — shoot', CANVAS.width / 2, 400);
    ctx.fillText('Shift — sprint (stamina)      P — pause      M — mute', CANVAS.width / 2, 428);
    ctx.fillStyle = '#80ed99';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER or CLICK to kick off', CANVAS.width / 2, 500);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Pass to shape a move, sprint to beat a man, charge a shot to lift it.', CANVAS.width / 2, 566);
    ctx.fillText('First to lead when the whistle blows wins.', CANVAS.width / 2, 590);
  }

  drawCountdown(ctx, n) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,12,8,0.45)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 110px system-ui, sans-serif';
    ctx.fillText(String(Math.max(1, Math.ceil(n))), CANVAS.width / 2, CANVAS.height / 2 + 40);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffd60a';
    ctx.fillText('KICK-OFF', CANVAS.width / 2, CANVAS.height / 2 + 100);
  }

  drawGoalBanner(ctx, world, time) {
    const team = world.goalScorer === 'home' ? TEAMS.home : TEAMS.away;
    const pop = 1 + Math.sin(Math.min(1, (TUNING.goalBannerSeconds - world.goalTimer) * 4)) * 0.06;
    ctx.save();
    ctx.translate(CANVAS.width / 2, 300);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,14,10,0.8)';
    ctx.beginPath();
    ctx.roundRect(-260, -70, 520, 150, 18);
    ctx.fill();
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText('GOAL!', 0, 8);
    ctx.fillStyle = team.shirt;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${team.name}  ·  ${world.scoreHome} — ${world.scoreAway}`, 0, 52);
    ctx.restore();
  }

  drawFullTime(ctx, world) {
    ctx.fillStyle = 'rgba(6,12,8,0.6)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    this.panel(ctx, 340, 170, 600, 430);
    const result = world.result();
    const headline = result === 'win' ? 'MERIDIAN WIN!' : result === 'lose' ? 'HARBOR WIN' : 'DRAW';
    const color = result === 'win' ? '#80ed99' : result === 'lose' ? '#ff6b6b' : '#ffd60a';
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(headline, CANVAS.width / 2, 262);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(`MER ${world.scoreHome} — ${world.scoreAway} HAR`, CANVAS.width / 2, 332);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(`Full time at Emberfield Arena`, CANVAS.width / 2, 378);
    ctx.fillText(`Shots  MER ${world.shotsHome} — ${world.shotsAway} HAR`, CANVAS.width / 2, 412);
    ctx.fillText(`Passes  MER ${world.passesHome} — ${world.passesAway} HAR`, CANVAS.width / 2, 442);
    ctx.fillStyle = '#80ed99';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press R or CLICK to play again', CANVAS.width / 2, 520);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Thanks for playing Meridian Strikers.', CANVAS.width / 2, 566);
  }

  drawPaused(ctx, world) {
    ctx.fillStyle = 'rgba(6,12,8,0.55)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    this.panel(ctx, 440, 300, 400, 190);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', CANVAS.width / 2, 380);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('P — resume      M — mute', CANVAS.width / 2, 428);
    ctx.fillText('R — restart match', CANVAS.width / 2, 456);
  }
}
