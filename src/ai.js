/* AI behavior. Mirrors the original heuristic with the new units model.
   Sends all available units (full stack minus 1). */

import { OWNER, TERRAIN, CASTLE_DEF, CASTLE_REQUIRED, CASTLE_BUILD_COST, ARCHER_RECRUIT_RATIO } from './constants.js';
import { state, unitTotal } from './state.js';
import { neighbors } from './render.js';
import { executeCombat } from './combat.js';

/* Free archer recruitment at AI castles - convert warriors at the rate. */
export function aiRecruitArchers(){
  for (let i = 0; i < state.dots.length; i++){
    const d = state.dots[i];
    if (d.owner === OWNER.AI && d.structure === 'castle'){
      const recruitable = Math.floor(d.units.warrior / ARCHER_RECRUIT_RATIO);
      if (recruitable > 0){
        d.units.warrior -= recruitable * ARCHER_RECRUIT_RATIO;
        d.units.archer  += recruitable;
      }
    }
  }
}

/* Castle building: any AI hex with enough troops adjacent to a player threat. */
export function aiBuildCastles(){
  for (let i = 0; i < state.dots.length; i++){
    const d = state.dots[i];
    if (d.owner === OWNER.AI && unitTotal(d) >= CASTLE_REQUIRED + 5 && !d.structure){
      const nb = neighbors(i);
      let threat = false;
      for (let n = 0; n < nb.length; n++){
        if (state.dots[nb[n]].owner === OWNER.PLAYER){ threat = true; break; }
      }
      if (threat){
        d.structure = 'castle';
        d.terrain = 'plains';
        const cost = Math.min(CASTLE_BUILD_COST, d.units.warrior);
        d.units.warrior -= cost;
        if (unitTotal(d) < 1) d.units.warrior = 1;
        return true;
      }
    }
  }
  return false;
}

export function pickAIMove(){
  const aiD = [];
  for (let i = 0; i < state.dots.length; i++){
    if (state.dots[i].owner === OWNER.AI && unitTotal(state.dots[i]) >= 2) aiD.push(i);
  }
  if (!aiD.length) return null;

  let best = -Infinity;
  let bmv = null;

  for (let si = 0; si < aiD.length; si++){
    const src = aiD[si];
    const srcTot = unitTotal(state.dots[src]);
    const nb = neighbors(src);
    for (let ni = 0; ni < nb.length; ni++){
      const tgt = nb[ni];
      const td = state.dots[tgt];
      const t = TERRAIN[td.terrain];
      const castleDef = td.structure === 'castle' ? CASTLE_DEF : 0;
      const archerBonus = td.units.archer; /* defenders' archers add +1 each */
      const tgtTot = unitTotal(td);

      let score = 0;
      const eDef = tgtTot + t.def + castleDef + archerBonus;

      if (td.owner === OWNER.PLAYER){
        score = 12 + (srcTot - 1 - eDef);
      } else if (td.owner === OWNER.NONE){
        score = 6 + (srcTot - 1 - eDef);
      } else {
        score = 1;
      }

      if (td.owner !== OWNER.AI){
        if (srcTot - 1 < eDef + 2) score -= 15;
      }

      if (score > best){ best = score; bmv = { src, tgt }; }
    }
  }
  return best > 0 ? bmv : null;
}

/* Send "all minus 1" preserving warrior/archer composition. */
export function aiSendGroup(srcDot){
  const total = unitTotal(srcDot);
  if (total <= 1) return { warrior: 0, archer: 0 };
  /* leave 1 unit behind, prefer to leave a warrior */
  let leaveW = srcDot.units.warrior > 0 ? 1 : 0;
  let leaveA = leaveW === 1 ? 0 : 1;
  return {
    warrior: srcDot.units.warrior - leaveW,
    archer:  srcDot.units.archer  - leaveA
  };
}
