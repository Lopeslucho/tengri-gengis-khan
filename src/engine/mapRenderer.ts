import { FACTIONS } from '../data/factions';
import { REGION_MAP, REGIONS } from '../data/regions';
import { computeVisibility, computeYamNetwork, getReachableRegionIds } from './campaignEngine';
import type { CampaignState, VisibilityLevel } from '../types/game';

export const MAP_W = 1000;
export const MAP_H = 600;

export interface MapCamera {
  x: number;
  y: number;
  zoom: number;
}

export function screenToWorld(
  sx: number,
  sy: number,
  canvasW: number,
  canvasH: number,
  cam: MapCamera,
): { wx: number; wy: number } {
  const baseScale = Math.min(canvasW / MAP_W, canvasH / MAP_H);
  const scale = baseScale * cam.zoom;
  const wx = (sx - canvasW / 2) / scale + cam.x;
  const wy = (sy - canvasH / 2) / scale + cam.y;
  return { wx, wy };
}

export function hitTestRegion(wx: number, wy: number): string | null {
  let bestId: string | null = null;
  let bestD = 30;
  for (const r of REGIONS) {
    const d = Math.hypot(wx - r.x, wy - r.y);
    if (d < bestD) {
      bestD = d;
      bestId = r.id;
    }
  }
  return bestId;
}

const SILK_ROAD_PATH: Array<[number, number]> = [
  [842, 332], [760, 352], [698, 342], [632, 332], [562, 350], [496, 322],
  [435, 372], [332, 392], [274, 416], [256, 472], [196, 468], [118, 422],
];

const GREAT_WALL: Array<[number, number]> = [
  [580, 305], [640, 298], [712, 302], [770, 294], [826, 298], [890, 286],
];

const RIVERS: Array<{ name: string; pts: Array<[number, number]> }> = [
  { name: 'Onon-Kerulen', pts: [[715, 165], [765, 152], [825, 160], [885, 145]] },
  { name: 'Amarillo', pts: [[640, 355], [698, 345], [748, 378], [816, 424], [885, 418]] },
  { name: 'Amu Daria', pts: [[375, 480], [320, 445], [270, 405], [236, 344], [218, 290]] },
  { name: 'Indo', pts: [[415, 465], [385, 510], [372, 575]] },
  { name: 'Volga-Kalka', pts: [[180, 125], [162, 185], [138, 250], [115, 290]] },
];

const MOUNTAINS: Array<[number, number, number]> = [
  [530, 168, 26], [565, 185, 22], [595, 222, 18], [462, 340, 24],
  [405, 405, 28], [428, 448, 26], [360, 465, 20], [118, 326, 24],
  [725, 146, 18], [678, 86, 18], [520, 435, 30], [568, 460, 26],
];

export function renderCampaignMap(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: CampaignState,
  cam: MapCamera,
  hoveredRegionId: string | null,
  moveMode: boolean,
  timeSec: number,
): void {
  const baseScale = Math.min(width / MAP_W, height / MAP_H);
  const scale = baseScale * cam.zoom;
  const visibility = computeVisibility(state);
  const { yamActiveIds } = computeYamNetwork(state.regions);

  const selectedArmy = state.armies.find((a) => a.id === state.selectedArmyId);
  const reachable = moveMode && selectedArmy ? new Set(getReachableRegionIds(state, selectedArmy)) : new Set<string>();

  // Seasonal cartographic tint
  const bgTint =
    state.season === 'winter' ? '#20262b' : state.season === 'spring' ? '#232018' : state.season === 'autumn' ? '#251c14' : '#211c14';

  ctx.save();
  ctx.fillStyle = '#15120d';
  ctx.fillRect(0, 0, width, height);

  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-cam.x, -cam.y);

  // Base aged Eurasian vellum landmass
  const landGrad = ctx.createRadialGradient(540, 260, 60, 520, 300, 620);
  landGrad.addColorStop(0, state.season === 'winter' ? '#3a3f41' : '#403424');
  landGrad.addColorStop(0.55, bgTint);
  landGrad.addColorStop(1, '#18130d');
  ctx.fillStyle = landGrad;
  ctx.fillRect(0, 0, MAP_W, MAP_H);

  // Subtle decorative cartographic rhumb / lat-lon grid
  ctx.strokeStyle = 'rgba(198, 151, 73, 0.08)';
  ctx.lineWidth = 0.8;
  for (let gx = 100; gx < MAP_W; gx += 100) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, MAP_H);
    ctx.stroke();
  }
  for (let gy = 100; gy < MAP_H; gy += 100) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(MAP_W, gy);
    ctx.stroke();
  }

  // Stylized inland seas (Caspian, Aral, Baikal, Yellow Sea)
  drawWaterBody(ctx, 175, 315, 36, 78, -0.15, '#1d3242', 'Mar Caspio');
  drawWaterBody(ctx, 255, 290, 20, 24, 0.1, '#1f3748', '');
  drawWaterBody(ctx, 686, 82, 34, 10, -0.35, '#223d50', 'Baikal');
  drawWaterBody(ctx, 945, 430, 88, 140, 0.1, '#1a2c38', 'Mar Amarillo');
  drawWaterBody(ctx, 62, 165, 65, 48, 0.2, '#1b2f3d', 'Mar Negro');

  // Biome washes (Gobi, Taklamakan, Steppe Belt, Tibet plateau)
  drawSoftPatch(ctx, 610, 275, 165, 62, state.season === 'winter' ? 'rgba(200,210,215,0.12)' : 'rgba(176,138,76,0.16)'); // Gobi
  drawSoftPatch(ctx, 495, 362, 105, 50, 'rgba(184,132,68,0.18)'); // Taklamakan
  drawSoftPatch(ctx, 515, 455, 150, 75, 'rgba(105,86,62,0.22)');  // Tibet/Himalaya
  drawSoftPatch(ctx, 690, 175, 210, 75, state.season === 'winter' ? 'rgba(195,210,220,0.13)' : 'rgba(92,122,75,0.18)'); // Mongol Steppe
  drawSoftPatch(ctx, 190, 200, 140, 68, state.season === 'winter' ? 'rgba(195,210,220,0.12)' : 'rgba(92,122,75,0.15)'); // Kipchak Steppe

  // Rivers
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const rv of RIVERS) {
    ctx.strokeStyle = state.season === 'winter' ? 'rgba(165, 205, 232, 0.45)' : 'rgba(56, 114, 152, 0.58)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    rv.pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
  }

  // Mountain relief chevrons
  for (const [mx, my, sz] of MOUNTAINS) {
    drawMountainPeak(ctx, mx, my, sz, state.season === 'winter');
  }

  // Great Wall crenellated spline
  ctx.strokeStyle = 'rgba(218, 189, 134, 0.42)';
  ctx.lineWidth = 3.2;
  ctx.setLineDash([7, 4]);
  ctx.beginPath();
  GREAT_WALL.forEach(([gx, gy], i) => (i === 0 ? ctx.moveTo(gx, gy) : ctx.lineTo(gx, gy)));
  ctx.stroke();
  ctx.setLineDash([]);

  // Silk Road animated dots
  ctx.strokeStyle = 'rgba(227, 191, 118, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  SILK_ROAD_PATH.forEach(([sx, sy], i) => (i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy)));
  ctx.stroke();
  for (let i = 0; i < SILK_ROAD_PATH.length - 1; i++) {
    const t = ((timeSec * 0.22 + i * 0.37) % 1);
    const [x1, y1] = SILK_ROAD_PATH[i];
    const [x2, y2] = SILK_ROAD_PATH[i + 1];
    ctx.fillStyle = 'rgba(242, 217, 157, 0.58)';
    ctx.beginPath();
    ctx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Territory influence halos (faction color softly behind owned nodes)
  for (const r of REGIONS) {
    const vis = visibility[r.id];
    if (vis === 'unexplored') continue;
    const rs = state.regions[r.id];
    const f = FACTIONS[rs.owner];
    const g = ctx.createRadialGradient(r.x, r.y, 6, r.x, r.y, 68);
    g.addColorStop(0, `${f.primaryColor}${vis === 'visible' ? '44' : '22'}`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 68, 0, Math.PI * 2);
    ctx.fill();
  }

  // Edges (road connections + glowing Yam postal network)
  const drawnEdges = new Set<string>();
  for (const r of REGIONS) {
    for (const nid of r.neighbors) {
      const key = r.id < nid ? `${r.id}:${nid}` : `${nid}:${r.id}`;
      if (drawnEdges.has(key)) continue;
      drawnEdges.add(key);
      const n = REGION_MAP[nid];
      if (!n) continue;
      const isYamEdge = yamActiveIds.has(r.id) && yamActiveIds.has(nid);
      const bothUnexplored = visibility[r.id] === 'unexplored' && visibility[nid] === 'unexplored';
      if (bothUnexplored) continue;

      ctx.strokeStyle = isYamEdge ? '#e3bf76' : 'rgba(202, 179, 134, 0.25)';
      ctx.lineWidth = isYamEdge ? 3.2 : 1.25;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(n.x, n.y);
      ctx.stroke();

      if (isYamEdge) {
        const pulse = (timeSec * 0.55) % 1;
        ctx.fillStyle = '#fff3d4';
        ctx.beginPath();
        ctx.arc(r.x + (n.x - r.x) * pulse, r.y + (n.y - r.y) * pulse, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Geographic labels (subtle parchment serif watermarks)
  ctx.font = 'italic 600 13px "Crimson Pro", Georgia, serif';
  ctx.fillStyle = 'rgba(227, 191, 118, 0.26)';
  ctx.textAlign = 'center';
  ctx.fillText('DESIERTO DEL GOBI', 630, 278);
  ctx.fillText('RUTA DE LA SEDA', 450, 355);
  ctx.fillText('ESTEPA DE MONGOLIA', 725, 130);
  ctx.fillText('ESTEPA KIPCHAK', 195, 165);
  ctx.fillText('MESETA DEL TÍBET', 540, 465);

  // Draw Region Nodes
  for (const r of REGIONS) {
    const rs = state.regions[r.id];
    const vis: VisibilityLevel = visibility[r.id];
    const f = FACTIONS[rs.owner];
    const isSelected = state.selectedRegionId === r.id;
    const isHover = hoveredRegionId === r.id;
    const isReachable = reachable.has(r.id);

    if (vis === 'unexplored') {
      // Cartographic parchment mist node
      ctx.fillStyle = 'rgba(54, 43, 30, 0.72)';
      ctx.strokeStyle = 'rgba(180, 152, 102, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(198, 175, 135, 0.45)';
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', r.x, r.y + 3.5);
      continue;
    }

    // Reachable target glow ring
    if (isReachable) {
      const pulse = 18 + Math.sin(timeSec * 4.5) * 3;
      ctx.strokeStyle = rs.owner === 'borjigin' ? 'rgba(99, 179, 237, 0.85)' : 'rgba(229, 86, 74, 0.92)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Fortification outer ring
    if (r.fortification >= 2) {
      ctx.strokeStyle = rs.sabotaged ? '#e06d66' : 'rgba(227, 191, 118, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash(rs.sabotaged ? [3, 3] : []);
      ctx.beginPath();
      ctx.arc(r.x, r.y, 14.5 + r.fortification, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Main settlement disc
    ctx.fillStyle = f.primaryColor;
    ctx.strokeStyle = isSelected ? '#fff2cf' : isHover ? '#e3bf76' : f.secondaryColor;
    ctx.lineWidth = isSelected ? 3.2 : isHover ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.biome === 'walled_metropolis' ? 12.5 : 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner dot / Yam star
    ctx.fillStyle = rs.buildings.includes('yam') ? '#fff3d4' : f.secondaryColor;
    ctx.beginPath();
    ctx.arc(r.x, r.y, rs.buildings.includes('yam') ? 3.6 : 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Spy active badge (small eye amber dot)
    if ((rs.spyTurns ?? 0) > 0) {
      ctx.fillStyle = '#4e8ec4';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(r.x - 11, r.y - 10, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Army Banner Token if army present AND visible (or player-owned)
    const armiesHere = state.armies.filter((a) => a.regionId === r.id);
    const showArmies = armiesHere.filter((a) => a.owner === 'borjigin' || vis === 'visible');
    if (showArmies.length > 0) {
      const a = showArmies[0];
      const af = FACTIONS[a.owner];
      const bx = r.x + 14;
      const by = r.y - 17;
      ctx.fillStyle = af.primaryColor;
      ctx.strokeStyle = a.id === state.selectedArmyId ? '#fff8e1' : '#e3bf76';
      ctx.lineWidth = a.id === state.selectedArmyId ? 2 : 1.2;
      ctx.beginPath();
      ctx.roundRect(bx - 7, by - 7, 14, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff8e1';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      const total = Object.values(a.units).reduce((s, n) => s + n, 0);
      ctx.fillText(String(total), bx, by + 3);
    } else if (vis === 'scouted' && rs.owner !== 'borjigin') {
      // Hidden garrison question marker
      ctx.fillStyle = 'rgba(20, 15, 11, 0.72)';
      ctx.beginPath();
      ctx.arc(r.x + 13, r.y - 13, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d5c7ad';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('?', r.x + 13, r.y - 10);
    }

    // Region name label
    ctx.font = `${isSelected || isHover ? '700' : '600'} 10.5px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    const labelY = r.y + (r.biome === 'walled_metropolis' ? 24 : 21);
    ctx.fillStyle = 'rgba(14, 11, 8, 0.78)';
    ctx.fillText(r.name, r.x + 1, labelY + 1);
    ctx.fillStyle = isSelected ? '#fff2cf' : vis === 'visible' ? '#f0e5ce' : '#a89a82';
    ctx.fillText(r.name, r.x, labelY);
  }

  // Ornate border frame
  ctx.strokeStyle = 'rgba(198, 151, 73, 0.38)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, MAP_W - 8, MAP_H - 8);
  ctx.restore();
}

function drawWaterBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
  color: string,
  label: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(120, 165, 195, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (label) {
    ctx.font = 'italic 10px "Crimson Pro", serif';
    ctx.fillStyle = 'rgba(165, 200, 224, 0.35)';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y + 3);
  }
}

function drawSoftPatch(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMountainPeak(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, snowy: boolean): void {
  ctx.save();
  ctx.fillStyle = 'rgba(38, 30, 23, 0.65)';
  ctx.beginPath();
  ctx.moveTo(x - size, y + size * 0.5);
  ctx.lineTo(x, y - size * 0.65);
  ctx.lineTo(x + size, y + size * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = snowy ? 'rgba(220, 228, 235, 0.35)' : 'rgba(198, 178, 146, 0.16)';
  ctx.beginPath();
  ctx.moveTo(x - size * 0.34, y - size * 0.2);
  ctx.lineTo(x, y - size * 0.65);
  ctx.lineTo(x + size * 0.34, y - size * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
