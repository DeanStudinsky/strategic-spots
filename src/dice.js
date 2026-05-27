/* 3D dice roller using p5 (loaded globally from CDN). */

let diceP5Instance = null;
let elDiceOverlay, elDiceLabel, elDiceResult, elDiceCanvas;

function createDiceSketch(p){
  let dice, font;
  let degreesX = 0, degreesY = 0, degreesZ = 0;
  let rateXRoll = 0, rateYRoll = 0, rateZRoll = 0;
  let diceFaceValue = 0;
  const loc = { x: 0, y: 0 };
  const vel = { x: 0, y: 0 };
  let onRollComplete = null;
  let rolling = false;
  let ready = false;
  let fastMode = false;

  const dicearray = [
    ["0,0,0",1],["0,0,90",1],["0,0,180",1],["0,0,270",1],
    ["180,180,0",1],["180,180,90",1],["180,180,180",1],["180,180,270",1],
    ["0,90,90",2],["0,270,270",2],["90,0,0",2],["90,90,0",2],
    ["90,180,0",2],["90,270,0",2],["180,90,270",2],["180,270,90",2],
    ["270,90,180",2],["270,0,180",2],["270,180,180",2],["270,270,180",2],
    ["0,90,0",3],["0,270,180",3],["90,0,270",3],["90,270,270",3],
    ["90,180,270",3],["90,90,270",3],["180,90,180",3],["180,270,0",3],
    ["270,90,90",3],["270,0,90",3],["270,180,90",3],["270,270,90",3],
    ["0,90,180",4],["0,270,0",4],["90,0,90",4],["90,90,90",4],
    ["90,180,90",4],["90,270,90",4],["180,90,0",4],["180,270,180",4],
    ["270,90,270",4],["270,180,270",4],["270,270,270",4],["270,0,270",4],
    ["0,90,270",5],["0,270,90",5],["90,0,180",5],["90,90,180",5],
    ["90,180,180",5],["90,270,180",5],["180,90,90",5],["180,270,270",5],
    ["270,0,0",5],["270,90,0",5],["270,180,0",5],["270,270,0",5],
    ["0,180,0",6],["0,180,90",6],["0,180,180",6],["0,180,270",6],
    ["180,0,0",6],["180,0,90",6],["180,0,180",6],["180,0,270",6]
  ];

  p.preload = function(){
    dice = p.loadModel('/p5js-diceroller-master/src/assets/chessex_d6.stl', true);
    font = p.loadFont('/p5js-diceroller-master/src/assets/Roboto-Regular.ttf');
  };

  p.setup = function(){
    p.createCanvas(240, 240, p.WEBGL);
    p.angleMode(p.DEGREES);
    p.textFont(font);
    p.textSize(24);
    ready = true;
    p.noLoop();
  };

  p.draw = function(){
    p.background(14, 16, 25);
    p.pointLight(255, 255, 255, -200, -200, 150);
    p.pointLight(255, 255, 255,  200,  200, 100);
    p.ambientLight(100, 100, 100);

    degreesX += rateXRoll; if (degreesX > 360) degreesX -= 360;
    degreesY += rateYRoll; if (degreesY > 360) degreesY -= 360;
    degreesZ += rateZRoll; if (degreesZ > 360) degreesZ -= 360;

    if (vel.x !== 0 && vel.y !== 0){
      const decay = fastMode ? 0.955 : 0.989;
      const stopAt = fastMode ? 2.5 : 1.5;
      vel.x *= decay; vel.y *= decay;
      rateXRoll *= decay; rateYRoll *= decay; rateZRoll *= decay;

      if (Math.abs(vel.x) < stopAt || Math.abs(vel.y) < stopAt){
        vel.x = 0; vel.y = 0;
        rateXRoll = 0; rateYRoll = 0; rateZRoll = 0;
        snapToFace();
      }

      const bound = 70;
      if (loc.x < -bound){ vel.x *= -1; loc.x = -bound; }
      if (loc.x >  bound){ vel.x *= -1; loc.x =  bound; }
      if (loc.y < -bound){ vel.y *= -1; loc.y = -bound; }
      if (loc.y >  bound){ vel.y *= -1; loc.y =  bound; }
    }
    loc.x += vel.x; loc.y += vel.y;

    p.push();
    p.translate(loc.x, loc.y, 0);
    p.rotateX(degreesX); p.rotateY(degreesY); p.rotateZ(degreesZ);
    p.ambientMaterial(250);
    p.noStroke();
    p.scale(0.35);
    p.model(dice);
    p.pop();

    if (!rolling && diceFaceValue > 0){
      p.fill(255, 216, 102);
      p.noStroke();
      p.textAlign(p.CENTER, p.CENTER);
      p.textSize(28);
      p.text(diceFaceValue, 0, -90);
    }
  };

  function snapToFace(){
    const axes = [degreesX, degreesY, degreesZ];
    const snapped = [];
    for (let a = 0; a < 3; a++){
      const v = Math.abs(axes[a]);
      const stops = [0, 90, 180, 270, 360];
      let best = 0, bestD = 999;
      for (let s = 0; s < stops.length; s++){
        const dd = Math.abs(stops[s] - v);
        if (dd < bestD){ bestD = dd; best = stops[s]; }
      }
      snapped.push(best >= 360 ? 0 : best);
    }
    degreesX = snapped[0]; degreesY = snapped[1]; degreesZ = snapped[2];
    const key = snapped[0] + "," + snapped[1] + "," + snapped[2];
    diceFaceValue = 0;
    for (let i = 0; i < dicearray.length; i++){
      if (dicearray[i][0] === key){ diceFaceValue = dicearray[i][1]; break; }
    }
    if (diceFaceValue === 0) diceFaceValue = Math.floor(Math.random() * 6) + 1;
    rolling = false;
    if (onRollComplete){
      const cb = onRollComplete;
      onRollComplete = null;
      setTimeout(function(){ cb(diceFaceValue); }, 500);
    }
  }

  p.rollDice = function(callback){
    if (!ready){
      setTimeout(function(){ p.rollDice(callback); }, 100);
      return;
    }
    onRollComplete = callback;
    rolling = true;
    fastMode = false;
    diceFaceValue = 0;
    loc.x = 0; loc.y = 0;
    rateXRoll = 8 + Math.random() * 6;
    rateYRoll = 8 + Math.random() * 6;
    rateZRoll = 2 + Math.random() * 3;
    vel.x = (2 + Math.random() * 3) * 2;
    vel.y = (2 + Math.random() * 3) * 2;
    p.loop();
  };

  p.skipRoll = function(){ if (rolling) fastMode = true; };
  p.isRolling = function(){ return rolling; };
}

export function initDiceUI(els){
  elDiceOverlay = els.overlay;
  elDiceLabel   = els.label;
  elDiceResult  = els.result;
  elDiceCanvas  = els.canvas;
}

function ensureDiceInstance(){
  if (!diceP5Instance){
    diceP5Instance = new p5(createDiceSketch, elDiceCanvas);
  }
}

export function show3DDiceRoll(label, callback){
  ensureDiceInstance();
  elDiceLabel.innerHTML = label + ' &nbsp;<span style="opacity:0.5;font-size:9px">SPACE TO SKIP</span>';
  elDiceResult.textContent = '';
  elDiceOverlay.classList.add('show');
  diceP5Instance.rollDice(function(val){ callback(val); });
}

export function hide3DDice(){
  elDiceOverlay.classList.remove('show');
  if (diceP5Instance) diceP5Instance.noLoop();
}

export function resetDiceInstance(){
  if (diceP5Instance){ diceP5Instance.remove(); diceP5Instance = null; }
}

export function diceIsRolling(){
  return diceP5Instance && diceP5Instance.isRolling && diceP5Instance.isRolling();
}

export function skipDiceRoll(){
  if (diceP5Instance) diceP5Instance.skipRoll();
}
