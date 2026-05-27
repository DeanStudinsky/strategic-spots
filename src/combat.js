/* Combat resolution.
   Defending archers grant +1 defense each on top of their unit count.
   Sent groups carry warriors and archers separately. */

import { OWNER, TERRAIN, CASTLE_DEF } from './constants.js';
import { state, unitTotal } from './state.js';

export function rollDie(){ return Math.floor(Math.random() * 6) + 1; }

/* Subtract a sent group from the source dot. Caps so source keeps >= 1 unit. */
function takeFromSource(src, sentW, sentA){
  src.units.warrior -= sentW;
  src.units.archer  -= sentA;
  if (src.units.warrior < 0) src.units.warrior = 0;
  if (src.units.archer  < 0) src.units.archer  = 0;
  if (unitTotal(src) < 1){
    src.units.warrior = 1;
  }
}

/* Pure combat resolution given pre-rolled dice and a chosen send group. */
export function executeCombatWithRolls(srcIdx, tgtIdx, attacker, aRoll, dRoll, sentW, sentA){
  const src = state.dots[srcIdx];
  const tgt = state.dots[tgtIdx];
  const t = TERRAIN[tgt.terrain];
  const defOwnerBefore = tgt.owner;

  const sending = sentW + sentA;
  const castleBonus = tgt.structure === 'castle' ? CASTLE_DEF : 0;
  const defWarrior = tgt.units.warrior;
  const defArcher  = tgt.units.archer;
  const defTotal   = defWarrior + defArcher;
  /* archers add +1 defense each on top of being a unit */
  const archerBonus = defArcher;

  const aTotal = sending + aRoll;
  const dTotal = defTotal + dRoll + t.def + castleBonus + archerBonus;

  const logTerrain = tgt.structure === 'castle'
    ? { name: 'Castle', def: t.def + castleBonus }
    : t;

  takeFromSource(src, sentW, sentA);

  let res;

  if (aTotal > dTotal){
    /* attackers win - they take the hex */
    const rem = Math.min(sending, aTotal - dTotal);
    let survW, survA;
    if (sending === 0){
      survW = 1; survA = 0;
    } else {
      survW = Math.round(rem * (sentW / sending));
      survA = rem - survW;
      if (survW < 0) survW = 0;
      if (survA < 0) survA = 0;
      if (survW + survA < 1) survW = 1;
    }
    tgt.owner = attacker;
    tgt.units.warrior = survW;
    tgt.units.archer  = survA;
    res = {
      type: 'win',
      atkW: sentW, atkA: sentA, atkTr: sending,
      aRoll, aTotal,
      defW: defWarrior, defA: defArcher, defTr: defTotal,
      dRoll, dTotal,
      terrain: logTerrain
    };
  } else if (aTotal === dTotal){
    /* stalemate - defenders take half-sent in casualties (warriors first) */
    const cas = Math.floor(sending / 2);
    const killW = Math.min(cas, tgt.units.warrior);
    const killA = Math.min(cas - killW, tgt.units.archer);
    tgt.units.warrior -= killW;
    tgt.units.archer  -= killA;
    if (unitTotal(tgt) < 1) tgt.units.warrior = 1;
    res = {
      type: 'draw',
      atkW: sentW, atkA: sentA, atkTr: sending,
      aRoll, aTotal,
      defW: defWarrior, defA: defArcher, defTr: defTotal,
      dRoll, dTotal,
      terrain: logTerrain
    };
  } else {
    /* defenders win - survivors stay, archer ratio preserved */
    const survivors = Math.max(1, dTotal - aTotal);
    let survW, survA;
    if (defTotal === 0){
      survW = survivors; survA = 0;
    } else {
      survA = Math.round(survivors * (defArcher / defTotal));
      survW = survivors - survA;
      if (survW < 0) survW = 0;
      if (survA < 0) survA = 0;
      if (survW + survA < 1) survW = 1;
    }
    tgt.units.warrior = survW;
    tgt.units.archer  = survA;

    let defected = false;
    if (defOwnerBefore === OWNER.NONE && Math.random() < 0.30){
      tgt.owner = (attacker === OWNER.PLAYER) ? OWNER.AI : OWNER.PLAYER;
      defected = true;
    }
    res = {
      type: defected ? 'defect' : 'lose',
      atkW: sentW, atkA: sentA, atkTr: sending,
      aRoll, aTotal,
      defW: defWarrior, defA: defArcher, defTr: defTotal,
      dRoll, dTotal,
      terrain: logTerrain
    };
  }

  return res;
}

/* Move/attack resolution. Reinforce if same owner; combat otherwise. */
export function executeCombat(srcIdx, tgtIdx, attacker, sentW, sentA){
  const src = state.dots[srcIdx];
  const tgt = state.dots[tgtIdx];

  if (tgt.owner === attacker){
    takeFromSource(src, sentW, sentA);
    tgt.units.warrior += sentW;
    tgt.units.archer  += sentA;
    return { type: 'reinforce', sent: sentW + sentA, sentW, sentA };
  }
  return executeCombatWithRolls(srcIdx, tgtIdx, attacker, rollDie(), rollDie(), sentW, sentA);
}
