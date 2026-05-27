/* Pixi scene construction and per-frame render.
   Hex-only render path. Warriors and archers shown as separate sprites. */

import {
  W, H, OWNER, COLORS, TERRAIN, TEXTURE_PATHS,
  WARRIOR_PATHS, ARCHER_PATHS, CASTLE_PATHS,
  CASTLE_REQUIRED, UNIT_LAYOUT
} from './constants.js';
import { state, unitTotal } from './state.js';

export const layers = {
  app: null,
  grid: null,
  hexBg: null,
  lines: null,
  dots: null
};

export const dotGfxList = [];
export const dotTextList = [];
export const dotTerrList = [];
export const lineGfxList = [];
export const hexBgList = [];

let onDotClickFn = null;
export function setDotClickHandler(fn){ onDotClickFn = fn; }

export function initPixi(containerEl){
  const app = new PIXI.Application({
    width: W, height: H,
    backgroundColor: COLORS.bg,
    antialias: true,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true
  });
  containerEl.appendChild(app.view);

  layers.app    = app;
  layers.grid   = new PIXI.Container();
  layers.hexBg  = new PIXI.Container();
  layers.lines  = new PIXI.Container();
  layers.dots   = new PIXI.Container();
  app.stage.addChild(layers.grid, layers.hexBg, layers.lines, layers.dots);

  /* subtle background grid */
  const g = new PIXI.Graphics();
  g.lineStyle(1, COLORS.grid, 0.22);
  for (let x = 0; x <= W; x += 60){ g.moveTo(x, 0); g.lineTo(x, H); }
  for (let y = 0; y <= H; y += 60){ g.moveTo(0, y); g.lineTo(W, y); }
  layers.grid.addChild(g);

  return app;
}

/* ===== HEX MATH ===== */
function hexCorners(cx, cy, r){
  const pts = [];
  for (let i = 0; i < 6; i++){
    const a = Math.PI / 3 * i - Math.PI / 6;
    pts.push(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
  return pts;
}

function drawHexFill(g, cx, cy, r, color, alpha){
  const p = hexCorners(cx, cy, r);
  g.beginFill(color, alpha);
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
  g.endFill();
}

function drawHexStroke(g, cx, cy, r){
  const p = hexCorners(cx, cy, r);
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
}

/* ===== UTILITIES ===== */
export function neighbors(idx){
  const n = [];
  for (let i = 0; i < state.edges.length; i++){
    if (state.edges[i][0] === idx) n.push(state.edges[i][1]);
    if (state.edges[i][1] === idx) n.push(state.edges[i][0]);
  }
  return n;
}

function ownerColor(o, hi){
  if (o === OWNER.PLAYER) return hi ? COLORS.playerHi : COLORS.player;
  if (o === OWNER.AI)     return hi ? COLORS.aiHi     : COLORS.ai;
  return hi ? COLORS.noneHi : COLORS.none;
}

function ownerKey(o){
  if (o === OWNER.PLAYER) return 'player';
  if (o === OWNER.AI)     return 'ai';
  return 'none';
}

/* ===== SCENE BUILD ===== */
export function buildScene(){
  layers.hexBg.removeChildren();
  layers.lines.removeChildren();
  layers.dots.removeChildren();
  dotGfxList.length = 0;
  dotTextList.length = 0;
  dotTerrList.length = 0;
  lineGfxList.length = 0;
  hexBgList.length = 0;

  /* hex terrain tiles */
  for (let i = 0; i < state.dots.length; i++){
    const d = state.dots[i];
    const t = TERRAIN[d.terrain];
    const tPaths = TEXTURE_PATHS[d.terrain];

    const wrapper = new PIXI.Container();
    wrapper.x = d.x; wrapper.y = d.y;

    const inner = new PIXI.Container();

    const groundTex = PIXI.Texture.from(tPaths[0]);
    const groundSpr = new PIXI.Sprite(groundTex);
    groundSpr.anchor.set(0.5);
    groundSpr.width = 160; groundSpr.height = 160;
    inner.addChild(groundSpr);

    if (tPaths.length > 1){
      const ovTex = PIXI.Texture.from(tPaths[1]);
      if (d.terrain === 'forest'){
        let seed = (i * 2654435761) >>> 0;
        const rnd = function(){
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return (seed & 0xffff) / 0xffff;
        };
        const count = 2 + Math.floor(rnd() * 2);
        const slots = [[-28,-18],[28,-18],[-28,22],[28,22],[0,-4]];
        for (let s = slots.length - 1; s > 0; s--){
          const j = Math.floor(rnd() * (s + 1));
          const tmp = slots[s]; slots[s] = slots[j]; slots[j] = tmp;
        }
        for (let ti = 0; ti < count; ti++){
          const treeSpr = new PIXI.Sprite(ovTex);
          treeSpr.anchor.set(0.5, 0.85);
          treeSpr.scale.set(0.9 + rnd() * 0.2);
          treeSpr.x = slots[ti][0] + (rnd() * 6 - 3);
          treeSpr.y = slots[ti][1] + (rnd() * 6 - 3);
          inner.addChild(treeSpr);
        }
      } else {
        const ovSpr = new PIXI.Sprite(ovTex);
        ovSpr.anchor.set(0.5);
        ovSpr.scale.set(2.5);
        inner.addChild(ovSpr);
      }
    }

    const tintGfx = new PIXI.Graphics();
    inner.addChild(tintGfx);

    const maskGfx = new PIXI.Graphics();
    drawHexFill(maskGfx, 0, 0, 74, 0xffffff, 1.0);
    inner.addChild(maskGfx);
    inner.mask = maskGfx;

    wrapper.addChild(inner);

    const strokeGfx = new PIXI.Graphics();
    strokeGfx.lineStyle(2, t.fill, 0.4);
    drawHexStroke(strokeGfx, 0, 0, 74);
    wrapper.addChild(strokeGfx);

    layers.hexBg.addChild(wrapper);
    hexBgList.push({ container: wrapper, tint: tintGfx, dotIdx: i });
  }

  /* edge lines */
  for (let i = 0; i < state.edges.length; i++){
    const g = new PIXI.Graphics();
    layers.lines.addChild(g);
    lineGfxList.push({ gfx: g, a: state.edges[i][0], b: state.edges[i][1] });
  }

  /* dot containers */
  for (let i = 0; i < state.dots.length; i++){
    const ctr = new PIXI.Container();
    ctr.x = state.dots[i].x; ctr.y = state.dots[i].y;
    ctr.eventMode = 'static';
    ctr.cursor = 'pointer';
    ctr.hitArea = new PIXI.Circle(0, 0, 60);

    const circ = new PIXI.Graphics();
    ctr.addChild(circ);

    /* up to 8 unit sprites; each can be a warrior or archer texture */
    const unitSprites = [];
    const unitGroup = new PIXI.Container();
    unitGroup.y = -6;
    for (let u = 0; u < 8; u++){
      const us = new PIXI.Sprite(PIXI.Texture.from(WARRIOR_PATHS.none));
      us.anchor.set(0.5);
      us.scale.set(0.78);
      us.visible = false;
      unitGroup.addChild(us);
      unitSprites.push(us);
    }
    ctr.addChild(unitGroup);

    const castleSpr = new PIXI.Sprite(PIXI.Texture.from(CASTLE_PATHS.player));
    castleSpr.anchor.set(0.5);
    castleSpr.scale.set(2.0);
    castleSpr.y = -4;
    castleSpr.visible = false;
    ctr.addChild(castleSpr);

    /* troop count badge */
    const badge = new PIXI.Graphics();
    badge.beginFill(0x000000, 0.6);
    badge.drawRoundedRect(-22, -9, 44, 18, 4);
    badge.endFill();
    badge.y = 40;
    ctr.addChild(badge);

    const txt = new PIXI.Text('0', {
      fontFamily: 'Orbitron, monospace', fontSize: 13,
      fontWeight: '700', fill: 0xffffff, align: 'center'
    });
    txt.anchor.set(0.5);
    txt.y = 40;
    ctr.addChild(txt);

    const tl = new PIXI.Text('', {
      fontFamily: 'Rajdhani, sans-serif', fontSize: 11,
      fontWeight: '600', fill: 0x6a6e80, align: 'center'
    });
    tl.anchor.set(0.5, 0);
    tl.y = 52;
    ctr.addChild(tl);

    ctr.on('pointerdown', (function(idx){
      return function(){ if (onDotClickFn) onDotClickFn(idx); };
    })(i));

    layers.dots.addChild(ctr);
    dotGfxList.push({
      container: ctr, circle: circ,
      unitSprites: unitSprites,
      castleSpr: castleSpr, badge: badge
    });
    dotTextList.push(txt);
    dotTerrList.push(tl);
  }
}

export function renderAll(){
  const nbrs = state.selectedDot >= 0 ? neighbors(state.selectedDot) : [];

  /* edge lines */
  for (let li = 0; li < lineGfxList.length; li++){
    const ln = lineGfxList[li];
    const da = state.dots[ln.a];
    const db = state.dots[ln.b];
    ln.gfx.clear();
    const hi = state.selectedDot >= 0 &&
      ((ln.a === state.selectedDot && nbrs.indexOf(ln.b) >= 0) ||
       (ln.b === state.selectedDot && nbrs.indexOf(ln.a) >= 0));
    ln.gfx.lineStyle(hi ? 3 : 1.5, hi ? COLORS.lineHi : COLORS.line, hi ? 0.65 : 0.28);
    ln.gfx.moveTo(da.x, da.y);
    ln.gfx.lineTo(db.x, db.y);
  }

  /* hex tints */
  for (let h = 0; h < hexBgList.length; h++){
    const hb = hexBgList[h];
    const hd = state.dots[hb.dotIdx];
    hb.tint.clear();
    if (hd.owner !== OWNER.NONE){
      drawHexFill(hb.tint, 0, 0, 74, ownerColor(hd.owner, false), 0.18);
    }
  }

  /* dots */
  for (let i = 0; i < state.dots.length; i++){
    const d = state.dots[i];
    const dg = dotGfxList[i];
    const circ = dg.circle;
    const isSel = (i === state.selectedDot);
    const isNbr = (nbrs.indexOf(i) >= 0);
    const t = TERRAIN[d.terrain];

    circ.clear();

    if (isSel){
      drawHexFill(circ, 0, 0, 68, COLORS.select, 0.12);
      circ.lineStyle(3, COLORS.select, 0.8);
      drawHexStroke(circ, 0, 0, 72);
    } else if (isNbr){
      circ.lineStyle(2, ownerColor(d.owner, true), 0.5);
      drawHexStroke(circ, 0, 0, 72);
    }

    /* build mode highlight */
    if (state.buildMode && d.owner === OWNER.PLAYER && unitTotal(d) >= CASTLE_REQUIRED && !d.structure){
      circ.lineStyle(3, 0xffd866, 0.9);
      drawHexStroke(circ, 0, 0, 68);
    }

    /* castle vs unit display */
    if (d.structure === 'castle'){
      dg.castleSpr.texture = PIXI.Texture.from(CASTLE_PATHS[ownerKey(d.owner)]);
      dg.castleSpr.visible = true;
      dg.castleSpr.scale.set(isSel ? 2.3 : 2.0);
      for (let u = 0; u < dg.unitSprites.length; u++){
        dg.unitSprites[u].visible = false;
      }
    } else {
      dg.castleSpr.visible = false;

      const oKey = ownerKey(d.owner);
      const total = unitTotal(d);
      /* one sprite per ~5 units, capped at 8 slots */
      const showCount = total === 0 ? 0 : Math.max(1, Math.min(8, Math.ceil(total / 5)));
      const layout = showCount > 0 ? UNIT_LAYOUT[showCount - 1] : null;

      /* split slots between archers and warriors based on ratio */
      let archerSlots = 0;
      if (showCount > 0 && total > 0){
        archerSlots = Math.round(showCount * (d.units.archer / total));
        if (d.units.archer > 0 && archerSlots === 0) archerSlots = 1;
        if (archerSlots > showCount) archerSlots = showCount;
      }

      for (let u = 0; u < dg.unitSprites.length; u++){
        const us = dg.unitSprites[u];
        if (u < showCount){
          us.visible = true;
          const isArcher = u < archerSlots;
          const tex = isArcher ? ARCHER_PATHS[oKey] : WARRIOR_PATHS[oKey];
          us.texture = PIXI.Texture.from(tex);
          us.x = layout[u][0];
          us.y = layout[u][1];
          us.scale.set(isSel ? 0.91 : 0.78);
        } else {
          us.visible = false;
        }
      }
    }

    /* badge text: "Wx Ay" or just total if no archers */
    const txt = dotTextList[i];
    const total = unitTotal(d);
    const showText = total > 0 || d.owner !== OWNER.NONE;
    txt.visible = showText;
    if (dg.badge) dg.badge.visible = showText;
    if (d.units.archer > 0){
      txt.text = d.units.warrior + 'W ' + d.units.archer + 'A';
    } else {
      txt.text = String(d.units.warrior);
    }
    if (d.owner === OWNER.PLAYER)      txt.style.fill = 0x29a8ff;
    else if (d.owner === OWNER.AI)     txt.style.fill = 0xff2a2a;
    else                                txt.style.fill = 0xf0f0f0;
    txt.style.stroke = 0x000000;
    txt.style.strokeThickness = 3;
    txt.style.fontSize = isSel ? 14 : 12;

    /* terrain label */
    const tl = dotTerrList[i];
    if (d.terrain !== 'plains' || d.structure === 'castle'){
      tl.text = d.structure === 'castle' ? 'Castle' : t.name;
      tl.style.fill = d.structure === 'castle' ? 0xaa8833 : t.fill;
      tl.visible = true;
    } else {
      tl.visible = false;
    }
  }
}
