import {ROUTES,BIKES,flags,clamp,newRace,order,prize} from './race.mjs';
import {boot} from './runtime.mjs';
import {makeWorld} from './world.mjs';
import {openRoom,roomCode,cleanName} from './network.mjs';
import {Motor} from './audio.mjs';

const $=id=>document.getElementById(id), panel=$('panel'),motor=new Motor();
const params=new URLSearchParams(location.search);
const readProfile=()=>{
  try{return JSON.parse(localStorage.getItem('uor.roadrash.v1'))||{};}catch{return {};}
};
const profile=readProfile();
let credits=Math.max(0,Number(profile.credits)||0);
const owned=new Set([0,...(Array.isArray(profile.owned)?profile.owned:[]).filter(i=>BIKES[i])]);
let bike=owned.has(profile.bike)?profile.bike:0,route=ROUTES[profile.route]?profile.route:0;
let mode='solo',stage='home',role='solo',room=null,code='',roster=[],player=0,mask=0,race=null;
let latest=null,previous=null,received=0,paused=false,claimed=false,roomReady=false,dialogKind='',startToken=0;
let kernel=null,draw=null,booting=null,authority=null,lastSnap=0,lastCount='',errorText='';
const keyBits={KeyW:1,ArrowUp:1,KeyS:2,ArrowDown:2,KeyA:4,ArrowLeft:4,KeyD:8,ArrowRight:8,KeyJ:16,KeyK:32,Space:64};
const held=new Map(),touches=new Map();
motor.on=profile.sound!==false;$('rider-name').value=cleanName(profile.name??'Rider');
function save(){try{localStorage.setItem('uor.roadrash.v1',JSON.stringify({credits,owned:[...owned],bike,route,name:cleanName($('rider-name').value),sound:motor.on}));}catch{/* Private browser storage is optional. */}}
function option(text,value){const el=new Option(text,String(value));return el;}
ROUTES.forEach((r,i)=>$('route').add(option(r.name,i)));
BIKES.forEach((b,i)=>$('bike').add(option(b.name,i)));
$('route').value=route;$('bike').value=bike;
function refresh(){
  const selected=Number($('bike').value),b=BIKES[selected],r=ROUTES[route];
  $('course-info').textContent=r.region+' / '+(r.length/1000).toFixed(1)+' km';
  $('bike-info').textContent=owned.has(selected)?Math.round(b.speed*3.6)+' km/h top speed':b.price+' credits to unlock';
  $('launch').firstChild.textContent=!owned.has(selected)?'Unlock bike ':mode==='solo'?'Race now ':'Create room ';
  $('solo').setAttribute('aria-pressed',mode==='solo');$('multi').setAttribute('aria-pressed',mode==='multi');
  $('online').hidden=$('connect-settings').hidden=mode!=='multi';$('bank').textContent=credits+' CR';$('sound').textContent=motor.on?'Sound on':'Sound off';$('sound').setAttribute('aria-pressed',motor.on);
}
function setMode(m){mode=m;$('status').textContent='';refresh();}
$('solo').onclick=()=>setMode('solo');$('multi').onclick=()=>setMode('multi');
$('route').onchange=()=>{route=Number($('route').value);save();refresh();};
$('bike').onchange=()=>{const selected=Number($('bike').value);if(owned.has(selected)){bike=selected;save();}refresh();};
$('sound').onclick=()=>{motor.on=!motor.on;save();refresh();};
$('rider-name').onchange=save;
function element(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function button(label,action,cls='secondary'){const e=element('button',label,cls);e.onclick=action;return e;}
function dialog(kind,kicker,title){
  dialogKind=kind;$('dialog-kicker').textContent=kicker;$('dialog-title').textContent=title;
  const body=$('dialog-body');body.replaceChildren();if(!panel.open)panel.showModal();return body;
}
function closePanel(){if(panel.open)panel.close();dialogKind='';}
function dismiss(){
  if(dialogKind==='lobby'||dialogKind==='error'||dialogKind==='results')return home();
  paused=false;authority?.postMessage({type:'pause',value:false});closePanel();
}
$('close-dialog').onclick=dismiss;panel.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
function guide(){
  const body=dialog('guide','Rider controls','Control guide'),dl=element('dl',undefined,'controls');
  for(const [name,key] of [['Throttle / brake','W / S or ↑ / ↓'],['Steer','A / D or ← / →'],['Strike left / right','J / K'],['Nitro','Hold Space + throttle'],['Race menu','Escape']])
    dl.append(element('dt',name),element('dd',key));
  body.append(dl,element('p','Get alongside a rival to land a hit. A wreck costs time. Podium finishes pay more credits for your next bike.'));
}
$('guide').onclick=guide;
async function ready(){
  if(!booting)booting=(async()=>{
    kernel=await boot();draw=await makeWorld($('track'),kernel.hw,kernel.profile);
  })().catch(e=>{booting=null;throw e;});
  await booting;
}
function resetInput(){held.clear();touches.clear();publishInput();}
function publishInput(){
  let next=0;for(const v of [...held.values(),...touches.values()])next|=v;
  if(next===mask)return;mask=next;authority?.postMessage({type:'input',id:player,mask});if(role==='guest')room?.input(mask);
}
window.addEventListener('keydown',e=>{
  if(stage!=='race')return;
  if(e.code==='Escape'&&!panel.open){e.preventDefault();raceMenu();return;}
  if(panel.open)return;
  if(keyBits[e.code]){e.preventDefault();held.set(e.code,keyBits[e.code]);publishInput();}
});
window.addEventListener('keyup',e=>{if(keyBits[e.code]){held.delete(e.code);publishInput();}});
window.addEventListener('blur',resetInput);
for(const el of document.querySelectorAll('[data-input]')){
  el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);touches.set(e.pointerId,Number(el.dataset.input));publishInput();};
  el.onlostpointercapture=e=>{touches.delete(e.pointerId);publishInput();};
}
function raceMenu(){
  if(stage!=='race'||dialogKind==='results')return;
  resetInput();paused=role==='solo';if(paused){motor.idle();authority?.postMessage({type:'pause',value:true});}
  const body=dialog('menu',role==='solo'?'Single race':'Multiplayer · clock running','Race menu');
  const actions=element('div',undefined,'dialog-actions');
  actions.append(button('Resume',dismiss,'primary'),button('Leave race',home));body.append(actions);
}
$('exit-race').onclick=raceMenu;
function home(){
  startToken++;const oldRoom=room;room=null;stage='home';role='solo';oldRoom?.close();
  authority?.terminate();authority=null;race=null;latest=previous=null;roomReady=false;resetInput();motor.idle();paused=false;claimed=false;
  document.body.classList.remove('racing');$('play').hidden=true;closePanel();$('status').textContent=errorText;errorText='';refresh();
}
function enter(state,id){
  race=state;latest=state;previous=null;player=id;mask=0;resetInput();lastSnap=0;claimed=false;lastCount='';paused=false;
  if(role!=='guest'){
    authority=new Worker(new URL('./authority.worker.mjs',import.meta.url),{type:'module'});
    authority.onmessage=({data})=>{
      if(stage!=='race')return;
      previous=latest;latest=race=data;received=performance.now();
      if(role==='host'&&received-lastSnap>=60){room?.snapshot(data);lastSnap=received;}
    };
    authority.postMessage({type:'start',race:state,decisions:kernel.decisions});
  }
  closePanel();stage='race';$('play').hidden=false;document.body.classList.add('racing');$('race-course').textContent=ROUTES[state.routeId].name;
}
function results(p){
  if(claimed)return;claimed=true;
  const reward=Math.max(0,prize(p.finish)-p.fines);credits+=reward;save();motor.idle();
  const body=dialog('results',ROUTES[race.routeId].name,'Finished '+p.finish+' / 8');
  body.append(element('p','Earned '+reward+' credits · '+p.hits+' hits · '+p.crashes+' wipeouts · '+p.fines+' CR fines'));
  for(const rider of order(race.riders)){
    const row=element('div',undefined,'result-row');
    row.append(element('span',rider.name+(rider.id===player?' · You':'')),element('span',rider.finish?'P'+rider.finish:'Racing'));body.append(row);
  }
  body.append(button(role==='host'?'End room & return':'Return to grid',home,'primary'));
}
function renderLobby(){
  if(stage!=='lobby')return;
  const body=dialog('lobby',role==='host'?'Host lobby':'Guest lobby',roomReady?'Starting grid':'Connecting…');
  body.append(element('p',roomReady?'Room code':'Connecting to the signaling service.'));
  if(!roomReady)return;
  body.append(element('div',code,'code'));
  const list=element('ol');for(const seat of roster)list.append(element('li',seat.name+' · '+BIKES[seat.bike].name));
  body.append(list,element('p',role==='host'?'Share the invite. Empty seats go to AI riders when you start.':'Waiting for the host to start the race.'));
  const bar=element('div',undefined,'dialog-actions');
  if(role==='host'){
    bar.append(button('Start race',()=>{
      const state=newRace(route,roster);room.start(state);enter(state,0);
    },'primary'));
    bar.append(button('Copy invite',async e=>{
      const link=new URL(location.href);link.searchParams.set('room',code);
      try{await navigator.clipboard.writeText(link.href);e.target.textContent='Copied';}catch{const field=element('input');field.value=link.href;body.append(field);field.select();}
    }));
  }
  body.append(bar);
}
function networkError(message){
  if(stage==='home'||dialogKind==='error')return;
  const ended=room;room=null;ended?.close();resetInput();paused=true;motor.idle();
  const body=dialog('error','Multiplayer','Room closed');body.append(element('p',message),button('Return to grid',home,'primary'));
}
async function launch(action){
  if(stage!=='home')return;
  const sel=Number($('bike').value);
  if(!owned.has(sel)){
    if(action==='join'||credits<BIKES[sel].price){$('status').textContent='Earn '+Math.max(0,BIKES[sel].price-credits)+' more credits or select an owned bike.';return;}
    credits-=BIKES[sel].price;owned.add(sel);bike=sel;save();refresh();$('status').textContent='Motorcycle unlocked.';return;
  }
  code=action==='join'?$('room-code').value.trim().toUpperCase():roomCode();
  if(action==='join'&&!/^[A-HJ-NP-Z2-9]{7}$/.test(code)){$('status').textContent='Enter the seven-character invite code.';return;}
  const token=++startToken;
  $('launch').disabled=$('join').disabled=true;$('status').textContent='Starting Verdant…';
  motor.start().catch(()=>{});
  try{
    await ready();if(token!==startToken)return;
    $('status').textContent='';
    if(action==='solo'){role='solo';enter(newRace(route,[{id:0,name:cleanName($('rider-name').value),bike}]),0);return;}
    role=action==='join'?'guest':'host';stage='lobby';roomReady=false;roster=[];renderLobby();
    room=openRoom({relay:{url:$('turn-url').value.trim(),username:$('turn-user').value.trim(),credential:$('turn-pass').value},host:role==='host',code,name:$('rider-name').value,bike,events:{
      ready(id){if(token!==startToken)return;player=id;roomReady=true;renderLobby();},
      roster(items){if(token!==startToken)return;roster=items;renderLobby();},
      start(state,id){if(token===startToken)enter(state,id);},
      snapshot(state){if(stage!=='race'||token!==startToken)return;previous=latest;latest=state;received=performance.now();race=state;},
      input(id,mask){authority?.postMessage({type:'input',id,mask});},drop(id){authority?.postMessage({type:'drop',id});},
      error(msg){if(token===startToken)networkError(msg);}
    }});
  }catch(e){if(token===startToken){errorText=e.message;home();}}
  finally{$('launch').disabled=$('join').disabled=false;}
}
$('launch').onclick=()=>launch(mode==='solo'?'solo':'host');$('join').onclick=()=>launch('join');
function frame(now){
  requestAnimationFrame(frame);
  if(stage!=='race'||!race||paused)return;
  const p=race.riders[player];let view=race;
  if(previous&&latest){
    const t=clamp((now-received)/(role==='guest'?65:34),0,1);
    view={...latest,riders:latest.riders.map((r,i)=>({...r,s:previous.riders[i].s+(r.s-previous.riders[i].s)*t,x:previous.riders[i].x+(r.x-previous.riders[i].x)*t}))};
  }
  draw(view,player,now/1000);
  const place=p.finish??order(race.riders).findIndex(r=>r.id===player)+1;
  $('position').textContent=place+' / 8';$('speed').textContent=Math.round(p.v*3.6);$('health').value=p.hp;$('nitro').value=p.nitro;
  const length=ROUTES[race.routeId].length;
  $('progress').style.width=(100*clamp(p.s/length,0,1))+'%';$('distance').textContent=(Math.max(0,length-p.s)/1000).toFixed(2)+' km to finish';
  const count=race.countdown>0?String(Math.ceil(race.countdown)):race.t<.85?'GO':'';
  $('callout').textContent=count||(p.down?(p.notice.startsWith('Busted')?'Busted · ':'Wipeout · ')+p.down.toFixed(1):p.noticeTime?p.notice:p.copGap>0?'Patrol · '+Math.round(p.copGap)+' m':'');
  if(count&&count!==lastCount)motor.tone(count==='GO'?800:440,.12);lastCount=count;
  if(!p.finish){motor.update(p.v,!!(mask&flags.gas),p.flash>0);}else results(p);
}
if(params.get('room')){mode='multi';$('room-code').value=params.get('room').slice(0,7).toUpperCase();}
refresh();requestAnimationFrame(frame);
