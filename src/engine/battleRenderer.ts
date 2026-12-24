import { UNIT_STATS } from '../data/units';
import { BATTLE_WORLD_H, BATTLE_WORLD_W, computeEffectiveRange } from './battleEngine';
import type { BattleSquad, BattleState } from '../types/game';

export function screenToBattleWorld(
  sx: number,
  sy: number,
  canvasW: number,
  canvasH: number,
): { wx: number; wy: number } {
  const scale = Math.min(canvasW / BATTLE_WORLD_W, canvasH / BATTLE_WORLD_H);
  const ox = (canvasW - BATTLE_WORLD_W * scale) / 2;
  const oy = (canvasH - BATTLE_WORLD_H * scale) / 2;
  return { wx: (sx - ox) / scale, wy: (sy - oy) / scale };
}

export function hitTestBattleSquad(state: BattleState, wx: number, wy: number): BattleSquad | null {
  for (let i = state.squads.length - 1; i >= 0; i--) {
    const sq = state.squads[i];
    if (sq.troops <= 0) continue;
    if (Math.hypot(wx - sq.x, wy - sq.y) < 32) return sq;
  }
  return null;
}

export function hitTestWall(state: BattleState, wx: number, wy: number): string | null {
  for (const w of state.walls) {
    if (w.breached) continue;
    if (wx >= w.x - 10 && wx <= w.x + w.w + 10 && wy >= w.y - 10 && wy <= w.y + w.h + 10) return w.id;
  }
  return null;
}

export function renderBattleScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: BattleState,
): void {
  const scale = Math.min(width / BATTLE_WORLD_W, height / BATTLE_WORLD_H);
  const ox = (width - BATTLE_WORLD_W * scale) / 2;
  const oy = (height - BATTLE_WORLD_H * scale) / 2;

  ctx.save();
  ctx.fillStyle = '#14110c';
  ctx.fillRect(0, 0, width, height);

  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // Biome base terrain wash
  const biomeBase =
    state.config.biome === 'desert_oasis'
      ? ['#57442c', '#3d2f1e']
      : state.config.biome === 'walled_metropolis'
        ? ['#473c2e', '#32291f']
        : state.config.biome === 'mountain'
          ? ['#3f4232', '#2c2f23']
          : state.config.weather === 'snow'
            ? ['#6d767a', '#4f585c']
            : ['#4b5234', '#353a24'];
  const bg = ctx.createLinearGradient(0, 0, BATTLE_WORLD_W, BATTLE_WORLD_H);
  bg.addColorStop(0, biomeBase[0]);
  bg.addColorStop(1, biomeBase[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, BATTLE_WORLD_W, BATTLE_WORLD_H);

  // Subtle topographic contours
  ctx.strokeStyle = 'rgba(240, 224, 190, 0.06)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(260 + i * 160, 220 + (i % 2) * 210, 140, 75, 0.25, 0, Math.PI * 2);
    ctx.stroke();
  }

  // City courtyard plaza for siege maps
  if (state.config.isSiege) {
    ctx.fillStyle = 'rgba(130, 114, 92, 0.24)';
    ctx.fillRect(700, 30, BATTLE_WORLD_W - 720, BATTLE_WORLD_H - 60);
    ctx.strokeStyle = 'rgba(218, 190, 140, 0.14)';
    for (let x = 740; x < BATTLE_WORLD_W - 30; x += 65) {
      for (let y = 80; y < BATTLE_WORLD_H - 70; y += 85) {
        ctx.fillStyle = 'rgba(42, 33, 25, 0.55)';
        ctx.fillRect(x, y, 36, 46);
        ctx.strokeRect(x, y, 36, 46);
      }
    }
  }

  // Terrain features (Hills, Rivers, Fords, Forests)
  for (const t of state.config.terrain) {
    if (t.type === 'hill') {
      const hg = ctx.createRadialGradient(t.x + t.w / 2, t.y + t.h / 2, 12, t.x + t.w / 2, t.y + t.h / 2, Math.max(t.w, t.h) * 0.65);
      hg.addColorStop(0, 'rgba(155, 134, 92, 0.36)');
      hg.addColorStop(1, 'rgba(80, 68, 42, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.ellipse(t.x + t.w / 2, t.y + t.h / 2, t.w * 0.56, t.h * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(227, 191, 118, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(t.x + t.w / 2, t.y + t.h / 2, t.w * 0.44, t.h * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(t.x + t.w / 2, t.y + t.h / 2, t.w * 0.24, t.h * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (t.type === 'river') {
      ctx.fillStyle = state.config.weather === 'snow' ? '#7ea0b8' : '#2f5870';
      ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.strokeStyle = 'rgba(195, 224, 240, 0.25)';
      ctx.lineWidth = 1.5;
      for (let ry = 20; ry < t.h; ry += 38) {
        const shift = (state.time * 12 + ry) % 24;
        ctx.beginPath();
        ctx.moveTo(t.x + 10, ry + shift);
        ctx.lineTo(t.x + t.w - 10, ry + shift + 8);
        ctx.stroke();
      }
    } else if (t.type === 'ford') {
      ctx.fillStyle = 'rgba(148, 134, 102, 0.72)';
      ctx.fillRect(t.x, t.y, t.w, t.h);
    } else if (t.type === 'forest') {
      ctx.fillStyle = 'rgba(32, 52, 28, 0.46)';
      ctx.beginPath();
      ctx.roundRect(t.x, t.y, t.w, t.h, 24);
      ctx.fill();
      ctx.strokeStyle = 'rgba(124, 163, 98, 0.35)';
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      // Stylized canopy clusters
      for (let cx = t.x + 24; cx < t.x + t.w - 14; cx += 34) {
        for (let cy = t.y + 24; cy < t.y + t.h - 14; cy += 30) {
          ctx.fillStyle = 'rgba(42, 72, 36, 0.72)';
          ctx.beginPath();
          ctx.arc(cx + Math.sin(cx + cy) * 6, cy + Math.cos(cx) * 5, 13, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    if (t.label) {
      ctx.font = 'italic 600 11px "Crimson Pro", serif';
      ctx.fillStyle = 'rgba(242, 224, 185, 0.65)';
      ctx.textAlign = 'center';
      ctx.fillText(t.label, t.x + t.w / 2, t.y + t.h - 8);
    }
  }

  // Supply & Remount Camp (Campamento de Remudas)
  const sc = state.supplyCamp;
  ctx.save();
  ctx.fillStyle = 'rgba(198, 151, 73, 0.14)';
  ctx.strokeStyle = 'rgba(227, 191, 118, 0.52)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(sc.x, sc.y, sc.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  // Small felt ger silhouette
  ctx.fillStyle = '#efe3ca';
  ctx.beginPath();
  ctx.arc(sc.x, sc.y - 4, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9e2a2b';
  ctx.beginPath();
  ctx.arc(sc.x, sc.y - 4, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#f2d99d';
  ctx.textAlign = 'center';
  ctx.fillText(`Remudas (${Math.round(sc.ammoPool)})`, sc.x, sc.y + 22);
  ctx.restore();

  // Siege Walls, Gates & Towers
  for (const w of state.walls) {
    if (w.breached) {
      ctx.fillStyle = 'rgba(110, 96, 78, 0.48)';
      ctx.fillRect(w.x - 4, w.y + 2, w.w + 8, w.h - 4);
      ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#ffbb96';
      ctx.textAlign = 'center';
      ctx.fillText('BRECHA', w.x + w.w / 2, w.y + w.h / 2 + 3);
      continue;
    }
    ctx.fillStyle = w.kind === 'gate' ? '#5c3c22' : w.kind === 'tower' ? '#7a7062' : '#8c8070';
    ctx.strokeStyle = '#261e16';
    ctx.lineWidth = 2;
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeRect(w.x, w.y, w.w, w.h);

    // Wall HP bar
    const hpRatio = Math.max(0, w.hp / w.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(w.x, w.y - 9, w.w, 5);
    ctx.fillStyle = hpRatio > 0.5 ? '#c69749' : '#e06d66';
    ctx.fillRect(w.x, w.y - 9, w.w * hpRatio, 5);
  }

  // Wind-Shifted Ballistic Range Ellipse for selected/hovered ranged squads
  for (const sq of state.squads) {
    if (sq.troops <= 0 || sq.side !== 'player') continue;
    const stats = UNIT_STATS[sq.archetype];
    if (!stats.isRanged) continue;
    const showRing = state.selectedSquadIds.includes(sq.id) || state.hoveredSquadId === sq.id;
    if (!showRing) continue;

    ctx.save();
    ctx.beginPath();
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const ang = (i / steps) * Math.PI * 2;
      const effR = computeEffectiveRange(state, sq, ang);
      const px = sq.x + Math.cos(ang) * effR;
      const py = sq.y + Math.sin(ang) * effR;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = sq.holdFire ? 'rgba(227, 191, 118, 0.03)' : 'rgba(78, 142, 196, 0.05)';
    ctx.strokeStyle = sq.holdFire ? 'rgba(227, 191, 118, 0.35)' : 'rgba(135, 195, 240, 0.38)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([6, 5]);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Order paths & Nerge / Mangudai vectors
  for (const sq of state.squads) {
    if (sq.troops <= 0 || sq.side !== 'player' || !state.selectedSquadIds.includes(sq.id)) continue;
    if (sq.order === 'hold') continue;

    ctx.save();
    ctx.strokeStyle =
      sq.order === 'mangudai_retreat'
        ? 'rgba(240, 201, 110, 0.72)'
        : sq.order === 'nerge_encircle'
          ? 'rgba(99, 179, 237, 0.72)'
          : sq.order === 'charge'
            ? 'rgba(229, 86, 74, 0.72)'
            : 'rgba(242, 224, 185, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(sq.x, sq.y);
    if (sq.waypoints.length > 0) {
      sq.waypoints.forEach((wp) => ctx.lineTo(wp.x, wp.y));
    } else {
      ctx.lineTo(sq.targetX, sq.targetY);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Draw Squads (miniature rider/infantry dots scaling with troop count + crisp NATO/steppe banner)
  for (const sq of state.squads) {
    if (sq.troops <= 0) continue;
    drawSquad(ctx, sq, state.selectedSquadIds.includes(sq.id));
  }

  // Projectiles (curved ballistic arcs)
  for (const p of state.projectiles) {
    const heightOffset = Math.sin(p.progress * Math.PI) * p.arcHeight;
    ctx.save();
    ctx.fillStyle =
      p.kind === 'firebomb' ? '#ff9b54' : p.kind === 'boulder' ? '#c9bfa8' : p.kind === 'whistling_arrow' ? '#f2d99d' : '#e8dec6';
    const r = p.kind === 'boulder' ? 4.8 : p.kind === 'firebomb' ? 5.5 : 2.3;
    ctx.beginPath();
    ctx.arc(p.x, p.y - heightOffset, r, 0, Math.PI * 2);
    ctx.fill();
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Particles
  for (const pt of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Ambient wind streaks / weather particles
  drawWeatherParticles(ctx, state);

  // Floating tactical callouts
  for (const c of state.callouts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life / c.maxLife));
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillText(c.text, c.x + 1, c.y + 1);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }

  // World frame & minimap
  ctx.strokeStyle = 'rgba(198, 151, 73, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, BATTLE_WORLD_W - 4, BATTLE_WORLD_H - 4);
  drawMinimap(ctx, state);
  ctx.restore();
}

function drawSquad(ctx: CanvasRenderingContext2D, sq: BattleSquad, selected: boolean): void {
  const stats = UNIT_STATS[sq.archetype];
  ctx.save();
  ctx.translate(sq.x, sq.y);
  if (sq.isConcealed) ctx.globalAlpha = 0.56;

  // Selection / Encirclement / Bait ring
  if (selected) {
    ctx.strokeStyle = '#f2d99d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (sq.isEncircled) {
    ctx.strokeStyle = '#63b3ed';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 31, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (sq.isBaited) {
    ctx.strokeStyle = '#f0c96e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Miniature soldiers dots arranged by squad ratio
  const dotCount = Math.max(2, Math.min(12, Math.ceil((sq.troops / sq.maxTroops) * 10)));
  for (let i = 0; i < dotCount; i++) {
    const col = (i % 4) - 1.5;
    const row = Math.floor(i / 4) - 1;
    ctx.fillStyle = sq.color;
    ctx.beginPath();
    ctx.arc(col * 8, row * 7, stats.isElephant ? 5.2 : stats.isSiege ? 5 : stats.isMounted ? 3.8 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = sq.accentColor;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  // Central Banner Emblem
  ctx.fillStyle = '#18130f';
  ctx.strokeStyle = sq.side === 'player' ? '#e3bf76' : sq.accentColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-12, -26, 24, 13, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff5dc';
  ctx.font = '700 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(sq.troops), 0, -16.5);

  // Micro bars: HP, Morale, Fatigue, Ammo
  const bw = 38;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(-bw / 2, 16, bw, 3.5);
  ctx.fillStyle = sq.side === 'player' ? '#7ca362' : '#c94c46';
  ctx.fillRect(-bw / 2, 16, bw * (sq.hp / sq.maxHp), 3.5);

  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(-bw / 2, 20.5, bw, 2.8);
  ctx.fillStyle = sq.isRouting ? '#e06d66' : '#4e8ec4';
  ctx.fillRect(-bw / 2, 20.5, bw * (sq.morale / 100), 2.8);

  if (sq.fatigue >= 30) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(-bw / 2, 24.5, bw, 2.2);
    ctx.fillStyle = sq.fatigue >= 75 ? '#e06d66' : '#e29659';
    ctx.fillRect(-bw / 2, 24.5, bw * (sq.fatigue / 100), 2.2);
  }

  if (sq.holdFire && stats.isRanged) {
    ctx.font = '700 8px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#f0c96e';
    ctx.fillText('ALTO FUEGO', 0, -30);
  }
  ctx.restore();
}

function drawWeatherParticles(ctx: CanvasRenderingContext2D, state: BattleState): void {
  const vx = Math.cos(state.windAngle) * (28 + state.windStrength * 52);
  const vy = Math.sin(state.windAngle) * (28 + state.windStrength * 52);
  const count = state.config.weather === 'clear' ? 18 : 42;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const px = ((i * 197 + state.time * vx) % BATTLE_WORLD_W + BATTLE_WORLD_W) % BATTLE_WORLD_W;
    const py = ((i * 131 + state.time * vy) % BATTLE_WORLD_H + BATTLE_WORLD_H) % BATTLE_WORLD_H;
    if (state.config.weather === 'snow') {
      ctx.fillStyle = 'rgba(240, 246, 255, 0.45)';
      ctx.beginPath();
      ctx.arc(px, py, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.config.weather === 'rain') {
      ctx.strokeStyle = 'rgba(180, 212, 235, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + vx * 0.14, py + vy * 0.14);
      ctx.stroke();
    } else {
      ctx.strokeStyle = state.config.weather === 'dust' ? 'rgba(227, 191, 130, 0.24)' : 'rgba(240, 235, 220, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(state.windAngle) * 18, py + Math.sin(state.windAngle) * 18);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawMinimap(ctx: CanvasRenderingContext2D, state: BattleState): void {
  const mw = 136;
  const mh = 80;
  const mx = BATTLE_WORLD_W - mw - 12;
  const my = BATTLE_WORLD_H - mh - 12;
  ctx.save();
  ctx.fillStyle = 'rgba(16, 12, 9, 0.8)';
  ctx.strokeStyle = 'rgba(198, 151, 73, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeRect(mx, my, mw, mh);
  for (const w of state.walls) {
    if (w.breached) continue;
    ctx.fillStyle = '#a89f91';
    ctx.fillRect(mx + (w.x / BATTLE_WORLD_W) * mw, my + (w.y / BATTLE_WORLD_H) * mh, 2.5, (w.h / BATTLE_WORLD_H) * mh);
  }
  for (const sq of state.squads) {
    if (sq.troops <= 0) continue;
    ctx.fillStyle = sq.side === 'player' ? '#63b3ed' : '#e06d66';
    ctx.beginPath();
    ctx.arc(mx + (sq.x / BATTLE_WORLD_W) * mw, my + (sq.y / BATTLE_WORLD_H) * mh, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
