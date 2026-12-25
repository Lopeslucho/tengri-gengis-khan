import { Delaunay } from 'd3-delaunay';
import { geoPath } from 'd3-geo';
import eurasiaGeoRaw from '../data/eurasiaGeo.json';
import { FACTIONS } from '../data/factions';
import { REGION_MAP, REGIONS } from '../data/regions';
import { computeVisibility, computeYamNetwork, getReachableRegionIds } from './campaignEngine';
import { eurasiaProjection, MAP_H, MAP_W } from './eurasiaProjection';
import type { CampaignState, Region, Season, VisibilityLevel } from '../types/game';

export { MAP_W, MAP_H };

export interface MapCamera {
  x: number;
  y: number;
  zoom: number;
}

interface EurasiaGeoData {
  land: Array<Array<Array<[number, number]>>>;
  lakes: Array<{ name: string; coords: Array<Array<[number, number]>> }>;
  rivers: Array<{ name: string; major: boolean; coords: Array<[number, number]> }>;
  physical: Array<{ name: string; kind: string; coords: Array<Array<[number, number]>> }>;
}

const GEO = eurasiaGeoRaw as unknown as EurasiaGeoData;
const LAND_FC = {
  type: 'MultiPolygon' as const,
  coordinates: GEO.land,
};

// Cache base cartographic layers offscreen per season for silky 60fps pan & zoom
let cachedBaseSeason: Season | null = null;
let cachedBaseCanvas: HTMLCanvasElement | null = null;
let cachedVoronoi: Array<{ id: string; poly: Array<[number, number]> }> | null = null;

function getLandPath2D(): Path2D {
  const path = new Path2D();
  const generator = geoPath(eurasiaProjection);
  const svg = generator(LAND_FC as never);
  if (svg) return new Path2D(svg);
  return path;
}

let landPathCache: Path2D | null = null;
function landPath(): Path2D {
  if (!landPathCache) landPathCache = getLandPath2D();
  return landPathCache;
}

function ensureVoronoi(): Array<{ id: string; poly: Array<[number, number]> }> {
  if (cachedVoronoi) return cachedVoronoi;
  const pts: Array<[number, number]> = REGIONS.map((r) => [r.x, r.y]);
  const delaunay = Delaunay.from(pts);
  const voronoi = delaunay.voronoi([0, 0, MAP_W, MAP_H]);
  cachedVoronoi = REGIONS.map((r, i) => {
    const raw = voronoi.cellPolygon(i);
    const poly: Array<[number, number]> = raw ? Array.from(raw).map((p) => [p[0], p[1]]) : [];
    return { id: r.id, poly };
  });
  return cachedVoronoi;
}

const SILK_ROAD_LONLAT: Array<[number, number]> = [
  [117.6, 39.6], [112.4, 39.4], [106.2, 38.4], [100.0, 39.0], [94.0, 40.2],
  [89.2, 43.4], [80.6, 44.2], [75.8, 39.2], [67.4, 39.4], [63.4, 39.9],
  [62.2, 37.3], [57.8, 36.1], [46.2, 38.0],
];

const GREAT_WALL_LONLAT: Array<[number, number]> = [
  [98.4, 39.8], [103.5, 39.6], [108.5, 40.6], [112.8, 40.9], [116.5, 40.4], [119.8, 40.0], [122.4, 40.7],
];

const REGION_LABELS: Array<{ text: string; lon: number; lat: number; size: number }> = [
  { text: 'ESTEPA DE MONGOLIA', lon: 108.5, lat: 46.2, size: 15 },
  { text: 'DESIERTO DEL GOBI', lon: 103.5, lat: 42.6, size: 14 },
  { text: 'TAKLAMAKÁN', lon: 83.2, lat: 39.0, size: 12 },
  { text: 'MESETA DEL TÍBET', lon: 88.5, lat: 32.8, size: 15 },
  { text: 'ESTEPA KIPCHAK', lon: 48.0, lat: 48.5, size: 15 },
  { text: 'KHORASAN', lon: 58.2, lat: 33.4, size: 12 },
  { text: 'TRANSOXIANA', lon: 65.2, lat: 41.6, size: 11 },
  { text: 'DINASTÍA JIN', lon: 117.5, lat: 36.8, size: 13 },
  { text: 'MAR CASPIO', lon: 50.8, lat: 41.8, size: 11 },
  { text: 'MAR NEGRO', lon: 34.0, lat: 43.3, size: 11 },
  { text: 'MAR AMARILLO', lon: 123.5, lat: 36.0, size: 10 },
];

// Deterministic mountain ridge peaks for hand-drawn illuminated relief shading
const RELIEF_PEAKS: Array<[number, number, number]> = [
  [87, 49.0, 12], [90, 47.4, 11], [93, 46.2, 10], [82, 42.4, 14], [78, 41.6, 13], [73, 39.8, 12],
  [73, 37.5, 16], [76, 36.2, 17], [81, 35.6, 15], [87, 34.8, 15], [93, 33.2, 14], [70, 35.5, 13],
  [44.5, 42.6, 13], [46.5, 41.8, 11], [48.5, 41.0, 10], [50.5, 36.0, 10], [54.0, 36.5, 9],
  [107.8, 48.8, 9], [100.5, 47.5, 10], [99.0, 51.0, 10],
];

function buildBaseCanvas(season: Season): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = MAP_W;
  c.height = MAP_H;
  const ctx = c.getContext('2d')!;
  const pathGen = geoPath(eurasiaProjection, ctx);
  const lp = landPath();

  // 1. Deep Cartographic Sea (lapis/slate parchment ocean)
  const seaGrad = ctx.createRadialGradient(MAP_W * 0.5, MAP_H * 0.45, 180, MAP_W * 0.5, MAP_H * 0.5, 1050);
  seaGrad.addColorStop(0, '#1e3240');
  seaGrad.addColorStop(0.65, '#162430');
  seaGrad.addColorStop(1, '#0f1820');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, MAP_W, MAP_H);

  // Subtle nautical rhumb lines over sea
  ctx.save();
  ctx.strokeStyle = 'rgba(218, 190, 134, 0.055)';
  ctx.lineWidth = 0.8;
  for (let gx = 0; gx < MAP_W; gx += 120) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, MAP_H);
    ctx.stroke();
  }
  for (let gy = 0; gy < MAP_H; gy += 120) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(MAP_W, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Bathymetry shoreline glow rings
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [lw, col] of [[22, 'rgba(72, 118, 146, 0.12)'], [11, 'rgba(98, 148, 174, 0.16)'], [4, 'rgba(205, 184, 140, 0.35)']] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.stroke(lp);
  }
  ctx.restore();

  // 2. Warm Illuminated Parchment Landmass (seasonally graded!)
  const landGrad = ctx.createLinearGradient(0, 0, 0, MAP_H);
  if (season === 'winter') {
    landGrad.addColorStop(0, '#d8e0e3');
    landGrad.addColorStop(0.35, '#c8ccc8');
    landGrad.addColorStop(0.68, '#b5a892');
    landGrad.addColorStop(1, '#a9977b');
  } else if (season === 'spring') {
    landGrad.addColorStop(0, '#8d9b77');
    landGrad.addColorStop(0.38, '#a9ad7f');
    landGrad.addColorStop(0.66, '#ccb58a');
    landGrad.addColorStop(1, '#bda074');
  } else if (season === 'autumn') {
    landGrad.addColorStop(0, '#a49468');
    landGrad.addColorStop(0.4, '#bd9f6b');
    landGrad.addColorStop(0.7, '#c7a471');
    landGrad.addColorStop(1, '#b18f61');
  } else {
    // summer lush illuminated vellum
    landGrad.addColorStop(0, '#879867');
    landGrad.addColorStop(0.36, '#aab074');
    landGrad.addColorStop(0.66, '#d0b681');
    landGrad.addColorStop(1, '#ba9d6b');
  }
  ctx.save();
  ctx.fillStyle = landGrad;
  ctx.fill(lp);
  ctx.clip(lp);

  // Subtle parchment stipple / paper texture across landmass
  ctx.fillStyle = 'rgba(42, 28, 16, 0.04)';
  for (let i = 0; i < 650; i++) {
    const px = ((i * 397) % MAP_W);
    const py = ((i * 613) % MAP_H);
    ctx.fillRect(px, py, 2, 2);
  }

  // 3. Natural Earth Physical Regions (Deserts & Mountain Plateaus)
  for (const ph of GEO.physical) {
    ctx.beginPath();
    pathGen({ type: 'Polygon', coordinates: ph.coords } as never);
    if (ph.kind === 'desert') {
      ctx.fillStyle = season === 'winter' ? 'rgba(202, 178, 134, 0.34)' : 'rgba(218, 172, 98, 0.42)';
      ctx.fill();
    } else if (ph.kind === 'mountain') {
      ctx.fillStyle = season === 'winter' ? 'rgba(230, 236, 240, 0.45)' : 'rgba(116, 94, 68, 0.32)';
      ctx.fill();
    } else {
      ctx.fillStyle = season === 'winter' ? 'rgba(200, 212, 218, 0.16)' : 'rgba(84, 118, 62, 0.18)';
      ctx.fill();
    }
  }

  // Soft desert dune hashes over Gobi / Taklamakan / Kyzylkum
  const dunes: Array<[number, number]> = [
    [102, 43], [105, 42.5], [108, 43.2], [99, 41.8], [82, 39.2], [85, 38.8], [79, 39.5], [63, 42.2], [60, 39.5],
  ];
  ctx.strokeStyle = 'rgba(128, 86, 36, 0.32)';
  ctx.lineWidth = 1.2;
  for (const [lon, lat] of dunes) {
    const p = eurasiaProjection([lon, lat]);
    if (!p) continue;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.arc(p[0] + k * 14, p[1] + (k % 2) * 5, 8, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  }

  // Hand-drawn illuminated mountain chevron peaks
  for (const [lon, lat, sz] of RELIEF_PEAKS) {
    const p = eurasiaProjection([lon, lat]);
    if (!p) continue;
    drawReliefPeak(ctx, p[0], p[1], sz, season === 'winter' || lat < 38);
  }

  // 4. Natural Earth Lakes (Caspian, Aral, Baikal, Balkhash, Issyk-Kul)
  for (const lk of GEO.lakes) {
    ctx.beginPath();
    pathGen({ type: 'Polygon', coordinates: lk.coords } as never);
    ctx.fillStyle = season === 'winter' ? '#6c8fa5' : '#2c546e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 34, 44, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 5. Real Natural Earth Rivers
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const rv of GEO.rivers) {
    ctx.beginPath();
    pathGen({ type: 'LineString', coordinates: rv.coords } as never);
    ctx.strokeStyle = season === 'winter' ? 'rgba(130, 178, 206, 0.65)' : 'rgba(42, 92, 130, 0.68)';
    ctx.lineWidth = rv.major ? 2.4 : 1.15;
    ctx.stroke();
  }

  ctx.restore(); // end landmass clip

  // Crisp classical dark-sepia coastline ink border
  ctx.strokeStyle = '#332518';
  ctx.lineWidth = 1.6;
  ctx.stroke(lp);

  // Decorative Compass Rose in bottom-left sea corner
  drawCompassRose(ctx, 135, 795, 42);

  // Parchment frame border with latitude ticks
  ctx.strokeStyle = 'rgba(198, 151, 73, 0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, MAP_W - 8, MAP_H - 8);
  ctx.strokeStyle = 'rgba(34, 24, 15, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(10, 10, MAP_W - 20, MAP_H - 20);

  return c;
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
  return {
    wx: (sx - canvasW / 2) / scale + cam.x,
    wy: (sy - canvasH / 2) / scale + cam.y,
  };
}

export function hitTestRegion(wx: number, wy: number, maxDist = 38): string | null {
  let bestId: string | null = null;
  let bestD = maxDist;
  for (const r of REGIONS) {
    const d = Math.hypot(wx - r.x, wy - r.y);
    if (d < bestD) {
      bestD = d;
      bestId = r.id;
    }
  }
  return bestId;
}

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
  if (!cachedBaseCanvas || cachedBaseSeason !== state.season) {
    cachedBaseCanvas = buildBaseCanvas(state.season);
    cachedBaseSeason = state.season;
  }

  const baseScale = Math.min(width / MAP_W, height / MAP_H);
  const scale = baseScale * cam.zoom;
  const visibility = computeVisibility(state);
  const { yamActiveIds } = computeYamNetwork(state.regions);
  const voronoiCells = ensureVoronoi();
  const lp = landPath();

  const selectedArmy = state.armies.find((a) => a.id === state.selectedArmyId);
  const reachable = moveMode && selectedArmy ? new Set(getReachableRegionIds(state, selectedArmy)) : new Set<string>();

  ctx.save();
  ctx.fillStyle = '#0f1820';
  ctx.fillRect(0, 0, width, height);

  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-cam.x, -cam.y);

  // Draw cached real Natural Earth Eurasian base map
  ctx.drawImage(cachedBaseCanvas, 0, 0);

  // 1. Voronoi Province Territory Coloring clipped cleanly to real landmass & radial province cap
  ctx.save();
  ctx.clip(lp);
  for (const cell of voronoiCells) {
    const r = REGION_MAP[cell.id];
    const rs = state.regions[cell.id];
    const vis: VisibilityLevel = visibility[cell.id];
    if (!r || !rs || cell.poly.length < 3) continue;

    ctx.save();
    // Build cell path
    ctx.beginPath();
    cell.poly.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();

    if (vis === 'unexplored') {
      ctx.fillStyle = 'rgba(222, 206, 174, 0.56)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(92, 70, 44, 0.25)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    } else {
      const f = FACTIONS[rs.owner];
      ctx.clip();
      // Soft radial clamp so border provinces don't wash all of Siberia/Arabia
      ctx.beginPath();
      ctx.arc(r.x, r.y, 138, 0, Math.PI * 2);
      ctx.fillStyle = vis === 'visible' ? `${f.primaryColor}48` : `${f.primaryColor}2a`;
      ctx.fill();

      // Highlight selected / hovered province
      if (cell.id === state.selectedRegionId || cell.id === hoveredRegionId) {
        ctx.fillStyle = 'rgba(255, 240, 198, 0.16)';
        ctx.fill();
      }
      ctx.restore();

      // Re-stroke crisp province frontier border
      ctx.beginPath();
      cell.poly.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.strokeStyle = vis === 'visible' ? `${f.secondaryColor}80` : 'rgba(54, 40, 26, 0.35)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      continue;
    }
    ctx.restore();
  }
  ctx.restore();

  // 2. Great Wall crenellated rampart along China's northern border
  ctx.save();
  ctx.beginPath();
  GREAT_WALL_LONLAT.forEach(([lon, lat], i) => {
    const p = eurasiaProjection([lon, lat]);
    if (!p) return;
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  });
  ctx.strokeStyle = '#3b2c1d';
  ctx.lineWidth = 6.2;
  ctx.stroke();
  ctx.strokeStyle = '#dfc89a';
  ctx.lineWidth = 3.2;
  ctx.setLineDash([8, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 3. Silk Road golden caravan route + animated camels/merchants
  const srPts = SILK_ROAD_LONLAT.map(([lon, lat]) => eurasiaProjection([lon, lat])).filter((p): p is [number, number] => Boolean(p));
  ctx.save();
  ctx.strokeStyle = 'rgba(130, 82, 24, 0.48)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  srPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < srPts.length - 1; i++) {
    const t = (timeSec * 0.16 + i * 0.41) % 1;
    const x = srPts[i][0] + (srPts[i + 1][0] - srPts[i][0]) * t;
    const y = srPts[i][1] + (srPts[i + 1][1] - srPts[i][1]) * t;
    ctx.fillStyle = '#fff1c9';
    ctx.strokeStyle = '#5c3c12';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // 4. Region adjacency paths & active Yam postal courier pulses
  const drawnEdges = new Set<string>();
  for (const r of REGIONS) {
    for (const nid of r.neighbors) {
      const key = r.id < nid ? `${r.id}:${nid}` : `${nid}:${r.id}`;
      if (drawnEdges.has(key)) continue;
      drawnEdges.add(key);
      const n = REGION_MAP[nid];
      if (!n) continue;
      const isYamEdge = yamActiveIds.has(r.id) && yamActiveIds.has(nid);
      if (visibility[r.id] === 'unexplored' && visibility[nid] === 'unexplored') continue;

      ctx.strokeStyle = isYamEdge ? '#f2cf78' : 'rgba(54, 38, 22, 0.30)';
      ctx.lineWidth = isYamEdge ? 3.4 : 1.15;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(n.x, n.y);
      ctx.stroke();

      if (isYamEdge) {
        const pulse = (timeSec * 0.45) % 1;
        ctx.fillStyle = '#fff8e2';
        ctx.beginPath();
        ctx.arc(r.x + (n.x - r.x) * pulse, r.y + (n.y - r.y) * pulse, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 5. Classical Geographic Typography Watermarks
  ctx.save();
  ctx.textAlign = 'center';
  for (const lbl of REGION_LABELS) {
    const p = eurasiaProjection([lbl.lon, lbl.lat]);
    if (!p) continue;
    ctx.font = `italic 700 ${lbl.size}px "Cinzel", Georgia, serif`;
    const isSea = lbl.text.startsWith('MAR ');
    ctx.fillStyle = isSea ? 'rgba(186, 214, 232, 0.46)' : 'rgba(42, 28, 16, 0.42)';
    ctx.fillText(lbl.text, p[0], p[1]);
  }
  ctx.restore();

  // 6. Draw 2.5D Illustrated Settlements, Army Standards & Labels
  for (const r of REGIONS) {
    const rs = state.regions[r.id];
    const vis: VisibilityLevel = visibility[r.id];
    const isSelected = state.selectedRegionId === r.id;
    const isHover = hoveredRegionId === r.id;
    const isReachable = reachable.has(r.id);

    if (vis === 'unexplored') {
      ctx.fillStyle = 'rgba(72, 56, 36, 0.42)';
      ctx.strokeStyle = 'rgba(54, 40, 24, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(48, 34, 20, 0.72)';
      ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', r.x, r.y + 3);
      continue;
    }

    const f = FACTIONS[rs.owner];

    // Reachable march pulse ring
    if (isReachable) {
      const pulse = 22 + Math.sin(timeSec * 4.5) * 4;
      ctx.strokeStyle = rs.owner === 'borjigin' ? 'rgba(43, 108, 176, 0.92)' : 'rgba(196, 48, 42, 0.95)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Selection glow ring
    if (isSelected || isHover) {
      ctx.strokeStyle = isSelected ? '#fff2cf' : '#e3bf76';
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 21, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2.5D Illustrated Settlement Icon
    drawSettlementIcon(ctx, r, f.primaryColor, f.secondaryColor, Boolean(rs.sabotaged), timeSec);

    // Spy badge
    if ((rs.spyTurns ?? 0) > 0) {
      ctx.fillStyle = '#2b6cb0';
      ctx.strokeStyle = '#fff5dc';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(r.x - 16, r.y - 12, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Yam golden pip
    if (rs.buildings.includes('yam')) {
      ctx.fillStyle = '#f2cf78';
      ctx.strokeStyle = '#2d1e0c';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(r.x - 13, r.y + 8, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Fluttering Army Tug Banner if armies present
    const armiesHere = state.armies.filter((a) => a.regionId === r.id);
    const showArmies = armiesHere.filter((a) => a.owner === 'borjigin' || vis === 'visible');
    if (showArmies.length > 0) {
      const a = showArmies[0];
      const af = FACTIONS[a.owner];
      const count = Object.values(a.units).reduce((s, n) => s + n, 0);
      drawArmyBannerToken(ctx, r.x + 17, r.y - 14, af.primaryColor, af.secondaryColor, count, a.id === state.selectedArmyId, timeSec);
    } else if (vis === 'scouted' && rs.owner !== 'borjigin') {
      ctx.fillStyle = 'rgba(26, 18, 12, 0.85)';
      ctx.strokeStyle = '#c69749';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(r.x + 16, r.y - 14, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f2d99d';
      ctx.font = '700 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('?', r.x + 16, r.y - 11);
    }

    // Crisp Parchment Nameplate Pill
    ctx.font = `${isSelected || isHover ? '700' : '600'} 10.5px "Plus Jakarta Sans", sans-serif`;
    const tw = ctx.measureText(r.name).width;
    const ly = r.y + 22;
    ctx.fillStyle = isSelected ? 'rgba(28, 20, 12, 0.92)' : 'rgba(24, 18, 12, 0.72)';
    ctx.beginPath();
    ctx.roundRect(r.x - tw / 2 - 5, ly - 9, tw + 10, 14, 3);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = isSelected ? '#ffeab6' : vis === 'visible' ? '#f4e8d0' : '#cbbfa6';
    ctx.fillText(r.name, r.x, ly + 1.5);
  }

  ctx.restore();
}

function drawSettlementIcon(
  ctx: CanvasRenderingContext2D,
  r: Region,
  primary: string,
  secondary: string,
  sabotaged: boolean,
  timeSec: number,
): void {
  const { x, y } = r;
  ctx.save();

  // Soft ground shadow
  ctx.fillStyle = 'rgba(20, 14, 8, 0.34)';
  ctx.beginPath();
  ctx.ellipse(x, y + 6, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (r.biome === 'walled_metropolis') {
    // Walled Citadel with curved roof / turquoise dome depending on theater
    ctx.fillStyle = sabotaged ? '#6e3a32' : '#d8c9ac';
    ctx.strokeStyle = '#2a1d12';
    ctx.lineWidth = 1.4;
    ctx.fillRect(x - 11, y - 4, 22, 11);
    ctx.strokeRect(x - 11, y - 4, 22, 11);
    // Battlements
    for (let bx = -11; bx <= 7; bx += 6) ctx.fillRect(x + bx, y - 7, 4, 3);
    if (r.theater === 'khwarazm' || r.theater === 'tarim' || r.theater === 'west') {
      // Turquoise Islamic Dome
      ctx.fillStyle = '#2f8c7a';
      ctx.beginPath();
      ctx.arc(x, y - 6, 6.5, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
    } else {
      // Imperial Curved Pagoda Roof
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(x - 13, y - 5);
      ctx.quadraticCurveTo(x, y - 16, x + 13, y - 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Faction banner pip
    ctx.fillStyle = primary;
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 1;
    ctx.fillRect(x - 3, y + 1, 6, 6);
    ctx.strokeRect(x - 3, y + 1, 6, 6);
  } else if (r.biome === 'mountain' || r.fortification >= 2) {
    // Stone fortress keep
    ctx.fillStyle = '#c4b69b';
    ctx.strokeStyle = '#2a1d12';
    ctx.lineWidth = 1.3;
    ctx.fillRect(x - 8, y - 8, 16, 15);
    ctx.strokeRect(x - 8, y - 8, 16, 15);
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 8);
    ctx.lineTo(x, y - 16);
    ctx.lineTo(x + 10, y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Nomadic White Felt Ger with rising hearth smoke wisp
    ctx.fillStyle = '#f2e8d4';
    ctx.strokeStyle = '#332415';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(x - 9, y - 2, 18, 9, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 2);
    ctx.lineTo(x, y - 10);
    ctx.lineTo(x + 10, y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Animated subtle smoke puff
    const drift = Math.sin(timeSec * 1.4 + x) * 3;
    ctx.fillStyle = 'rgba(245, 240, 230, 0.45)';
    ctx.beginPath();
    ctx.arc(x + drift, y - 14, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawArmyBannerToken(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  primary: string,
  secondary: string,
  squadCount: number,
  selected: boolean,
  timeSec: number,
): void {
  const wave = Math.sin(timeSec * 4.2 + x) * 2.5;
  ctx.save();
  // Pole
  ctx.strokeStyle = '#3b2b18';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 7, y + 12);
  ctx.lineTo(x - 7, y - 11);
  ctx.stroke();
  // Pennant flag
  ctx.fillStyle = primary;
  ctx.strokeStyle = selected ? '#fff6d6' : secondary;
  ctx.lineWidth = selected ? 2 : 1.2;
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 10);
  ctx.lineTo(x + 11, y - 8 + wave);
  ctx.lineTo(x + 7, y - 1 + wave * 0.6);
  ctx.lineTo(x + 11, y + 5 + wave * 0.5);
  ctx.lineTo(x - 7, y + 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Count inside
  ctx.fillStyle = '#fff9ea';
  ctx.font = '700 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(squadCount), x, y + 1);
  ctx.restore();
}

function drawReliefPeak(ctx: CanvasRenderingContext2D, x: number, y: number, sz: number, snow: boolean): void {
  ctx.save();
  // Shaded west slope
  ctx.fillStyle = 'rgba(72, 54, 34, 0.55)';
  ctx.beginPath();
  ctx.moveTo(x - sz, y + sz * 0.5);
  ctx.lineTo(x, y - sz * 0.72);
  ctx.lineTo(x, y + sz * 0.5);
  ctx.closePath();
  ctx.fill();
  // Lit east slope
  ctx.fillStyle = snow ? 'rgba(242, 240, 232, 0.65)' : 'rgba(182, 152, 108, 0.42)';
  ctx.beginPath();
  ctx.moveTo(x, y - sz * 0.72);
  ctx.lineTo(x + sz, y + sz * 0.5);
  ctx.lineTo(x, y + sz * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(48, 34, 20, 0.35)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x - sz, y + sz * 0.5);
  ctx.lineTo(x, y - sz * 0.72);
  ctx.lineTo(x + sz, y + sz * 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawCompassRose(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(227, 191, 118, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(227, 191, 118, 0.65)' : 'rgba(166, 124, 53, 0.32)';
    ctx.beginPath();
    ctx.moveTo(0, -(i % 2 === 0 ? r * 0.95 : r * 0.55));
    ctx.lineTo(5, 0);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.font = '700 10px "Cinzel", serif';
  ctx.fillStyle = 'rgba(242, 217, 157, 0.75)';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r - 6);
  ctx.restore();
}
