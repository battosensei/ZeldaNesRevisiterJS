"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const mainSource = fs.readFileSync(path.join(root, "main.js"), "utf8");
const mapsSource = fs.readFileSync(path.join(root, "mapsFileEdited.js"), "utf8");
const dungeonsSource = fs.readFileSync(path.join(root, "dungeons.js"), "utf8");

function boot() {
  const callbacks = [];
  const storage = new Map();
  const drawing = { drawImage(){}, fillRect(){}, fillText(){}, clearRect(){},
    beginPath(){}, arc(){}, closePath(){}, stroke(){}, fill(){}, save(){}, restore(){}, moveTo(){}, lineTo(){},
    translate(){}, scale(){}, moveTo(){}, lineTo(){} };
  class MockAudio {
    constructor(source) { this.src = source || ""; this.loop = false; this.currentTime = 0; }
    play() { return Promise.resolve(); }
    pause() {}
  }
  class MockImage { constructor() { this.src = ""; this.complete = true; } }
  const fakeDocument = {
    body: { style: {} },
    getElementById(id) {
      assert.equal(id, "myCanvas");
      return { width: 256, height: 240, getContext: () => drawing };
    },
    addEventListener(){},
  };
  const context = vm.createContext({
    document: fakeDocument,
    Image: MockImage,
    Audio: MockAudio,
    console,
    Math,
    setTimeout(callback) { callbacks.push(callback); },
    requestAnimationFrame(callback) { callback(); },
    localStorage: { setItem(key,v) {storage.set(key,v);},
      getItem(key) {return storage.get(key) ?? null;},
      removeItem(key) {storage.delete(key);} }
  });
  vm.runInContext(mapsSource, context, {filename: "mapsFileEdited.js", timeout: 2500});
  vm.runInContext(dungeonsSource, context, {filename: "dungeons.js", timeout: 2500});
  vm.runInContext(mainSource, context, {filename: "main.js", timeout: 2500});
  return { context, callbacks, storage, run(expression) {
    return vm.runInContext(expression, context, {timeout: 2500});
  }, frame() {
    const f = callbacks.shift();
    assert.equal(typeof f, "function");
    f();
  }};
}

test("all declared map screens are rectangular and game starts at a valid map", () => {
  const game = boot();
  const info = game.run("({count: maps.length, valid: maps.every(bundle => bundle && bundle.map.length === 15 && bundle.map.every(row => row.length === 16)), start: currentMap})");
  assert.equal(info.count, 184);
  assert.equal(info.valid, true);
  assert.equal(info.start, 119);
});

test("every referenced audio asset exists with exact Linux case", () => {
  const referenced = [...mainSource.matchAll(/["']\.\/sounds\/([^"']+)["']/g)].map(m => m[1]);
  assert.ok(referenced.length > 5);
  for (const sound of referenced)
    assert.ok(fs.existsSync(path.join(root, "sounds", sound)), "Missing audio: " + sound);
});

test("startup key starts the game without opening inventory, and a frame renders", () => {
  const game = boot();
  game.frame();
  assert.equal(game.run("hasGameStarted"), false);
  game.run("keyDownHandler({code:'Enter',repeat:false,preventDefault(){}})");
  assert.equal(game.run("hasGameStarted"), true);
  assert.equal(game.run("needInventoryScreen"), false);
  game.frame();
});

test("pause/inventory toggles and save/load restores map, health and inventory", () => {
  const game = boot();
  game.run("keyDownHandler({code:'Enter',repeat:false,preventDefault(){}})");
  game.run("keyDownHandler({code:'Enter',repeat:false,preventDefault(){}})");
  assert.equal(game.run("needInventoryScreen"), true);
  game.run("keyDownHandler({code:'Enter',repeat:false,preventDefault(){}})");
  assert.equal(game.run("returnToGame"), true);
  game.run("needInventoryScreen=false;returnToGame=false;linkX=111;linkY=144;rupeeAmount=72;currentLinkHearts=6.5;hasSword=true;swordEquipped=1;saveGame()");
  assert.ok(game.storage.has("zelda-js-save-v1"));
  game.run("linkX=5;rupeeAmount=0;currentLinkHearts=1;hasSword=false;loadGame()");
  assert.equal(game.run("linkX"), 111);
  assert.equal(game.run("rupeeAmount"), 72);
  assert.equal(game.run("currentLinkHearts"), 6.5);
  assert.equal(game.run("hasSword"), true);
});

test("item rendering cannot give away items or let player buy without rupees", () => {
  const game = boot();
  game.run("hasGameStarted=true;currentMap=129;gameMap=maps[129].map;gameObjects=maps[129].gameobjects;rupeeAmount=0");
  assert.equal(game.run("inventoryItems[3]"), null);
  const before = game.run("gameObjects.filter(o=>o.isPickUpItem && o.pickUpItemNum===3).length");
  assert.ok(before >= 1);
  game.run("drawGameObjects()");
  assert.equal(game.run("inventoryItems[3]"), null);
  assert.equal(game.run("gameObjects.filter(o=>o.isPickUpItem && o.pickUpItemNum===3).length"), before);
  game.run("const candle = gameObjects.find(o=>o.isPickUpItem && o.pickUpItemNum===3);gameObjectCollision(candle.x,candle.y,gameObjects,true,false,false,false,false)");
  assert.equal(game.run("inventoryItems[3]"), null);
  game.run("rupeeAmount=80;const purchasable = gameObjects.find(o=>o.isPickUpItem && o.pickUpItemNum===3);gameObjectCollision(purchasable.x,purchasable.y,gameObjects,true,false,false,false,false)");
  assert.ok(game.run("inventoryItems[3] !== null"));
  assert.equal(game.run("rupeeAmount"), 20);
});

test("pathfinding finishes on blocked maps and returns a path on open maps", () => {
  const game = boot();
  assert.equal(game.run("aStar(new Pos(0,0),new Pos(2,2),[[2,2,2],[2,9,2],[2,2,2]]).length"), 5);
  assert.equal(game.run("aStar(new Pos(0,0),new Pos(2,2),[[2,9,9],[9,9,9],[9,9,2]]).length"), 0);
  game.run("gameMap=[[9,9,9],[9,9,9],[9,9,9],[9,9,9],[9,9,9]];gameObjects=[new GameObject()];getNewCoordinates(4,1,0)");
  assert.equal(game.run("gameObjects[0].enemyPath.length"), 0);
});

test("death shows game-over and Enter starts a clean new game", () => {
  const game = boot();
  game.run("hasGameStarted=true;gameOver=true;currentLinkHearts=0");
  game.frame();
  game.run("keyDownHandler({code:'Enter',repeat:false,preventDefault(){}})");
  assert.equal(game.run("gameOver"), false);
  assert.equal(game.run("currentLinkHearts"), 14);
  assert.equal(game.run("currentMap"), 119);
  game.frame();
});

test("automatic overworld exits do not wrap between map rows", () => {
  const game = boot();
  game.run(`for(let j=0;j<128;j++){currentMap=j;gameMap=maps[j].map;gameObjects=maps[j].gameobjects;addMapGameObjects(gameMap,gameObjects)}`);
  assert.equal(game.run(`maps.slice(0,128).every((bundle,i) => bundle.gameobjects.filter(obj=>obj.isPortal && (obj.shiftsLeftRight || obj.shiftsUpDown)).every(obj => {
    if (!Number.isInteger(obj.newMap) || obj.newMap<0 || obj.newMap>=128) return false;
    if (obj.shiftsLeftRight) return Math.floor(i / 16) === Math.floor(obj.newMap / 16) && Math.abs(obj.newMap-i) === 1;
    return Math.abs(obj.newMap-i) === 16;
  }))`),true);
});



test("nine dungeon arcs provide rooms, doors, bosses and treasure", () => {
  const g=boot();
  assert.equal(g.run("DungeonSystem.dungeons.length"),9);
  assert.equal(g.run("DungeonSystem.dungeons.every(d=>d.rooms.length===6)"),true);
  assert.equal(g.run("DungeonSystem.dungeons.every(d=>maps[d.rooms[5]].gameobjects.some(o=>o.isDungeonBoss))"),true);
  assert.equal(g.run("DungeonSystem.dungeons.every(d=>maps[d.rooms[2]].gameobjects.some(o=>o.isDungeonKey))"),true);
  assert.equal(g.run("DungeonSystem.dungeons.every(d=>maps[d.rooms[4]].gameobjects.some(o=>o.isDungeonSwitch))"),true);
  assert.equal(g.run("maps.slice(0,130).some(m=>m.gameobjects.some(o=>o.isTriforceFragment))"),false);
});

test("a key, enemies and a switch gate the dungeon route", () => {
 const g=boot();
 g.run("hasGameStarted=true;hasSword=true");
 for(let k=0;k<9;k++){
   const result=g.run("(()=>{const d=DungeonSystem.dungeons["+k+"];const a=maps[d.rooms[1]].gameobjects;const p=a.find(o=>o.dungeonNeedsClear);"+
     "const blocked=!DungeonSystem.tryPortal(p,a,0,0,true).ok;"+
     "a.filter(o=>o.isEnemy).forEach(o=>o.health=0);"+
     "const cleared=DungeonSystem.tryPortal(p,a,0,0,true).ok;"+
     "const c=maps[d.rooms[3]].gameobjects;const gate=c.find(o=>o.dungeonLocked);"+
     "const locked=!DungeonSystem.tryPortal(gate,c,0,0,true).ok;"+
     "const key=DungeonSystem.pickup(maps[d.rooms[2]].gameobjects.find(o=>o.isDungeonKey),maps[d.rooms[2]].gameobjects);"+
     "const unlocked=DungeonSystem.tryPortal(gate,c,key.key,0,true).ok;"+
     "const e=maps[d.rooms[4]].gameobjects;const sw=e.find(o=>o.dungeonNeedsSwitch);"+
     "const switchLocked=!DungeonSystem.tryPortal(sw,e,0,0,true).ok;"+
     "DungeonSystem.pickup(e.find(o=>o.isDungeonSwitch),e);"+
     "const switchOpen=DungeonSystem.tryPortal(sw,e,0,0,true).ok;"+
     "return {blocked,cleared,locked,unlocked,switchLocked,switchOpen}})()");
   assert.ok(Object.values(result).every(Boolean),"dungeon "+(k+1));
 }
});

test("eight Triforce rewards require defeating bosses; ninth is Ganon", () => {
 const g=boot();
 g.run("hasGameStarted=true;hasSword=true");
 for(let k=0;k<8;k++){
   g.run("(()=>{const d=DungeonSystem.dungeons["+k+"];"+
     "currentMap=d.rooms[5];gameMap=maps[currentMap].map;gameObjects=maps[currentMap].gameobjects;"+
     "const b=gameObjects.find(o=>o.isDungeonBoss);gameObjects.splice(gameObjects.indexOf(b),1);"+
     "DungeonSystem.update(currentMap,gameObjects);"+
     "const f=gameObjects.find(o=>o.isTriforceFragment);"+
     "if(!f)throw Error('Missing reward');"+
     "gameObjectCollision(f.x,f.y,gameObjects,true,false,false,false,false)})()");
 }
 assert.equal(g.run("fragmentCount"),8);
 assert.equal(g.run("gameWon"),false);
 assert.equal(g.run("DungeonSystem.tryPortal(DungeonSystem.dungeons[8].entrance,maps[105].gameobjects,keyNum,fragmentCount,true).ok"),true);
 g.run("(()=>{const d=DungeonSystem.dungeons[8];"+
     "currentMap=d.rooms[5];gameMap=maps[currentMap].map;gameObjects=maps[currentMap].gameobjects;"+
     "const b=gameObjects.find(o=>o.isDungeonBoss);gameObjects.splice(gameObjects.indexOf(b),1);"+
     "DungeonSystem.update(currentMap,gameObjects);"+
     "const relic=gameObjects.find(o=>o.isDungeonRelic);"+
     "if(!relic)throw Error('Missing relic');"+
     "gameObjectCollision(relic.x,relic.y,gameObjects,true,false,false,false)})()");
 assert.equal(g.run("gameWon"),true);
 g.frame();
});

test("dungeon state survives saving and loading", () => {
 const g=boot();
 g.run("hasGameStarted=true;hasSword=true;"+
     "var d=DungeonSystem.dungeons[1];currentMap=d.rooms[2];"+
     "gameMap=maps[currentMap].map;gameObjects=maps[currentMap].gameobjects;"+
     "var k=gameObjects.find(o=>o.isDungeonKey);"+
     "gameObjectCollision(k.x,k.y,gameObjects,true,false,false,false,false);"+
     "saveGame()");
 assert.equal(g.run("DungeonSystem.state(1).keyCollected"),true);
 g.run("DungeonSystem.reset();loadGame()");
 assert.equal(g.run("DungeonSystem.state(1).keyCollected"),true);
 assert.equal(g.run("gameObjects.some(o=>o.isDungeonKey)"),false);
});


test("LYLINK save contains all gear but no adventure or Triforce progress", () => {
 const g=boot();
 g.run("startLylink()");
 const starter=g.run("({name:saveKey,hearts:currentLinkHearts,max:linkHearts,sword:hasSword,items:inventoryItems.filter(Boolean).length,rupees:rupeeAmount,keys:keyNum,bombs:bombNum,triforce:fragmentCount,defeated:DungeonSystem.dungeons.filter(d=>DungeonSystem.state(d.id).bossDefeated).length})");
 assert.equal(starter.name,"zelda-js-lylink-save-v1");
 assert.equal(starter.hearts,14);
 assert.equal(starter.max,14);
 assert.equal(starter.sword,true);
 assert.equal(starter.items,13);
 assert.equal(starter.rupees,999);
 assert.equal(starter.keys,9);
 assert.equal(starter.bombs,9);
 assert.equal(starter.triforce,0);
 assert.equal(starter.defeated,0);
 assert.equal(g.storage.has("zelda-js-save-v1"),false);
 assert.equal(g.storage.has("zelda-js-lylink-save-v1"),true);
 g.run("fragmentCount=2;saveGame();startLylink()");
 assert.equal(g.run("fragmentCount"),2);
});

test("virtual joystick supports precise diagonal motion and releases", () => {
  const source=fs.readFileSync(path.join(root,"controls.js"),"utf8");
  const listeners={};
  const sent=[];
  const js={
    style:{setProperty(){}}, setPointerCapture(){},classList:{add(){},remove(){}},
    addEventListener(name,fn){listeners[name]=fn;},
    getBoundingClientRect(){return {left:0,top:0,width:148,height:148};}
  };
  vm.runInNewContext(source,{
    document:{querySelectorAll(){return [];},querySelector(){return js;},getElementById(){return null;}},
    navigator:{getGamepads(){return [];}},
    window:{addEventListener(){}},
    requestAnimationFrame(){},
    keyDownHandler(e){sent.push("down:"+e.code);},
    keyUpHandler(e){sent.push("up:"+e.code);}
  });
  listeners.pointerdown({pointerId:1,clientX:128,clientY:25,preventDefault(){}});
  assert.ok(sent.includes("down:ArrowRight"));
  assert.ok(sent.includes("down:ArrowUp"));
  listeners.pointermove({pointerId:1,clientX:74,clientY:74,preventDefault(){}});
  assert.ok(sent.includes("up:ArrowRight"));
  assert.ok(sent.includes("up:ArrowUp"));
  listeners.pointerup({pointerId:1});
});

test("gamepad standard mapping dispatches press and release events", () => {
  const source = fs.readFileSync(path.join(root, "controls.js"), "utf8");
  const frames = [];
  const events = [];
  const pad = {id:"Test pad", connected:true, axes:[-0.7,0],
    buttons:Array.from({length:16}, (_, i) => ({pressed:i===0}))};
  const mockDoc = {
    querySelectorAll(){return [];},
    getElementById(){return {textContent:""};}
  };
  vm.runInNewContext(source, {
    document:mockDoc, navigator:{getGamepads(){return [pad]}},
    window:{addEventListener(){}},
    requestAnimationFrame(cb){frames.push(cb);},
    keyDownHandler(e){events.push("down:"+e.code);},
    keyUpHandler(e){events.push("up:"+e.code);}
  }, {timeout:2500});
  frames.shift()();
  assert.ok(events.includes("down:Space"));
  assert.ok(events.includes("down:ArrowLeft"));
  pad.buttons[0].pressed = false;
  pad.axes[0] = 0;
  frames.shift()();
  assert.ok(events.includes("up:Space"));
  assert.ok(events.includes("up:ArrowLeft"));
});
