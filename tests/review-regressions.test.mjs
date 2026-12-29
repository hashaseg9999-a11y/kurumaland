import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';
import test from 'node:test';

// Dependency-free tests execute the real TypeScript methods with synthetic DOM/audio.
function load(path, exported, extras = {}) {
  let code = stripTypeScriptTypes(readFileSync(new URL('../src/' + path, import.meta.url), 'utf8'), { mode: 'transform' });
  code = code.replace(/^import[\s\S]*?;\s*$/gm, '').replace(/export /g, '').replace(/import\.meta\.env\.DEV/g, 'false');
  const tasks = new Map(); let next = 1;
  const window = { requestAnimationFrame() { return 1; }, cancelAnimationFrame() {}, innerWidth: 1024, innerHeight: 768,
    setTimeout(fn) { const id=next++;tasks.set(id,fn);return id; }, clearTimeout(id) { tasks.delete(id); } };
  window.setInterval = window.setTimeout; window.clearInterval = window.clearTimeout;
  const sandbox = { window, console, URL, document: { baseURI: 'https://example.invalid/' }, ...extras };
  vm.runInNewContext(code + `\nglobalThis.result = ${exported};`, sandbox);
  return { value: sandbox.result, window, tasks };
}
const assets = { countFishIcon:'',creatureFishRed:'',creatureFishBlue:'',creatureFishYellow:'',creatureFishGreen:'',creatureFishPink:'',creatureFishPurple:'',fishTouchIcon:'' };
const element = () => ({style:{transform:'translate(20px, 30px)'},classList:{add(){},remove(){}},getBoundingClientRect:()=>({left:0,top:0,width:88,height:88})});

class FakeElement {
  style={};children=[];listeners=new Map();classList={add(){},remove(){}};
  append(...nodes){this.children.push(...nodes);} replaceChildren(...nodes){this.children=nodes;}
  setAttribute(){} addEventListener(type,fn){this.listeners.set(type,fn);}
}
function routerFixture(){
 const document={createElement:()=>new FakeElement()};
 const extras={document,getI18nText:()=>'',attachParallax:()=>()=>{},playSceneTransition(){},createSceneStage:()=>({root:new FakeElement(),stage:new FakeElement()}),
   bgRoad:'',carBlue:'',carGreen:'',carRed:'',garageBlue:'', installParentalGate:()=>()=>{},console:{error(){}}};
 const {value:Router,tasks}=load('core/router.ts','ActivityRouter',extras);
 const root=new FakeElement();
 const router=new Router({root,activities:[],speech:{getLanguage:()=> 'ja',speak(){}},sfx:{play(){}},getSettings:()=>({}),onTaskComplete(){}});
 return {router,tasks};
}
test('partial failed mounts are cleaned and their fallback cannot replace newer navigation',()=>{
 const {router,tasks}=routerFixture();let released=0;
 router.openActivity({mount(){throw Error('synthetic mount failure');},unmount(){released++;}});
 assert.equal(released,1);
 router.showMenu();
 assert.equal(tasks.size,0);
});

test('ball drag captures the listener stage and remount releases active input state',()=>{
 const {value:a}=load('activities/ballPool.ts','ballPoolActivity',{menuIcon:'',performance:{now:()=>100}});
 const captures=[];const root={setPointerCapture(){captures.push('root');},replaceChildren(){}};
 const stage={setPointerCapture(){captures.push('stage');}};
 a.root=root;a.context={notifyTaskComplete(){},sfx:{play(){},playScale(){}}};
 a.balls=[{x:100,y:100,r:40,vx:0,vy:0}];
 a.handlePointerDown({clientX:100,clientY:100,pointerId:1,currentTarget:stage,preventDefault(){}});
 assert.deepEqual(captures,['stage']);a.unmount();assert.equal(a.pointerId,null);assert.equal(a.draggedBall,null);
});

test('leaving during a signal drive cancels smoke and deferred entrance timers',()=>{
 const assets={bgRoad:'',carBlue:'',carGreen:'',carRed:'',carYellow:'',menuIcon:'',signalImage:''};
 const {value:a,tasks}=load('activities/signal.ts','signalActivity',assets);
 a.context={sfx:{play(){}},notifyTaskComplete(){}};
 a.root={clientWidth:1000,replaceChildren(){}};a.carImage={};
 a.carButton={classList:{add(){},remove(){}},getBoundingClientRect:()=>({left:30}),animate:()=>({cancel(){}})};
 a.startCar();assert.equal(tasks.size,1);a.unmount();assert.equal(tasks.size,0);
});

test('going home during yellow cancels the pending launch', () => {
 const assets = {bgRoad:'', carBlue:'', carGreen:'', carRed:'', carYellow:'', menuIcon:'', signalImage:'', getI18nText:key=>key};
 const {value:game, tasks} = load('activities/signal.ts', 'signalActivity', assets);
 game.context = {sfx:{play(){}}, speech:{getLanguage:()=>'en'}};
 game.signalButton = {setAttribute(){}};
 game.banner = {};
 game.handleSignalPointerDown({preventDefault(){}});
 assert.equal(game.state, 'yellow');
 assert.equal(tasks.size, 1);
 game.unmount();
 assert.equal(tasks.size, 0);
 assert.equal(game.isDriving, false);
});

test('signal lights and driving animation continue when the Thai voice is unavailable',()=>{
 const spoken=[];const errors=[];const synthesis={getVoices:()=>[{lang:'ja-JP'},{lang:'en-US'}],addEventListener(){},cancel(){},speak(u){spoken.push(u);}};
 const {value:VOCAB}=load('core/vocab.ts','VOCAB');
 const {value:createSpeechService}=load('core/speech.ts','createSpeechService',{VOCAB,window:{speechSynthesis:synthesis},SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},console:{error(e){errors.push(e);},warn(e){errors.push(e);}}});
 const speech=createSpeechService({langMode:'th'});speech.unlock();spoken.length=0;
 const assets={bgRoad:'',carBlue:'',carGreen:'',carRed:'',carYellow:'',menuIcon:'',signalImage:'',getI18nText:(key)=>key};
 const {value:a,tasks,window:clock}=load('activities/signal.ts','signalActivity',{...assets,VOCAB});
 const classes=[];const animations=[];let completed=0;
 const delays=[];
 const schedule=clock.setTimeout;
 clock.setTimeout=(fn,delay)=>{delays.push(delay);return schedule(fn);};
 a.context={speech,sfx:{play(){}},notifyTaskComplete(){completed++;}};
 a.root={clientWidth:1000,replaceChildren(){}};a.carImage={};a.banner={};
 a.signalButton={setAttribute(){},getBoundingClientRect:()=>({left:100,top:0,width:100,height:150})};
 a.carButton={style:{},offsetWidth:250,setAttribute(){},classList:{add(...values){classes.push(...values);},remove(){}},getBoundingClientRect:()=>({left:30}),animate(frames){animations.push(frames);return {cancel(){}};}};
 assert.doesNotThrow(()=>{a.handleSignalPointerDown({preventDefault(){}});a.handleSignalPointerDown({preventDefault(){}});});
 assert.equal(a.signalButton.className,'signal-activity__signal is-yellow');
 assert.deepEqual(delays,[350]);
 assert.equal(completed,0);
 const [timer,launch]=[...tasks.entries()][0];
 tasks.delete(timer);
 launch();
 assert.equal(spoken.length,0);assert.equal(errors.length,0);
 assert.equal(a.signalButton.className,'signal-activity__signal is-green');
 assert.equal(a.banner.className,'signal-activity__banner is-green');
 assert.equal(a.isDriving,true);assert.ok(classes.includes('is-driving'));
 assert.equal(animations.length,1);assert.ok(animations[0].at(-1).transform.includes('1090px'));
 assert.equal(completed,0);assert.equal(tasks.size,1);
 a.driveAnimation.onfinish();
 assert.equal(completed,1);assert.equal(tasks.size,1);
 a.unmount();assert.equal(tasks.size,0);
});

test('resizing the 3D world updates the camera projection',()=>{
 const {value:prototype}=load('three/world.ts','ThreeWorld.prototype');
 let updates=0;const world=Object.create(prototype);
 Object.assign(world,{disposed:false,contextLost:false,container:{clientWidth:800,clientHeight:600},renderer:{setSize(){}},camera:{updateProjectionMatrix(){updates++;}},applyCamera(){}});
 world.resizeToContainer();assert.equal(world.camera.aspect,4/3);assert.equal(updates,1);
});

for(const name of ['ColorGarageGame','BigSmallGame','PoolGame','LineUpGame'])test(name+' removes active drag listeners and pointer state on unmount',()=>{
 const file=name[0].toLowerCase()+name.slice(1);const listeners=new Map();
 const canvas={addEventListener:(t,f)=>listeners.set(t,f),removeEventListener:(t,f)=>{if(listeners.get(t)===f)listeners.delete(t);},hasPointerCapture:()=>false};
 const {value:Class}=load('three/games/'+file+'.ts',name,{CAR_COLORS:{},performance:{now:()=>1},releaseGameBase:(callbacks)=>{for(const f of callbacks)f();callbacks.length=0;}});
 const game=new Class();game.context={world:{renderer:{domElement:canvas}}};game.dragged={dragging:true};game.pointerId=8;
 game.attachMoveAndRelease();assert.equal(listeners.size,4);
 listeners.get('pointerup')({pointerId:99});assert.equal(game.pointerId,8);assert.equal(listeners.size,4);
 game.unmount();assert.equal(listeners.size,0);assert.equal(game.pointerId,null);assert.equal(game.dragged,null);assert.equal(game.moveAttached,false);
});

for(const [file,name,method] of [['bigSmall','bigSmallActivity','finishRound'],['colorGarage','colorGarageActivity','finishRound'],['trace','traceActivity','completeCourse']])test(file+' cancels deferred rounds when leaving',()=>{
 const source=readFileSync(new URL('../src/activities/'+file+'.ts',import.meta.url),'utf8');
 const assets=Object.fromEntries([...source.matchAll(/import (\w+) from ['"][^'"]+\.(?:svg|webp)['"]/g)].map(m=>[m[1],'']));
 const {value:a,tasks}=load('activities/'+file+'.ts',name,assets);
 a.context={notifyTaskComplete(){},sfx:{play(){}},speech:{speak(){}}};a.board={clientWidth:1000,clientHeight:600};a.carGroup={};a.updateCarPosition=()=>{};
 a[method]();assert.equal(tasks.size,1);a.unmount();assert.equal(tasks.size,0);
});

test('3D signal unmount clears previous driving and pending reset state',()=>{
 class Value{dispose(){}}
 const {value:Class}=load('three/games/signalGame.ts','SignalGame',{THREE:{PlaneGeometry:Value,Color:Value,Vector3:Value},releaseGameBase(){}});
 const a=new Class();a.isGo=true;a.distance=30;a.currentSpeed=6;a.resetAt=100;
 a.unmount();assert.equal(a.isGo,false);assert.equal(a.distance,0);assert.equal(a.resetAt,Infinity);assert.equal(a.currentSpeed,0);
});

// Structural CSS regression; real browser hit-testing is a separate QA gate.
test('the replay button opts back into pointer events inside the decorative ending screen',()=>{
 const css=readFileSync(new URL('../src/styles/main.css',import.meta.url),'utf8');
 const rule=css.match(/\.ending-play-again\s*\{([^}]+)\}/)[1];
 assert.match(rule,/pointer-events:\s*auto/);
});

test('navigation accepts the first touch after a swipe, never a swipe or a duplicate click', () => {
 const {value:onTap} = load('core/router.ts', 'onTap');
 const button = new EventTarget();
 Object.assign(button, {hidden:false, isConnected:true, classList:{add(){}, remove(){}}});
 const send = (type, x=10, detail=1) => button.dispatchEvent(Object.assign(new Event(type), {
   button:0, pointerId:1, isPrimary:true, clientX:x, clientY:40, detail,
 }));
 let count = 0;
 onTap(button, () => { count++; });
 send('pointerdown'); send('pointerup', 100); send('click');
 send('pointerdown'); send('pointercancel'); send('pointerup');
 assert.equal(count, 0);
 send('pointerdown'); send('pointerup', 17);
 assert.equal(count, 1);
 send('click');
 assert.equal(count, 1);
 send('click', 10, 0);
 assert.equal(count, 2);
});

// Exercise release paths with a real event type. Losing capture over a target
// must not count as a drop, even when the last pointermove was on the target.
function threeDragFixture(name) {
  const listeners = new Map();
  const canvas = {
    addEventListener(type, callback) { listeners.set(type, callback); },
    removeEventListener(type) { listeners.delete(type); },
  };
  const file = name[0].toLowerCase() + name.slice(1);
  const { value: Game, tasks } = load('three/games/' + file + '.ts', name, {
    CAR_COLORS: {}, performance: { now: () => 1 },
  });
  const game = new Game();
  const sounds = [];
  let done = 0;
  game.context = {
    world: { renderer: { domElement: canvas } },
    sfx: effect => sounds.push(effect), speak() {}, complete() { done++; },
  };
  function release(item, type = 'pointerup') {
    game.dragged = item;
    game.pointerId = 7;
    game.attachMoveAndRelease();
    listeners.get(type)({ type, pointerId: 7 });
    assert.equal(listeners.size, 0);
  }
  return { game, tasks, sounds, release, done: () => done };
}

function toyCar(color) {
  const group = {
    position: { set(x, y, z) { Object.assign(this, { x, y, z }); } },
    rotation: {}, scale: { setScalar(value) { this.value = value; } },
  };
  return { group, color };
}

test('3D garage cancellation and a wrong lane restore both coordinates without a reward', () => {
  const { game, sounds, release, done } = threeDragFixture('ColorGarageGame');
  const car = { ...toyCar('blue'), homeZ: 4.8 };
  game.cars = [car];
  for (const type of ['pointercancel', 'lostpointercapture', 'pointerup']) {
    car.group.position.set(type === 'pointerup' ? 4.5 : -1.5, 0, -5);
    release(car, type);
    assert.equal(car.group.position.x, -1.5);
    assert.equal(car.group.position.z, 4.8);
  }
  assert.equal(done(), 0);
  assert.deepEqual(sounds, ['softNo']);
  car.group.position.set(-1.5, 0, -5);
  release(car);
  assert.equal(done(), 1);
  assert.equal(car.parked, true);
});

test('3D train follows the chosen order and restores the first marker on replay', () => {
  const { game, release, tasks, done } = threeDragFixture('LineUpGame');
  const [red, blue, green] = ['red', 'blue', 'green'].map(toyCar);
  game.cars = [red, blue, green];
  game.locomotive = toyCar('yellow').group;
  game.guideGroup = toyCar('marker').group;
  const start = game.nextCouplingZ();
  green.group.position.set(0, 0, start);
  release(green, 'pointercancel');
  assert.equal(done(), 0);
  assert.equal(game.nextCouplingZ(), start);
  for (const car of [green, blue, red]) {
    car.group.position.set(0, 0, 4);
    release(car);
  }
  assert.equal(done(), 2);
  assert.deepEqual(game.cars.map(car => car.color), ['green', 'blue', 'red']);
  assert.equal(game.guideGroup.visible, false);
  assert.equal(tasks.size, 1);
  tasks.values().next().value();
  game.departureAt = -2000;
  game.update(0.05);
  assert.equal(done(), 3);
  assert.equal(game.guideGroup.visible, true);
  assert.equal(game.guideGroup.position.z, start);
});

test('3D size bays give eight cars eight places, then restore their original scales', () => {
  const { game, release, done } = threeDragFixture('BigSmallGame');
  game.cars = ['red', 'blue', 'yellow', 'green'].flatMap(color =>
    [true, false].map(big => ({ ...toyCar(color), big })));
  game.reset();
  const scales = game.cars.map(car => car.group.scale.value);
  for (const car of game.cars) {
    car.group.position.set(car.big ? -3.2 : 3.2, 0, -3.5);
    release(car);
  }
  assert.equal(done(), 8);
  const places = game.cars.map(({ group }) => group.position.x + '/' + group.position.z);
  assert.equal(new Set(places).size, 8);
  game.reset();
  assert.deepEqual(game.cars.map(car => car.group.scale.value), scales);
});

test('3D pool taps bounce once, cancelled throws do not bounce or earn a bonus', () => {
  const { game, release, done } = threeDragFixture('PoolGame');
  const ball = { velocity: { set(x, y, z) { this.y = y; }, length() { return this.y; } } };
  release(ball);
  assert.ok(ball.velocity.y > 0);
  game.dragDistance = 10;
  release(ball, 'pointercancel');
  assert.equal(ball.velocity.y, 0);
  assert.equal(done(), 1);
  assert.equal(game.bonusUntil, 0);
});

test('3D signal ignores repeat presses, including during yellow, and cancels on leave', () => {
  class Value { dispose() {} }
  const { value: Signal, tasks, window } = load('three/games/signalGame.ts', 'SignalGame', {
    THREE: { PlaneGeometry: Value, Color: Value, Vector3: Value },
    releaseGameBase() {}, performance: { now: () => 1 },
  });
  window.matchMedia = () => ({ matches: true });
  const schedule = window.setTimeout;
  window.setTimeout = (fn, delay) => {
    assert.equal(delay, 350);
    return schedule(fn);
  };
  const game = new Signal();
  const phases = [];
  game.context = { prompt() {}, speak() {} };
  game.setLight = light => phases.push(light);
  game.signalFlashColor.set = () => {};
  game.startSignal();
  game.startSignal();
  assert.equal(tasks.size, 1);
  assert.equal(game.isGo, false);
  const launch = tasks.values().next().value;
  tasks.clear();
  launch();
  game.startSignal();
  assert.deepEqual(phases, ['yellow', 'green']);
  assert.equal(game.isGo, true);
  game.unmount();
  game.context = { prompt() {} };
  game.startSignal();
  game.unmount();
  assert.equal(tasks.size, 0);
});

test('3D signal redraws on each change and only reports a car after it clears the crossing', () => {
  class Value { set() {} }
  let now = 0;
  const { value: Signal, window, tasks } = load('three/games/signalGame.ts', 'SignalGame', {
    THREE: { PlaneGeometry: Value, Color: Value, Vector3: Value },
    performance: { now: () => now },
  });
  window.matchMedia = () => ({ matches: true });
  const game = new Signal();
  const lamp = () => ({ material: { color: new Value() } });
  game.lamp = lamp();
  game.yellowLamp = lamp();
  game.greenLamp = lamp();
  game.spawnTireMarks = () => {};
  game.car = { position: {}, rotation: {}, visible: true, getWorldPosition() {} };
  let frames = 0;
  let done = 0;
  game.context = {
    world: { requestFrame() { frames++; }, setCameraPreset() {} },
    prompt() {}, sfx() {}, speak() {},
    complete() {
      assert.ok(game.car.position.z < -29);
      assert.equal(game.car.visible, false);
      done++;
    },
  };
  assert.equal(game.update(0.016), false);
  game.startSignal();
  assert.equal(frames, 1);
  assert.equal(game.update(0.016), false);
  now = 350;
  tasks.values().next().value();
  assert.equal(frames, 2);
  now += 1800;
  assert.equal(game.update(0.016), true);
  assert.equal(game.car.visible, true);
  assert.equal(done, 0);
  now += 200;
  game.update(0.016);
  game.update(0.016);
  assert.equal(done, 1);
  now += 700;
  assert.equal(game.update(0.016), false);
  assert.equal(frames, 3);
});

test('3D rendering coalesces requests and never raises resolution to relieve a slow frame rate', () => {
  let requests = 0;
  const { value: prototype } = load('three/world.ts', 'ThreeWorld.prototype', {
    requestAnimationFrame() { return ++requests; },
  });
  const world = Object.create(prototype);
  world.animationId = null;
  world.requestFrame();
  world.requestFrame();
  assert.equal(requests, 1);
  world.animationId = null;
  world.contextLost = true;
  world.requestFrame();
  assert.equal(requests, 1);
  world.contextLost = false;
  world.requestFrame();
  assert.equal(requests, 2);

  for (const initial of [1, 1.6]) {
    let ratio = initial;
    world.renderer = { getPixelRatio: () => ratio, setPixelRatio: value => { ratio = value; } };
    world.qualityStep = 0;
    world.qualitySampleFrames = 0;
    world.updateAdaptiveQuality(100);
    world.updateAdaptiveQuality(2400);
    assert.equal(ratio, Math.min(1.25, initial));
  }
});

test('tapping the selected 3D tab keeps progress and a different tab still opens', () => {
  const { value: Activity } = load('three/threeWorldActivity.ts', 'ThreeWorldActivity', {
    menuIcon: '', signal: '', garage: '', parking: '', pool: '', train: '',
  });
  const activity = new Activity();
  const events = [];
  const game = id => ({ id, mount: () => events.push('open ' + id), unmount: () => events.push('close ' + id) });
  const garage = game('color-garage');
  activity.world = { clearGameObjects() {} };
  activity.overlay = { querySelectorAll: () => [] };
  activity.contextServices = {};
  activity.openGame(garage);
  activity.openGame(garage);
  activity.openGame(game('signal'));
  assert.deepEqual(events, ['open color-garage', 'close color-garage', 'open signal']);
});
