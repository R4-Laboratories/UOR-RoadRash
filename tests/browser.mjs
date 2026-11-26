import {chromium} from 'playwright';
import {PeerServer} from 'peer';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
const publicUrl=process.env.GAME_URL;
const root=resolve('.'),prefix='/UOR-RoadRash/',errors=[];
const mime={'.wasm':'application/wasm','.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf'};
const site=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,'http://localhost').pathname;
    assert.ok(path.startsWith(prefix));const file=resolve(root,path.slice(prefix.length)||'index.html');assert.ok(file.startsWith(root+sep));
    res.setHeader('content-type',mime[extname(file)]??'application/octet-stream');res.end(await readFile(file));
  }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>site.listen(0,'127.0.0.1',r));
let signal;
let signalingApp;
if(!publicUrl)await new Promise(r=>{signalingApp=PeerServer({port:0,host:'127.0.0.1',path:'/race'},server=>{signal=server;r();});});
if(process.env.NET_DEBUG)for(const ev of ['connection','disconnect','message'])signalingApp?.on(ev,(client,m)=>console.log(ev,client?.getId?.(),m?.type));
const url=publicUrl||'http://127.0.0.1:'+site.address().port+prefix+'?signal='+encodeURIComponent('http://127.0.0.1:'+signal.address().port+'/race');
const path=process.env.CHROMIUM_PATH;
const browser=await chromium.launch({executablePath:path,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']});
try{
  const [a,b]=await Promise.all([browser.newPage({viewport:{width:660,height:440}}),browser.newPage({viewport:{width:660,height:440}})]);
  for(const p of [a,b]){p.on('pageerror',e=>errors.push(e.message));if(process.env.NET_DEBUG)p.on('console',m=>console.log(m.type(),m.text()));p.setDefaultTimeout(30000);}
  await a.goto(url);await a.getByRole('button',{name:/Controls/}).click();await a.getByRole('heading',{name:'Control guide'}).waitFor();await a.keyboard.press('Escape');
  await a.getByRole('button',{name:'Multiplayer',exact:true}).click();
  await a.locator('#rider-name').fill('Mesa');await a.getByRole('button',{name:/Create room/}).click();
  await a.locator('.code').waitFor();const code=(await a.locator('.code').textContent()).trim();
  const invite=new URL(url);invite.searchParams.set('room',code);await b.goto(invite.href);assert.equal(await b.locator('#room-code').inputValue(),code);
  await b.locator('#rider-name').fill('Breaker');await b.getByRole('button',{name:'Join room'}).click();
  try{await a.getByText('Breaker · Vector 600').waitFor();}catch(e){console.error(await a.locator('body').innerText(),await b.locator('body').innerText());throw e;}await b.getByText('Mesa · Vector 600').waitFor();
  await a.getByRole('button',{name:'Start race'}).click();await b.locator('#track').waitFor();
  await b.keyboard.down('w');await b.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>12);
  assert.equal(Number(await a.locator('#speed').textContent()),0);
  await b.keyboard.up('w');await a.keyboard.down('w');await a.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>12);await a.keyboard.up('w');
  await a.locator('#exit-race').click();await a.getByRole('button',{name:'Leave race'}).click();
  await b.getByRole('heading',{name:'Room closed'}).waitFor();assert.deepEqual(errors,[]);
  console.log('Two independent Chromium sessions joined by invite, raced over WebRTC, applied separate controls and observed host departure.');
}finally{await browser.close();await new Promise(r=>site.close(r));signal?.close();}
// PeerServer retains its heartbeat timer after the HTTP listener closes.
process.exit(0);
