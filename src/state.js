/* Mutable game state shared across modules.
   Import this object and read/write fields directly. */

export const state = {
  dots: [],
  edges: [],
  turnNum: 1,
  selectedDot: -1,
  /* 'player' | 'ai' | 'rolling' | 'over' */
  phase: 'player',
  movesMade: 0,
  MAX_MOVES: 2,
  buildMode: false,
  pvpMode: false,
  use3DDice: true,
  /* castles that have already recruited this turn (set of dot indices) */
  recruitedThisTurn: new Set()
};

/* Convenience: total unit count on a dot */
export function unitTotal(d){
  return d.units.warrior + d.units.archer;
}

/* Count castles owned by a given owner id */
export function castleCount(owner){
  let n = 0;
  for (let i = 0; i < state.dots.length; i++){
    if (state.dots[i].owner === owner && state.dots[i].structure === 'castle') n++;
  }
  return n;
}

/* Deep clone of dots so we don't mutate the source map */
export function cloneDots(src){
  return src.map(function(d){
    return {
      x: d.x,
      y: d.y,
      owner: d.owner,
      units: { warrior: d.units.warrior, archer: d.units.archer },
      terrain: d.terrain,
      structure: d.structure || null
    };
  });
}
