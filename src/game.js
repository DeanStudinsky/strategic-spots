/* Main game glue: init, click handling, turn flow, animation. */

import {
  OWNER, TEXTURE_PATHS, WARRIOR_PATHS, ARCHER_PATHS, CASTLE_PATHS,
  CASTLE_DEF, CASTLE_BUILD_COST, CASTLE_REQUIRED, ARCHER_RECRUIT_RATIO
} from './constants.js';
import { state, unitTotal, cloneDots } from './state.js';
import { buildHexMap } from './map.js';
import {
  initPixi, buildScene, renderAll, neighbors,
  setDotClickHandler, dotGfxList, layers
} from './render.js';
import { executeCombat, executeCombatWithRolls, rollDie } from './combat.js';
import {
  initUI, setMsg, currentActor, updateHUD, showCombatLog,
  showOverlay, hideOverlay, fmtLog,
  showSplitPicker, hideSplitPicker, bindSplitPickerEvents,
  splitPickerOpen, splitConfirmClick, splitCancelClick
} from './ui.js';
import {
  initDiceUI, show3DDiceRoll, hide3DDice,
  resetDiceInstance, diceIsRolling, skipDiceRoll
} from './dice.js';
import { aiBuildCastles, aiRecruitArchers, pickAIMove, aiSendGroup } from './ai.js';

let domEls;

export function bootGame(){
  domEls = {
    pixiContainer: document.getElementById('pixi-container'),
    turn:        document.getElementById('turn-num'),
    scoreP:      document.getElementById('score-p'),
    scoreA:      document.getElementById('score-a'),
    scorePWrap:  document.querySelector('.hud-player'),
    scoreAWrap:  document.querySelector('.hud-ai'),
    msg:         document.getElementById('msg'),
    combatLog:   document.getElementById('combat-log'),
    overlay:     document.getElementById('overlay'),
    ovMsg:       document.getElementById('overlay-msg'),
    ovBtn:       document.getElementById('overlay-btn'),
    endBtn:      document.getElementById('end-btn'),
    buildBtn:    document.getElementById('build-btn'),
    diceToggle:  document.getElementById('dice-toggle'),
    pvpToggle:   document.getElementById('pvp-toggle'),

    diceOv:      document.getElementById('dice-overlay'),
    diceLabel:   document.getElementById('dice-label'),
    diceResult:  document.getElementById('dice-result'),
    diceCanvas:  document.getElementById('dice-canvas-wrap'),

    splitOv:        document.getElementById('split-overlay'),
    splitTitle:     document.getElementById('split-title'),
    splitTotal:     document.getElementById('split-total'),
    splitWSlider:   document.getElementById('split-w-slider'),
    splitASlider:   document.getElementById('split-a-slider'),
    splitWCount:    document.getElementById('split-w-count'),
    splitACount:    document.getElementById('split-a-count'),
    splitWMax:      document.getElementById('split-w-max'),
    splitAMax:      document.getElementById('split-a-max'),
    splitConfirm:   document.getElementById('split-confirm'),
    splitCancel:    document.getElementById('split-cancel')
  };

  initUI({
    turn: domEls.turn, scoreP: domEls.scoreP, scoreA: domEls.scoreA,
    scorePWrap: domEls.scorePWrap, scoreAWrap: domEls.scoreAWrap,
    msg: domEls.msg, combatLog: domEls.combatLog,
    overlay: domEls.overlay, ovMsg: domEls.ovMsg,
    splitOv: domEls.splitOv, splitTitle: domEls.splitTitle,
    splitTotal: domEls.splitTotal,
    splitWSlider: domEls.splitWSlider, splitASlider: domEls.splitASlider,
    splitWCount: domEls.splitWCount, splitACount: domEls.splitACount,
    splitWMax: domEls.splitWMax, splitAMax: domEls.splitAMax,
    splitConfirm: domEls.splitConfirm, splitCancel: domEls.splitCancel
  });
  initDiceUI({
    overlay: domEls.diceOv, label: domEls.diceLabel,
    result: domEls.diceResult, canvas: domEls.diceCanvas
  });

  initPixi(domEls.pixiContainer);
  setDotClickHandler(onDotClick);
  bindSplitPickerEvents();
  bindControlEvents();
  startAnimation();

  PIXI.BaseTexture.defaultOptions.scaleMode = PIXI.SCALE_MODES.NEAREST;

  const allPaths = [];
  for (const k in TEXTURE_PATHS){
    for (let i = 0; i < TEXTURE_PATHS[k].length; i++){
      if (allPaths.indexOf(TEXTURE_PATHS[k][i]) < 0) allPaths.push(TEXTURE_PATHS[k][i]);
    }
  }
  for (const k in WARRIOR_PATHS){
    if (allPaths.indexOf(WARRIOR_PATHS[k]) < 0) allPaths.push(WARRIOR_PATHS[k]);
  }
  for (const k in ARCHER_PATHS){
    if (allPaths.indexOf(ARCHER_PATHS[k]) < 0) allPaths.push(ARCHER_PATHS[k]);
  }
  for (const k in CASTLE_PATHS){
    if (allPaths.indexOf(CASTLE_PATHS[k]) < 0) allPaths.push(CASTLE_PATHS[k]);
  }
  PIXI.Assets.load(allPaths).then(initGame);
}

function initGame(){
  const map = buildHexMap();
  state.dots = cloneDots(map.dots);
  state.edges = map.edges.map(function(e){ return [e[0], e[1]]; });
  state.turnNum = 1;
  state.selectedDot = -1;
  state.phase = 'player';
  state.movesMade = 0;
  state.buildMode = false;
  state.recruitedThisTurn = new Set();

  domEls.buildBtn.classList.remove('toggle-on');
  domEls.buildBtn.textContent = 'Build Castle';
  hideOverlay();
  domEls.diceOv.classList.remove('show');
  hideSplitPicker();
  domEls.combatLog.classList.remove('visible');
  setMsg(state.pvpMode ? "Blue's turn" : 'Select one of your hexes');
  buildScene();
  renderAll();
  updateHUD();
}

function checkWin(){
  let hP = false, hA = false;
  for (let i = 0; i < state.dots.length; i++){
    if (state.dots[i].owner === OWNER.PLAYER) hP = true;
    if (state.dots[i].owner === OWNER.AI)     hA = true;
  }
  if (!hA){
    state.phase = 'over';
    showOverlay(state.pvpMode ? 'Blue Wins' : 'Victory', '#5eaaff');
    renderAll(); updateHUD();
    return true;
  }
  if (!hP){
    state.phase = 'over';
    showOverlay(state.pvpMode ? 'Red Wins' : 'Defeated', '#ff6b6b');
    renderAll(); updateHUD();
    return true;
  }
  return false;
}

function finishCombat(res){
  if (res.type === 'reinforce'){
    setMsg('Reinforced +' + res.sent);
  } else {
    showCombatLog(fmtLog(res, currentActor() === OWNER.PLAYER));
    if      (res.type === 'win')    setMsg('Captured!');
    else if (res.type === 'draw')   setMsg('Stalemate - both weakened');
    else if (res.type === 'defect') setMsg('Neutrals defected to the enemy!');
    else                            setMsg('Attack repelled');
  }
  if (checkWin()) return;
  if (state.movesMade >= state.MAX_MOVES) setMsg('No moves left - end turn');
  renderAll(); updateHUD();
}

/* ===== CASTLE ARCHER RECRUITMENT (free action) ===== */
function tryRecruitArchers(idx){
  const d = state.dots[idx];
  const actor = currentActor();
  if (d.owner !== actor){ setMsg('Not your hex'); return false; }
  if (d.structure !== 'castle'){ setMsg('Recruit only at castles'); return false; }
  if (state.recruitedThisTurn.has(idx)){ setMsg('Already recruited here this turn'); return false; }
  const recruitable = Math.floor(d.units.warrior / ARCHER_RECRUIT_RATIO);
  if (recruitable < 1){ setMsg('Need ' + ARCHER_RECRUIT_RATIO + '+ warriors'); return false; }
  d.units.warrior -= recruitable * ARCHER_RECRUIT_RATIO;
  d.units.archer  += recruitable;
  state.recruitedThisTurn.add(idx);
  setMsg('Recruited ' + recruitable + ' archer' + (recruitable > 1 ? 's' : '') + ' (free action)');
  showCombatLog('<span class="rw">+' + recruitable + ' ARCHER' + (recruitable > 1 ? 'S' : '') + '</span> at castle');
  renderAll(); updateHUD();
  return true;
}

/* ===== CLICK HANDLER ===== */
function onDotClick(idx){
  /* human-playable: 'player' always; 'ai' only in PvP */
  if (state.phase !== 'player' && !(state.pvpMode && state.phase === 'ai')) return;

  const actor = currentActor();
  const d = state.dots[idx];

  /* build castle mode - consumes one move */
  if (state.buildMode){
    if (state.movesMade >= state.MAX_MOVES){ setMsg('No moves left - end turn'); return; }
    if (d.owner !== actor){ setMsg('Must build on your own hex'); return; }
    if (d.structure === 'castle'){ setMsg('Already has a castle'); return; }
    if (unitTotal(d) < CASTLE_REQUIRED){ setMsg('Need ' + CASTLE_REQUIRED + ' units to build'); return; }
    d.structure = 'castle';
    d.terrain = 'plains';
    /* spend warriors first to pay the build cost */
    let cost = CASTLE_BUILD_COST;
    const payW = Math.min(cost, d.units.warrior);
    d.units.warrior -= payW;
    cost -= payW;
    if (cost > 0){
      const payA = Math.min(cost, d.units.archer);
      d.units.archer -= payA;
    }
    if (unitTotal(d) < 1) d.units.warrior = 1;
    state.movesMade++;
    state.buildMode = false;
    domEls.buildBtn.classList.remove('toggle-on');
    domEls.buildBtn.textContent = 'Build Castle';
    state.selectedDot = -1;
    setMsg('Castle built! +' + CASTLE_DEF + ' defense');
    showCombatLog('<span class="rw">CASTLE BUILT</span> &mdash; cost ' + CASTLE_BUILD_COST + ' units');
    if (state.movesMade >= state.MAX_MOVES) setMsg('No moves left - end turn');
    renderAll(); updateHUD();
    return;
  }

  /* clicking your own castle when nothing is selected: try recruit (free) */
  if (state.selectedDot < 0 && d.owner === actor && d.structure === 'castle'){
    if (tryRecruitArchers(idx)) return;
    /* fall through if recruit failed (e.g., not enough warriors) - allow selection */
  }

  if (state.movesMade >= state.MAX_MOVES){ setMsg('No moves left - end turn'); return; }

  /* select source */
  if (state.selectedDot < 0){
    if (d.owner !== actor){ setMsg('Not your hex'); return; }
    if (unitTotal(d) < 2){ setMsg('Need 2+ units'); return; }
    state.selectedDot = idx;
    setMsg('Target an adjacent hex');
    renderAll();
    return;
  }

  /* deselect */
  if (idx === state.selectedDot){
    state.selectedDot = -1;
    setMsg('Deselected');
    renderAll();
    return;
  }

  /* validate neighbor */
  if (neighbors(state.selectedDot).indexOf(idx) < 0){ setMsg('Not connected'); return; }

  const srcIdx = state.selectedDot;
  const tgtIdx = idx;
  const srcDot = state.dots[srcIdx];
  /* must leave 1 unit behind */
  const total = unitTotal(srcDot);
  const leaveW = srcDot.units.warrior > 0 ? 1 : 0;
  const maxSendW = srcDot.units.warrior - leaveW;
  const maxSendA = srcDot.units.archer - (leaveW === 1 ? 0 : 1);
  const isReinforce = (state.dots[tgtIdx].owner === actor);
  state.selectedDot = -1;
  renderAll();

  showSplitPicker(maxSendW, Math.max(0, maxSendA), isReinforce, function(group){
    if (group == null){
      setMsg('Cancelled - pick a hex');
      return;
    }
    state.movesMade++;
    resolveMove(srcIdx, tgtIdx, actor, group, isReinforce);
  });
}

function resolveMove(srcIdx, tgtIdx, actor, group, isReinforce){
  if (isReinforce){
    const res = executeCombat(srcIdx, tgtIdx, actor, group.warrior, group.archer);
    finishCombat(res);
    return;
  }

  if (state.use3DDice){
    const resumePhase = state.phase;
    const atkColor = actor === OWNER.PLAYER ? '#5eaaff' : '#ff6b6b';
    const defColor = actor === OWNER.PLAYER ? '#ff6b6b' : '#5eaaff';
    state.phase = 'rolling';
    setMsg('Rolling dice...');
    renderAll();
    show3DDiceRoll('ATTACK ROLL', function(aRoll){
      domEls.diceResult.innerHTML = '<span style="color:' + atkColor + '">ATK: ' + aRoll + '</span>';
      show3DDiceRoll('DEFENSE ROLL', function(dRoll){
        domEls.diceResult.innerHTML =
          '<span style="color:' + atkColor + '">ATK: ' + aRoll + '</span> &ensp; ' +
          '<span style="color:' + defColor + '">DEF: ' + dRoll + '</span>';
        setTimeout(function(){
          hide3DDice();
          state.phase = resumePhase;
          const res = executeCombatWithRolls(srcIdx, tgtIdx, actor, aRoll, dRoll, group.warrior, group.archer);
          finishCombat(res);
        }, 600);
      });
    });
    return;
  }

  const res = executeCombat(srcIdx, tgtIdx, actor, group.warrior, group.archer);
  finishCombat(res);
}

function endPlayerTurn(){
  if (state.phase === 'rolling' || state.phase === 'over') return;
  if (state.buildMode){
    state.buildMode = false;
    domEls.buildBtn.classList.remove('toggle-on');
    domEls.buildBtn.textContent = 'Build Castle';
  }
  state.selectedDot = -1;
  state.movesMade = 0;
  state.recruitedThisTurn = new Set();

  if (state.pvpMode){
    if (state.phase === 'player'){
      state.phase = 'ai';
      setMsg("Red's turn");
      renderAll(); updateHUD();
    } else {
      /* full round complete - growth + turn++, back to Blue */
      growthTick();
      state.turnNum++;
      state.phase = 'player';
      setMsg("Blue's turn");
      renderAll(); updateHUD();
    }
    return;
  }

  if (state.phase !== 'player') return;
  state.phase = 'ai';
  setMsg('AI thinking...');
  renderAll(); updateHUD();
  setTimeout(aiTurn, 700);
}

function growthTick(){
  for (let i = 0; i < state.dots.length; i++){
    if (state.dots[i].owner !== OWNER.NONE){
      state.dots[i].units.warrior += 1;
    }
  }
}

function aiTurn(){
  if (state.pvpMode) return;

  if (aiBuildCastles()){
    showCombatLog('<span class="rl">AI BUILT A CASTLE</span>');
  }
  aiRecruitArchers();

  for (let m = 0; m < state.MAX_MOVES; m++){
    const mv = pickAIMove();
    if (!mv) break;
    const group = aiSendGroup(state.dots[mv.src]);
    if (group.warrior + group.archer < 1) continue;
    const res = executeCombat(mv.src, mv.tgt, OWNER.AI, group.warrior, group.archer);
    if (res.type !== 'reinforce') showCombatLog(fmtLog(res, false));
    if (checkWin()) return;
  }

  growthTick();

  state.turnNum++;
  state.phase = 'player';
  state.movesMade = 0;
  state.recruitedThisTurn = new Set();
  setMsg('Your turn');
  renderAll(); updateHUD();
}

/* ===== BUTTON & KEYBOARD EVENTS ===== */
function bindControlEvents(){
  domEls.endBtn.addEventListener('click', function(){
    if (state.phase === 'rolling') return;
    endPlayerTurn();
  });
  domEls.ovBtn.addEventListener('click', initGame);

  domEls.diceToggle.addEventListener('click', function(){
    state.use3DDice = !state.use3DDice;
    domEls.diceToggle.textContent = '3D Dice: ' + (state.use3DDice ? 'ON' : 'OFF');
    domEls.diceToggle.classList.toggle('toggle-on', state.use3DDice);
  });

  domEls.pvpToggle.addEventListener('click', function(){
    state.pvpMode = !state.pvpMode;
    domEls.pvpToggle.textContent = 'Mode: ' + (state.pvpMode ? 'PvP' : 'vs AI');
    domEls.pvpToggle.classList.toggle('toggle-on', state.pvpMode);
    resetDiceInstance();
    initGame();
  });

  domEls.buildBtn.addEventListener('click', function(){
    if (state.phase !== 'player' && !(state.pvpMode && state.phase === 'ai')) return;
    state.buildMode = !state.buildMode;
    domEls.buildBtn.classList.toggle('toggle-on', state.buildMode);
    domEls.buildBtn.textContent = state.buildMode ? 'Cancel Build' : 'Build Castle';
    if (state.buildMode){
      state.selectedDot = -1;
      setMsg('Pick one of your hexes with ' + CASTLE_REQUIRED + '+ units');
    } else {
      setMsg('Select one of your hexes');
    }
    renderAll();
  });

  document.addEventListener('keydown', function(e){
    if (e.code === 'Space' && diceIsRolling()){
      e.preventDefault();
      skipDiceRoll();
      return;
    }
    if (!splitPickerOpen()) return;
    if      (e.key === 'Enter')  splitConfirmClick();
    else if (e.key === 'Escape') splitCancelClick();
  });
}

/* ===== ANIMATION ===== */
function startAnimation(){
  let tick = 0;
  layers.app.ticker.add(function(){
    tick += 0.03;
    for (let i = 0; i < dotGfxList.length; i++){
      if (i === state.selectedDot){
        dotGfxList[i].container.scale.set(1 + Math.sin(tick * 3) * 0.03);
      } else {
        dotGfxList[i].container.scale.set(1);
      }
    }
  });
}
