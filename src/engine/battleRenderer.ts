import { UNIT_STATS } from '../data/units';
import { BATTLE_WORLD_H, BATTLE_WORLD_W, computeEffectiveRange } from './battleEngine';
import type { BattleSquad, BattleState } from '../types/game';

export interface BattleCamera {
  x: number;
  y: number;
  zoom: number;
}

export function defaultBattleCamera(): BattleCamera {
  return { x: BATTLE_WORLD_W / 2, y: BATTLE_WORLD_H / 2, zoom: 1 };
}

export function screenToBattleWorld(
  sx: number,
  sy: number,
  canvasW: number,
  canvasH: number,
  cam: BattleCamera,
): { wx: number; wy: number } {
  const baseScale = Math.min(canvasW / BATTLE_WORLD_W, canvasH / BATTLE_WORLD_H);
  const scale = baseScale * cam.zoom;
  return {
    wx: (sx - canvasW / 2) / scale + cam.x,
    wy: (sy - canvasH / 2) / scale + cam.y,
  };
}

export function getMinimapRect(width: number, height: number): { x: number; y: number; w: number; h: number } {
  const maxByHeight = Math.max(76, (height * 0.28) / (BATTLE_WORLD_H / BATTLE_WORLD_W));
  const mw = Math.min(148, maxByHeight, Math.max(82, width * 0.16));
  const mh = mw * (BATTLE_WORLD_H / BATTLE_WORLD_W);
  return {
    x: width - mw - 10,
    y: height - mh - 10,
    w: mw,
    h: mh,
  };
}

export function hitTestBattleSquad(state: BattleState, wx: number, wy: number, maxDist = 56): BattleSquad | null {
  let best: BattleSquad | null = null;
  let bestD = maxDist;
  for (let i = state.squads.length - 1; i >= 0; i--) {
    const sq = state.squads[i];
    if (sq.troops <= 0 || !sq.isSpotted) continue;
    const d = Math.hypot(wx - sq.x, wy - sq.y);
    if (d < bestD) {
      bestD = d;
      best = sq;
    }
  }
  return best;
}

export function hitTestWall(state: BattleState, wx: number, wy: number): string | null {
  for (const w of state.walls) {
    if (w.breached) continue;
    if (wx >= w.x - 18 && wx <= w.x + w.w + 18 && wy >= w.y - 18 && wy <= w.y + w.h + 18) return w.id;
  }
  return null;
}

export function renderBattleScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: BattleState,
  cam: BattleCamera,
): void {
  const baseScale = Math.min(width / BATTLE_WORLD_W, height / BATTLE_WORLD_H);
  const scale = baseScale * cam.zoom;

  ctx.save();
  ctx.fillStyle = '#14110c';
  ctx.fillRect(0, 0, width, height);

  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-cam.x, -cam.y);

  // 1. Rich Textured Ground Wash
  const biomeBase =
    state.config.biome === 'desert_oasis'
      ? ['#9d7f54', '#745a36']
      : state.config.biome === 'walled_metropolis'
        ? ['#7a694f', '#594b36']
        : state.config.biome === 'mountain'
          ? ['#666c4e', '#474c35']
          : state.config.weather === 'snow'
            ? ['#b8c2c7', '#8f9ba0']
            : ['#6c7848', '#4d5832'];
  const bg = ctx.createLinearGradient(0, 0, BATTLE_WORLD_W, BATTLE_WORLD_H);
  bg.addColorStop(0, biomeBase[0]);
  bg.addColorStop(1, biomeBase[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, BATTLE_WORLD_W, BATTLE_WORLD_H);

  // Natural steppe grass blades / ground grain texture
  ctx.save();
  const isSnow = state.config.weather === 'snow';
  ctx.strokeStyle = isSnow ? 'rgba(255,255,255,0.12)' : state.config.biome === 'desert_oasis' ? 'rgba(120,82,36,0.18)' : 'rgba(34,46,20,0.22)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 240; i++) {
    const gx = ((i * 313) % (BATTLE_WORLD_W - 80)) + 40;
    const gy = ((i * 499) % (BATTLE_WORLD_H - 80)) + 40;
    const sway = Math.sin(state.time * 1.8 + gx * 0.01) * 3;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + sway + 2, gy - 11);
    ctx.moveTo(gx + 5, gy + 2);
    ctx.lineTo(gx + sway + 8, gy - 9);
    ctx.stroke();
  }
  ctx.restore();

  // Monumental Siege City Courtyard & Palace Blocks
  if (state.config.isSiege && state.walls.length > 0) {
    const wallX = state.walls[0].x;
    // Dry moat along outer rampart
    ctx.fillStyle = 'rgba(42, 34, 24, 0.55)';
    ctx.fillRect(wallX - 42, 0, 42, BATTLE_WORLD_H);
    // Stone bridge approaching gate
    const gate = state.walls.find((w) => w.kind === 'gate');
    if (gate) {
      ctx.fillStyle = '#9c8c72';
      ctx.fillRect(wallX - 54, gate.y + 12, 56, gate.h - 24);
      ctx.strokeStyle = '#382a1c';
      ctx.lineWidth = 2;
      ctx.strokeRect(wallX - 54, gate.y + 12, 56, gate.h - 24);
    }

    // Paved interior courtyard
    ctx.fillStyle = '#908069';
    ctx.fillRect(wallX + 40, 30, BATTLE_WORLD_W - wallX - 70, BATTLE_WORLD_H - 60);

    // Rich city architecture blocks (curved imperial roofs / Islamic turquoise domes)
    const isIslamic = state.config.enemyFaction === 'khwarazm';
    for (let cx = wallX + 160; cx < BATTLE_WORLD_W - 160; cx += 165) {
      for (let cy = 110; cy < BATTLE_WORLD_H - 120; cy += 185) {
        if (state.plazaPos && Math.hypot(cx - state.plazaPos.x, cy - state.plazaPos.y) < 200) continue;
        // Shadow
        ctx.fillStyle = 'rgba(20, 14, 8, 0.32)';
        ctx.fillRect(cx + 10, cy + 12, 92, 108);
        // Building wall
        ctx.fillStyle = '#cbb899';
        ctx.strokeStyle = '#2d2116';
        ctx.lineWidth = 2;
        ctx.fillRect(cx, cy, 92, 108);
        ctx.strokeRect(cx, cy, 92, 108);
        // Roof
        if (isIslamic) {
          ctx.fillStyle = '#2d8272';
          ctx.beginPath();
          ctx.arc(cx + 46, cy + 54, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = '#6d3028';
          ctx.fillRect(cx + 8, cy + 10, 76, 88);
          ctx.strokeStyle = '#dfc287';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(cx + 14, cy + 16, 64, 76);
        }
      }
    }

    // Capturable Imperial Plaza banner inside city
    if (state.plazaPos) {
      const pp = state.plazaPos;
      ctx.save();
      ctx.fillStyle = 'rgba(218, 184, 114, 0.22)';
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, pp.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e3bf76';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, pp.radius, 0, Math.PI * 2);
      ctx.stroke();
      // Capture progress arc
      if (state.plazaCapture > 0) {
        ctx.strokeStyle = '#4e8ec4';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, pp.radius - 6, -Math.PI / 2, -Math.PI / 2 + (state.plazaCapture / 100) * Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = '700 18px "Cinzel", serif';
      ctx.fillStyle = '#fff5dc';
      ctx.textAlign = 'center';
      ctx.fillText('PLAZA IMPERIAL', pp.x, pp.y + 6);
      if (state.plazaCapture > 0) {
        ctx.font = '700 14px "JetBrains Mono", monospace';
        ctx.fillStyle = '#9bc7ec';
        ctx.fillText(`${Math.round(state.plazaCapture)}%`, pp.x, pp.y + 28);
      }
      ctx.restore();
    }
  }

  // 2. Terrain Features (Hills, Rivers, Fords, Swaying Forests)
  for (const t of state.config.terrain) {
    if (t.type === 'hill') {
      const cx = t.x + t.w / 2;
      const cy = t.y + t.h / 2;
      const hg = ctx.createRadialGradient(cx - 18, cy - 18, 22, cx, cy, Math.max(t.w, t.h) * 0.6);
      hg.addColorStop(0, 'rgba(184, 158, 108, 0.56)');
      hg.addColorStop(0.65, 'rgba(116, 98, 62, 0.25)');
      hg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, t.w * 0.58, t.h * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const f of [0.46, 0.34, 0.2]) {
        ctx.strokeStyle = 'rgba(242, 222, 174, 0.26)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, t.w * f, t.h * f, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (t.type === 'river') {
      // Sandy bank
      ctx.fillStyle = 'rgba(176, 154, 114, 0.65)';
      ctx.fillRect(t.x - 14, t.y, t.w + 28, t.h);
      ctx.fillStyle = isSnow ? '#7ba2ba' : '#2a5874';
      ctx.fillRect(t.x, t.y, t.w, t.h);
      // Animated water foam currents
      ctx.strokeStyle = 'rgba(205, 232, 248, 0.35)';
      ctx.lineWidth = 2.6;
      for (let ry = 0; ry < t.h; ry += 56) {
        const shift = (state.time * 24 + ry) % 44;
        ctx.beginPath();
        ctx.moveTo(t.x + t.w * 0.25, ry + shift);
        ctx.lineTo(t.x + t.w * 0.25, ry + shift + 22);
        ctx.moveTo(t.x + t.w * 0.72, ry + shift * 0.8 + 14);
        ctx.lineTo(t.x + t.w * 0.72, ry + shift * 0.8 + 34);
        ctx.stroke();
      }
    } else if (t.type === 'ford') {
      ctx.fillStyle = '#9c865d';
      ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.strokeStyle = '#5c472c';
      ctx.lineWidth = 3;
      for (let fy = t.y + 12; fy < t.y + t.h; fy += 18) {
        ctx.beginPath();
        ctx.moveTo(t.x + 6, fy);
        ctx.lineTo(t.x + t.w - 6, fy);
        ctx.stroke();
      }
    } else if (t.type === 'forest') {
      ctx.fillStyle = 'rgba(32, 48, 22, 0.52)';
      ctx.beginPath();
      ctx.roundRect(t.x, t.y, t.w, t.h, 36);
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 174, 96, 0.35)';
      ctx.setLineDash([7, 6]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
      // 2.5D swaying pine & birch canopies with cast shadows
      for (let cx = t.x + 36; cx < t.x + t.w - 22; cx += 52) {
        for (let cy = t.y + 36; cy < t.y + t.h - 22; cy += 48) {
          const sway = Math.sin(state.time * 1.4 + cx * 0.03) * 3;
          ctx.fillStyle = 'rgba(14, 22, 10, 0.35)';
          ctx.beginPath();
          ctx.ellipse(cx + 8, cy + 10, 20, 15, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = isSnow ? '#5d7569' : '#2d5228';
          ctx.beginPath();
          ctx.arc(cx + sway, cy, 21, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = isSnow ? '#cbd6d9' : '#4a7a3a';
          ctx.beginPath();
          ctx.arc(cx + sway - 4, cy - 5, 13, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    if (t.label) {
      ctx.font = 'italic 700 18px "Crimson Pro", serif';
      ctx.fillStyle = 'rgba(255, 244, 216, 0.78)';
      ctx.textAlign = 'center';
      ctx.fillText(t.label, t.x + t.w / 2, t.y + t.h - 14);
    }
  }

  // 3. Campamento de Remudas (Supply Ger Tent + Tethered Reserve Horses)
  const sc = state.supplyCamp;
  ctx.save();
  ctx.fillStyle = 'rgba(227, 191, 118, 0.16)';
  ctx.strokeStyle = 'rgba(242, 217, 157, 0.65)';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.arc(sc.x, sc.y, sc.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  // Big white ger tent
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.arc(sc.x + 6, sc.y + 8, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2e8d4';
  ctx.strokeStyle = '#3d2a16';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(sc.x, sc.y, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#9e2a2b';
  ctx.beginPath();
  ctx.arc(sc.x, sc.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#fff1c9';
  ctx.textAlign = 'center';
  ctx.fillText(`Remudas (${Math.round(sc.ammoPool)})`, sc.x, sc.y + 52);
  ctx.restore();

  // 4. Monumental Siege Walls, Octagonal Towers & Crumbling Breaches
  for (const w of state.walls) {
    if (w.breached) {
      ctx.fillStyle = 'rgba(92, 78, 60, 0.72)';
      ctx.fillRect(w.x - 12, w.y + 4, w.w + 24, w.h - 8);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#786854' : '#4f4335';
        ctx.beginPath();
        ctx.arc(w.x + ((i * 19) % w.w), w.y + ((i * 31) % Math.max(20, w.h)), 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = '700 16px "Cinzel", serif';
      ctx.fillStyle = '#ffc7a6';
      ctx.textAlign = 'center';
      ctx.fillText('BRECHA', w.x + w.w / 2, w.y + w.h / 2 + 6);
      continue;
    }

    // Cast shadow
    ctx.fillStyle = 'rgba(18, 12, 6, 0.45)';
    ctx.fillRect(w.x + 12, w.y + 12, w.w, w.h);

    if (w.kind === 'gate') {
      ctx.fillStyle = '#5c3b20';
      ctx.strokeStyle = '#24180c';
      ctx.lineWidth = 3;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeRect(w.x, w.y, w.w, w.h);
      // Gatehouse ornate timber roof
      ctx.fillStyle = '#7a2b25';
      ctx.fillRect(w.x - 8, w.y + 14, w.w + 16, w.h - 28);
      ctx.strokeStyle = '#e3bf76';
      ctx.strokeRect(w.x - 4, w.y + 20, w.w + 8, w.h - 40);
    } else if (w.kind === 'tower') {
      ctx.fillStyle = '#8b7e6b';
      ctx.strokeStyle = '#2a2016';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(w.x - 4, w.y - 4, w.w + 8, w.h + 8, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b8aa94';
      ctx.fillRect(w.x + 10, w.y + 10, w.w - 20, w.h - 20);
    } else {
      ctx.fillStyle = '#a4957e';
      ctx.strokeStyle = '#2e2217';
      ctx.lineWidth = 3;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeRect(w.x, w.y, w.w, w.h);
      // Crenellations
      ctx.fillStyle = '#c8baa2';
      for (let by = w.y + 6; by < w.y + w.h - 14; by += 26) {
        ctx.fillRect(w.x + 4, by, 10, 14);
      }
    }

    // Wall HP bar
    const hpRatio = Math.max(0, w.hp / w.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(w.x - 4, w.y - 16, w.w + 8, 8);
    ctx.fillStyle = hpRatio > 0.5 ? '#c69749' : '#e06d66';
    ctx.fillRect(w.x - 4, w.y - 16, (w.w + 8) * hpRatio, 8);
  }

  // 5. Wind-Shifted Ballistic Range Ellipses for selected/hovered ranged squads
  for (const sq of state.squads) {
    if (sq.troops <= 0 || sq.side !== 'player') continue;
    const stats = UNIT_STATS[sq.archetype];
    if (!stats.isRanged) continue;
    if (!state.selectedSquadIds.includes(sq.id) && state.hoveredSquadId !== sq.id) continue;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= 42; i++) {
      const ang = (i / 42) * Math.PI * 2;
      const effR = computeEffectiveRange(state, sq, ang);
      const px = sq.x + Math.cos(ang) * effR;
      const py = sq.y + Math.sin(ang) * effR;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = sq.holdFire ? 'rgba(227, 191, 118, 0.04)' : 'rgba(78, 142, 196, 0.06)';
    ctx.strokeStyle = sq.holdFire ? 'rgba(227, 191, 118, 0.45)' : 'rgba(135, 195, 240, 0.48)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 6. Order Vectors (Mangudai, Nerge, Charge)
  for (const sq of state.squads) {
    if (sq.troops <= 0 || sq.side !== 'player' || !state.selectedSquadIds.includes(sq.id) || sq.order === 'hold') continue;
    ctx.save();
    ctx.strokeStyle =
      sq.order === 'mangudai_retreat'
        ? '#f0c96e'
        : sq.order === 'nerge_encircle'
          ? '#63b3ed'
          : sq.order === 'charge'
            ? '#e06d66'
            : 'rgba(242, 224, 185, 0.55)';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.moveTo(sq.x, sq.y);
    if (sq.waypoints.length > 0) sq.waypoints.forEach((wp) => ctx.lineTo(wp.x, wp.y));
    else ctx.lineTo(sq.targetX, sq.targetY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 7. Articulated 2.5D Squads (Respecting Battlefield Fog of War `isSpotted`!)
  for (const sq of state.squads) {
    if (sq.troops <= 0 || !sq.isSpotted) continue;
    drawArticulatedSquad(ctx, sq, state.selectedSquadIds.includes(sq.id), state.time, state.windAngle);
  }

  // 8. Projectiles with Arched Feathered / Flaming Trails
  for (const p of state.projectiles) {
    const hOff = Math.sin(p.progress * Math.PI) * p.arcHeight;
    const prevP = Math.max(0, p.progress - 0.14);
    const px = p.startX + (p.targetX - p.startX) * prevP;
    const py = p.startY + (p.targetY - p.startY) * prevP;
    const prevH = Math.sin(prevP * Math.PI) * p.arcHeight;

    ctx.save();
    ctx.strokeStyle =
      p.kind === 'firebomb' ? 'rgba(255, 130, 50, 0.72)' : p.kind === 'boulder' ? 'rgba(180,170,150,0.5)' : 'rgba(245, 236, 212, 0.65)';
    ctx.lineWidth = p.kind === 'firebomb' ? 5 : p.kind === 'boulder' ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(px, py - prevH);
    ctx.lineTo(p.x, p.y - hOff);
    ctx.stroke();

    ctx.fillStyle = p.kind === 'firebomb' ? '#ffb35c' : p.kind === 'boulder' ? '#c9bfa8' : p.kind === 'whistling_arrow' ? '#ffe082' : '#fff5dc';
    const r = p.kind === 'boulder' ? 8 : p.kind === 'firebomb' ? 9.5 : 3.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y - hOff, r, 0, Math.PI * 2);
    ctx.fill();

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 9. Particles
  for (const pt of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 10. Wind / Weather Streaks
  drawWeatherParticles(ctx, state);

  // 11. Floating Tactical Callouts
  for (const c of state.callouts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life / c.maxLife));
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.86)';
    ctx.fillText(c.text, c.x + 2, c.y + 2);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }

  // Outer frame
  ctx.strokeStyle = 'rgba(198, 151, 73, 0.45)';
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, BATTLE_WORLD_W - 4, BATTLE_WORLD_H - 4);
  ctx.restore();

  // Screen-space Minimap (always anchored crisp in bottom-right corner!)
  drawMinimap(ctx, width, height, state, cam);
}

function getFormationOffsets(count: number, formation: BattleSquad['formation'], spacing: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  if (formation === 'wedge') {
    let placed = 0;
    let row = 0;
    while (placed < count) {
      const inRow = row + 1;
      for (let i = 0; i < inRow && placed < count; i++) {
        out.push([-row * spacing * 0.9, (i - (inRow - 1) / 2) * spacing * 0.95]);
        placed++;
      }
      row++;
    }
    return out;
  }
  const cols = formation === 'loose' ? Math.max(3, Math.ceil(Math.sqrt(count))) : formation === 'shieldwall' ? Math.max(5, Math.ceil(count * 0.6)) : Math.max(4, Math.ceil(count * 0.45));
  const spX = formation === 'loose' ? spacing * 1.45 : formation === 'shieldwall' ? spacing * 0.72 : spacing * 0.95;
  const spY = formation === 'loose' ? spacing * 1.45 : formation === 'shieldwall' ? spacing * 0.85 : spacing * 1.02;
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const rowsTotal = Math.ceil(count / cols);
    out.push([-(r - (rowsTotal - 1) / 2) * spX, (c - (cols - 1) / 2) * spY]);
  }
  return out;
}

function drawArticulatedSquad(
  ctx: CanvasRenderingContext2D,
  sq: BattleSquad,
  selected: boolean,
  time: number,
  windAngle: number,
): void {
  const stats = UNIT_STATS[sq.archetype];
  const isMoving = Math.hypot(sq.vx, sq.vy) > 10;
  const count = stats.isSiege
    ? Math.max(1, Math.min(3, Math.ceil(sq.troops / 2)))
    : stats.isElephant
      ? Math.max(1, Math.min(4, Math.ceil(sq.troops / 2)))
      : Math.max(3, Math.min(18, Math.ceil((sq.troops / sq.maxTroops) * 14)));

  const spacing = stats.isSiege ? 42 : stats.isElephant ? 36 : 20;
  const offsets = getFormationOffsets(count, sq.formation, spacing);

  ctx.save();
  ctx.translate(sq.x, sq.y);
  if (sq.isConcealed) ctx.globalAlpha = 0.56;

  // Selection / Nerge / Bait ground indicator ring
  if (selected) {
    ctx.strokeStyle = '#ffeab0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (sq.isEncircled) {
    ctx.strokeStyle = '#63b3ed';
    ctx.lineWidth = 3.2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (sq.isBaited) {
    ctx.strokeStyle = '#f0c96e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Draw individual articulated units rotated to squad facing angle
  ctx.save();
  ctx.rotate(sq.angle);
  for (let i = 0; i < offsets.length; i++) {
    const [ox, oy] = offsets[i];
    const stride = isMoving ? Math.sin(time * 10 + i * 1.3 + sq.seed) * 2.5 : 0;

    if (stats.isSiege) {
      drawTrebuchetUnit(ctx, ox, oy, sq.color, time, sq.reloadTimer);
    } else if (stats.isElephant) {
      drawElephantUnit(ctx, ox + stride, oy, sq.color, sq.accentColor);
    } else if (stats.isMounted) {
      drawHorseRiderUnit(ctx, ox + stride, oy, sq.color, sq.accentColor, stats.canParthianShot, sq.order === 'mangudai_retreat', sq.order === 'charge', time + i);
    } else {
      drawInfantryUnit(ctx, ox + stride * 0.4, oy, sq.color, sq.accentColor, stats.isRanged);
    }
  }
  ctx.restore();

  // Central waving Tug / Battle Standard synced to windAngle!
  const wave = Math.sin(time * 5.2 + sq.seed) * 4;
  ctx.save();
  ctx.translate(0, -14);
  ctx.strokeStyle = '#2a1d11';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(0, -34);
  ctx.stroke();
  const wx = Math.cos(windAngle) * 22;
  const wy = Math.sin(windAngle) * 8 + wave;
  ctx.fillStyle = sq.color;
  ctx.strokeStyle = sq.accentColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -33);
  ctx.lineTo(wx, -29 + wy * 0.4);
  ctx.lineTo(wx * 0.85, -18 + wy * 0.6);
  ctx.lineTo(0, -19);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Crisp troop badge + micro status bars
  ctx.fillStyle = '#18120c';
  ctx.strokeStyle = sq.side === 'player' ? '#e3bf76' : sq.accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-24, -62, 48, 22, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff5dc';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(sq.troops), 0, -46);

  const bw = 62;
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(-bw / 2, 34, bw, 5.5);
  ctx.fillStyle = sq.side === 'player' ? '#7ca362' : '#d6524c';
  ctx.fillRect(-bw / 2, 34, bw * (sq.hp / sq.maxHp), 5.5);
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(-bw / 2, 41, bw, 4.2);
  ctx.fillStyle = sq.isRouting ? '#e06d66' : '#4e8ec4';
  ctx.fillRect(-bw / 2, 41, bw * (sq.morale / 100), 4.2);
  if (sq.fatigue >= 25) {
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.fillRect(-bw / 2, 46.5, bw, 3.5);
    ctx.fillStyle = sq.fatigue >= 75 ? '#e06d66' : '#e29659';
    ctx.fillRect(-bw / 2, 46.5, bw * (sq.fatigue / 100), 3.5);
  }
  if (sq.holdFire && stats.isRanged) {
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#f0c96e';
    ctx.fillText('ALTO FUEGO', 0, -68);
  }
  ctx.restore();
}

function drawHorseRiderUnit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  accent: string,
  isArcher: boolean,
  isRetreatingParthian: boolean,
  isCharging: boolean,
  phase: number,
): void {
  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 4, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Horse body & neck
  ctx.fillStyle = '#6f4e32';
  ctx.beginPath();
  ctx.ellipse(x, y, 10, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#523821';
  ctx.beginPath();
  ctx.arc(x + 9, y, 3.3, 0, Math.PI * 2);
  ctx.fill();
  // Rider armored torso & conical helm
  ctx.fillStyle = color;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x - 1, y, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (isArcher) {
    // Draw composite recurve bow aiming forward OR backward for Parthian shot!
    const dir = isRetreatingParthian ? -1 : 1;
    ctx.strokeStyle = '#e3bf76';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x + dir * 3, y, 6.5, dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  } else {
    // Long lance with fluttering pennant!
    const len = isCharging ? 20 : 15;
    ctx.strokeStyle = '#d8ccb2';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 3.5);
    ctx.lineTo(x + len, y + 3.5);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(x + len - 4, y + 3.5);
    ctx.lineTo(x + len - 10, y + 7 + Math.sin(phase * 5) * 1.4);
    ctx.lineTo(x + len - 9, y + 3.5);
    ctx.closePath();
    ctx.fill();
  }
}

function drawInfantryUnit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  accent: string,
  isRanged: boolean,
): void {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.arc(x + 2, y + 3, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#22170d';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, 5.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!isRanged) {
    // Shield rim + spear
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + 4, y, 4.5, -1.1, 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#d5ccb8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y - 3);
    ctx.lineTo(x + 13, y - 3);
    ctx.stroke();
  } else {
    // Crossbow T-shape
    ctx.strokeStyle = '#e3bf76';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 9, y);
    ctx.moveTo(x + 7, y - 4);
    ctx.lineTo(x + 7, y + 4);
    ctx.stroke();
  }
}

function drawTrebuchetUnit(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, time: number, reloadTimer: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(x - 16, y - 8, 34, 22);
  // Timber base frame
  ctx.fillStyle = '#5a3a1e';
  ctx.strokeStyle = '#24160a';
  ctx.lineWidth = 2;
  ctx.fillRect(x - 16, y - 10, 32, 20);
  ctx.strokeRect(x - 16, y - 10, 32, 20);
  // Swinging throwing arm
  const swing = reloadTimer < 0.8 ? Math.sin(time * 8) * 6 : -6;
  ctx.strokeStyle = '#d6b272';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 18, y);
  ctx.lineTo(x + 20 + swing, y);
  ctx.stroke();
  // Crew dot
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x - 20, y + 8, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawElephantUnit(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, accent: string): void {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 5, 19, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Elephant body
  ctx.fillStyle = '#736c64';
  ctx.strokeStyle = '#2a2420';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, 17, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Ivory tusks
  ctx.strokeStyle = '#f5ecd7';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x + 14, y - 4);
  ctx.lineTo(x + 24, y - 7);
  ctx.moveTo(x + 14, y + 4);
  ctx.lineTo(x + 24, y + 7);
  ctx.stroke();
  // Dorsal howdah tower
  ctx.fillStyle = color;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.fillRect(x - 6, y - 6, 12, 12);
  ctx.strokeRect(x - 6, y - 6, 12, 12);
}

function drawWeatherParticles(ctx: CanvasRenderingContext2D, state: BattleState): void {
  const vx = Math.cos(state.windAngle) * (48 + state.windStrength * 84);
  const vy = Math.sin(state.windAngle) * (48 + state.windStrength * 84);
  const count = state.config.weather === 'clear' ? 24 : 58;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const px = ((i * 293 + state.time * vx) % BATTLE_WORLD_W + BATTLE_WORLD_W) % BATTLE_WORLD_W;
    const py = ((i * 227 + state.time * vy) % BATTLE_WORLD_H + BATTLE_WORLD_H) % BATTLE_WORLD_H;
    if (state.config.weather === 'snow') {
      ctx.fillStyle = 'rgba(246, 250, 255, 0.52)';
      ctx.beginPath();
      ctx.arc(px, py, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.config.weather === 'rain') {
      ctx.strokeStyle = 'rgba(185, 218, 240, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + vx * 0.16, py + vy * 0.16);
      ctx.stroke();
    } else {
      ctx.strokeStyle = state.config.weather === 'dust' ? 'rgba(232, 196, 134, 0.3)' : 'rgba(244, 238, 224, 0.2)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(state.windAngle) * 28, py + Math.sin(state.windAngle) * 28);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawMinimap(ctx: CanvasRenderingContext2D, width: number, height: number, state: BattleState, cam: BattleCamera): void {
  const { x: mx, y: my, w: mw, h: mh } = getMinimapRect(width, height);
  ctx.save();
  ctx.fillStyle = 'rgba(16, 12, 9, 0.82)';
  ctx.strokeStyle = 'rgba(198, 151, 73, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeRect(mx, my, mw, mh);

  for (const w of state.walls) {
    if (w.breached) continue;
    ctx.fillStyle = '#c4b69e';
    ctx.fillRect(mx + (w.x / BATTLE_WORLD_W) * mw, my + (w.y / BATTLE_WORLD_H) * mh, 2.5, (w.h / BATTLE_WORLD_H) * mh);
  }
  for (const sq of state.squads) {
    if (sq.troops <= 0 || !sq.isSpotted) continue;
    ctx.fillStyle = sq.side === 'player' ? '#63b3ed' : '#e06d66';
    ctx.beginPath();
    ctx.arc(mx + (sq.x / BATTLE_WORLD_W) * mw, my + (sq.y / BATTLE_WORLD_H) * mh, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Camera viewport indicator box
  const vw = Math.min(1, 1 / cam.zoom) * mw;
  const vh = Math.min(1, 1 / cam.zoom) * mh;
  const vx = mx + (cam.x / BATTLE_WORLD_W) * mw - vw / 2;
  const vy = my + (cam.y / BATTLE_WORLD_H) * mh - vh / 2;
  ctx.strokeStyle = 'rgba(255, 240, 198, 0.65)';
  ctx.lineWidth = 1;
  ctx.strokeRect(vx, vy, vw, vh);
  ctx.restore();
}
