/* HUD, message bar, combat log, and split picker that selects
   warriors and archers separately. */

import { OWNER } from './constants.js';
import { state, unitTotal } from './state.js';

const els = {};

export function initUI(refs){
  Object.assign(els, refs);
}

export function setMsg(t){ els.msg.textContent = t; }

export function currentActor(){
  return state.phase === 'ai' ? OWNER.AI : OWNER.PLAYER;
}

export function updateHUD(){
  els.turn.textContent = state.turnNum;
  let pT = 0, aT = 0;
  for (let i = 0; i < state.dots.length; i++){
    const d = state.dots[i];
    if (d.owner === OWNER.PLAYER) pT += unitTotal(d);
    if (d.owner === OWNER.AI)     aT += unitTotal(d);
  }
  els.scoreP.textContent = pT;
  els.scoreA.textContent = aT;
  if (state.pvpMode){
    els.scorePWrap.firstChild.nodeValue = 'BLUE: ';
    els.scoreAWrap.firstChild.nodeValue = 'RED: ';
    els.scorePWrap.classList.toggle('active', state.phase === 'player');
    els.scoreAWrap.classList.toggle('active', state.phase === 'ai');
  } else {
    els.scorePWrap.firstChild.nodeValue = 'YOU: ';
    els.scoreAWrap.firstChild.nodeValue = 'AI: ';
    els.scorePWrap.classList.remove('active');
    els.scoreAWrap.classList.remove('active');
  }
}

let combatLogTimer = null;
export function showCombatLog(html){
  if (combatLogTimer) clearTimeout(combatLogTimer);
  els.combatLog.innerHTML = html;
  els.combatLog.classList.add('visible');
  combatLogTimer = setTimeout(function(){
    els.combatLog.classList.remove('visible');
  }, 4500);
}

export function hideCombatLog(){
  els.combatLog.classList.remove('visible');
}

export function showOverlay(text, color){
  els.ovMsg.textContent = text;
  els.ovMsg.style.color = color;
  els.overlay.classList.add('show');
}

export function hideOverlay(){
  els.overlay.classList.remove('show');
}

/* ===== SPLIT PICKER ===== */
let splitCallback = null;
let splitMaxW = 0, splitMaxA = 0;

function refreshSplitDisplay(){
  const w = parseInt(els.splitWSlider.value, 10);
  const a = parseInt(els.splitASlider.value, 10);
  els.splitWCount.textContent = w;
  els.splitACount.textContent = a;
  els.splitTotal.textContent = (w + a);
}

export function showSplitPicker(maxW, maxA, isReinforce, cb){
  splitCallback = cb;
  splitMaxW = maxW;
  splitMaxA = maxA;
  els.splitTitle.textContent = isReinforce ? 'Send Reinforcements' : 'Send Attackers';

  els.splitWSlider.min = 0;
  els.splitWSlider.max = maxW;
  els.splitWSlider.value = maxW;
  els.splitWMax.textContent = maxW;

  els.splitASlider.min = 0;
  els.splitASlider.max = maxA;
  els.splitASlider.value = maxA;
  els.splitAMax.textContent = maxA;

  refreshSplitDisplay();
  els.splitOv.classList.add('show');
}

export function hideSplitPicker(){
  els.splitOv.classList.remove('show');
}

export function bindSplitPickerEvents(){
  els.splitWSlider.addEventListener('input', function(){
    /* must send at least 1 unit total */
    const a = parseInt(els.splitASlider.value, 10);
    let w = parseInt(els.splitWSlider.value, 10);
    if (w + a < 1) w = 1;
    els.splitWSlider.value = w;
    refreshSplitDisplay();
  });
  els.splitASlider.addEventListener('input', function(){
    const w = parseInt(els.splitWSlider.value, 10);
    let a = parseInt(els.splitASlider.value, 10);
    if (w + a < 1) a = 1;
    els.splitASlider.value = a;
    refreshSplitDisplay();
  });
  els.splitConfirm.addEventListener('click', function(){
    const w = parseInt(els.splitWSlider.value, 10);
    const a = parseInt(els.splitASlider.value, 10);
    if (w + a < 1) return;
    hideSplitPicker();
    const cb = splitCallback; splitCallback = null;
    if (cb) cb({ warrior: w, archer: a });
  });
  els.splitCancel.addEventListener('click', function(){
    hideSplitPicker();
    const cb = splitCallback; splitCallback = null;
    if (cb) cb(null);
  });
}

export function splitPickerOpen(){
  return els.splitOv.classList.contains('show');
}

export function splitConfirmClick(){ els.splitConfirm.click(); }
export function splitCancelClick(){ els.splitCancel.click(); }

export function fmtLog(r, playerAtk){
  if (r.type === 'reinforce') return '';
  const ac = playerAtk ? 'atk' : 'def';
  const dc = playerAtk ? 'neu' : 'atk';
  const tb = r.terrain.def > 0
    ? (' + <span class="tb">' + r.terrain.def + ' ' + r.terrain.name + '</span>')
    : '';
  const archerNote = r.defA > 0
    ? (' + <span class="tb">' + r.defA + ' archer</span>')
    : '';
  let rTag;
  if      (r.type === 'win')    rTag = '<span class="rw">CAPTURED</span>';
  else if (r.type === 'lose')   rTag = '<span class="rl">REPELLED</span>';
  else if (r.type === 'defect') rTag = '<span class="rl">DEFECTED!</span>';
  else                          rTag = '<span class="rd">STALEMATE</span>';

  const atkBreakdown = r.atkA > 0
    ? (r.atkW + 'W+' + r.atkA + 'A')
    : (r.atkTr + '');
  const defBreakdown = r.defA > 0
    ? (r.defW + 'W+' + r.defA + 'A')
    : (r.defTr + '');

  return '<span class="' + ac + '">ATK ' + atkBreakdown + '</span> + ' +
         '<span class="die">[' + r.aRoll + ']</span> = ' + r.aTotal +
         '&ensp;vs&ensp;<span class="' + dc + '">DEF ' + defBreakdown + '</span> + ' +
         '<span class="die">[' + r.dRoll + ']</span>' + tb + archerNote + ' = ' + r.dTotal +
         '&ensp;&mdash;&ensp;' + rTag;
}
