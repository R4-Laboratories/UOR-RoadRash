import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadArchive} from 'prism-code';
import {newRace,step,ROUTES,flags,traffic,order} from '../src/race.mjs';
import {storeColors,unpackColors} from '../src/hardware.mjs';
const bytes=await readFile('app.holo'),app=await loadArchive(bytes),encoder=new TextEncoder(),decoder=new TextDecoder();
const decide=async q=>decoder.decode(await app.dispatch(encoder.encode(q)));
const verdicts=await Promise.all(['open intact','open wrecked','crossed intact','crossed wrecked'].map(decide));
test('portable game carries the Verdant prism, renderer and hardware plus its own race guest',async()=>{
  assert.deepEqual(verdicts,['race','recover','finish','finish']);
  assert.equal(await decide('incorrect'),'invalid');
  for(const path of ['prism/verdant.holo','hardware/roadrash_hardware.wasm','cover.webp'])assert.deepEqual(Buffer.from(app.view.files.get(path)),await readFile('public/'+path));
  const nested=await loadArchive(app.view.files.get('prism/verdant.holo'));
  assert.match(decoder.decode(await nested.dispatch(encoder.encode('scene:lod:3'))),/^conformant:rank=3,/);
  assert.ok([...app.view.files.keys()].some(f=>f.includes('authority.worker')));
});
test('the eight AI riders finish distinct places on every course',()=>{
  for(const [id,route] of ROUTES.entries()){
    const race=newRace(id,[]);
    for(let i=0;i<60*260&&race.finished<8;i++)step(race,{},verdicts);
    assert.equal(race.finished,8,route.name);assert.deepEqual(order(race.riders).map(p=>p.finish),[1,2,3,4,5,6,7,8]);
  }
});
test('left contact, oncoming traffic, recovery and finish use the same race authority',()=>{
  const race=newRace(0,[{id:0},{id:1}]);race.countdown=0;
  const [p,q]=race.riders;Object.assign(p,{s:100,x:1,v:20});Object.assign(q,{s:100,x:-1,v:20});
  step(race,{0:flags.hitLeft},verdicts);assert.equal(q.hp,62);assert.equal(p.hits,1);
  const car=traffic(ROUTES[0],race.t).find(c=>c.dir===-1&&c.s>100);
  Object.assign(p,{s:car.s,x:car.x,v:30,copGap:5});
  step(race,{},verdicts);assert.equal(p.crashes,1);assert.equal(p.fines,30);assert.ok(p.down>4);
  for(let i=0;i<275;i++)step(race,{},verdicts);assert.equal(p.down,0);assert.equal(p.hp,100);
  p.s=ROUTES[0].length;p.hp=0;step(race,{},verdicts);assert.equal(p.finish,1);
});
test('vTensor extent and all three vRAM page representations reconstruct the exact GPU colors',async()=>{
  const hw=(await WebAssembly.instantiate(await readFile('public/hardware/roadrash_hardware.wasm'))).instance.exports;
  assert.equal(hw.color_span(0),0);assert.equal(hw.color_span(33),132);
  assert.equal(hw.color_page(20,7),-1);
  const count=1024*3+3,bytes=new Uint8Array(count*4);
  for(let i=1024;i<count;i++){const v=i<2048?i%3:i;bytes.set([v%251,Math.floor(v/251),17,2],i*4);}
  const pages=storeColors(bytes,hw);assert.deepEqual(pages.map(p=>p.kind),[0,2,3,3]);
  const gpu=unpackColors(pages,count);
  for(let i=0;i<count;i++){
    assert.equal(gpu[i*3],Math.fround(bytes[i*4+3]+bytes[i*4]/256));
    assert.equal(gpu[i*3+1],Math.fround(bytes[i*4+1]/255));
  }
});
