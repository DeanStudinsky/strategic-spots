/* Hexlands map generation.
   Single hex map - no other map types. */

import { HEX_SIZE, HEX_RADIUS, HEX_CENTER_X, HEX_CENTER_Y } from './constants.js';

function hashPos(q, r){
  const n = (q + 10) * 73 + (r + 10) * 179 + ((q * r) & 0xff) * 31;
  return ((n * 9301 + 49297) % 233280) / 233280;
}

export function buildHexMap(){
  const size = HEX_SIZE;
  const cx = HEX_CENTER_X;
  const cy = HEX_CENTER_Y;
  const s3 = Math.sqrt(3);
  const R = HEX_RADIUS;

  /* axial coords */
  const ax = [];
  for (let q = -R; q <= R; q++){
    for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++){
      ax.push([q, r]);
    }
  }

  const terrainChoices = ['plains','plains','plains','forest','forest','mountain','swamp','plains'];
  const dots = [];

  for (let i = 0; i < ax.length; i++){
    const q = ax[i][0];
    const rr = ax[i][1];
    let owner = 0;
    let warrior = 2;
    let archer = 0;
    let terr = 'plains';

    if (q === -R && rr === R){
      /* player corner */
      owner = 1; warrior = 8; archer = 2; terr = 'plains';
    } else if (q === R && rr === -R){
      /* AI corner */
      owner = 2; warrior = 8; archer = 2; terr = 'plains';
    } else if (q === -R + 1 && rr === R - 1){
      owner = 1; warrior = 4; archer = 1; terr = 'forest';
    } else if (q === R - 1 && rr === -R + 1){
      owner = 2; warrior = 4; archer = 1; terr = 'forest';
    } else {
      const h = hashPos(q, rr);
      terr = terrainChoices[Math.floor(h * terrainChoices.length)];
      const h2 = hashPos(q + 13, rr - 7);
      if (h2 < 0.22){
        warrior = 0;
      } else {
        warrior = 1 + Math.floor(h2 * 4);
      }
    }

    dots.push({
      x: Math.round(cx + size * s3 * (q + rr / 2)),
      y: Math.round(cy + size * 1.5 * rr),
      owner: owner,
      units: { warrior: warrior, archer: archer },
      terrain: terr,
      structure: null
    });
  }

  /* edges between adjacent hexes */
  const edges = [];
  const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]];
  for (let i = 0; i < ax.length; i++){
    for (let di = 0; di < dirs.length; di++){
      const nq = ax[i][0] + dirs[di][0];
      const nr = ax[i][1] + dirs[di][1];
      for (let j = i + 1; j < ax.length; j++){
        if (ax[j][0] === nq && ax[j][1] === nr){
          edges.push([i, j]);
          break;
        }
      }
    }
  }

  return { dots: dots, edges: edges };
}
