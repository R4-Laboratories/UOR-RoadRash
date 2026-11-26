import Peer from 'peerjs';
const prefix='uor-roadrash-1-';
export function roomCode(){
  const bytes=crypto.getRandomValues(new Uint8Array(7));
  return Array.from(bytes,b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join('');
}
export function cleanName(value){return String(value??'').trim().slice(0,16)||'Rider';}
function options(relay){
  const rtc={};
  if(relay.url){
    if(!/^turns?:[^\s/]+$/i.test(relay.url))throw Error('Enter a TURN or TURNS relay URL.');
    rtc.config={iceServers:[{urls:relay.url,username:relay.username,credential:relay.credential}]};
  }
  const custom=new URLSearchParams(location.search).get('signal')??document.querySelector('meta[name="peer-server"]')?.content;
  if(!custom)return rtc;
  const endpoint=new URL(custom,location.href);
  if(!['https:','http:'].includes(endpoint.protocol))throw Error('Use an HTTP or HTTPS signaling URL.');
  return {...rtc,host:endpoint.hostname,port:Number(endpoint.port)||(endpoint.protocol==='https:'?443:80),path:endpoint.pathname,secure:endpoint.protocol==='https:'};
}
export function openRoom({host,code,name,bike,relay,events}){
  const peer=host?new Peer(prefix+code,options(relay)):new Peer(options(relay));
  let closed=false,started=false,myId=host?0:null,uplink=null;
  const clients=new Map(),roster=new Map();
  if(host)roster.set(0,{id:0,name:cleanName(name),bike});
  const broadcast=packet=>{for(const conn of clients.values())if(conn.open)conn.send(packet);};
  const announce=()=>{
    const racers=[...roster.values()].sort((a,b)=>a.id-b.id);
    events.roster(racers);broadcast({type:'roster',racers});
  };
  function fail(text){if(!closed)events.error(text);}
  const timeout=setTimeout(()=>fail('The peer connection timed out. Check the room code or configure a TURN relay in Connection settings.'),22000);
  peer.on('error',err=>{clearTimeout(timeout);fail(err.type==='peer-unavailable'?'Room unavailable. Check the code and keep the host lobby open.':err.message);});
  peer.on('disconnected',()=>{if(!closed&&!started)fail('Signaling disconnected. Reopen the room to reconnect.');});
  peer.on('open',()=>{
    if(closed)return;
    if(host){clearTimeout(timeout);events.ready(0);announce();return;}
    uplink=peer.connect(prefix+code,{reliable:true,serialization:'json'});
    uplink.on('open',()=>uplink.send({type:'join',name:cleanName(name),bike}));
    uplink.on('data',packet=>{
      if(!packet||closed)return;
      if(packet.type==='seat'){clearTimeout(timeout);myId=packet.id;events.ready(myId);}
      if(packet.type==='roster')events.roster(packet.racers);
      if(packet.type==='start'&&myId!==null){started=true;events.start(packet.race,myId);}
      if(packet.type==='snap'&&started)events.snapshot(packet.race);
      if(packet.type==='refuse')fail(packet.reason);
    });
    uplink.on('close',()=>fail('The host closed the room.'));
    uplink.on('error',err=>fail(err.message));
  });
  peer.on('connection',conn=>{
    if(!host){conn.close();return;}
    let seat=null;
    conn.on('data',packet=>{
      if(closed||!conn.open||!packet)return;
      if(packet.type==='join'&&seat===null){
        if(started||roster.size>=8){conn.send({type:'refuse',reason:started?'The race has already started.':'All eight seats are filled.'});return;}
        seat=Array.from({length:7},(_,i)=>i+1).find(i=>!roster.has(i));
        clients.set(seat,conn);roster.set(seat,{id:seat,name:cleanName(packet.name),bike:[0,1,2].includes(packet.bike)?packet.bike:0});
        conn.send({type:'seat',id:seat});announce();
      }
      if(packet.type==='input'&&seat!==null&&started&&Number.isInteger(packet.mask))events.input(seat,packet.mask&127);
    });
    function remove(){if(seat!==null&&clients.get(seat)===conn){clients.delete(seat);roster.delete(seat);events.drop(seat);if(!closed)announce();}}
    conn.on('close',remove);conn.on('error',remove);
  });
  return {
    start(race){started=true;broadcast({type:'start',race});},
    snapshot(race){for(const conn of clients.values())if(conn.open&&(conn.dataChannel?.bufferedAmount??0)<65536)conn.send({type:'snap',race});},
    input(mask){if(!host&&uplink?.open)uplink.send({type:'input',mask});},
    close(){closed=true;clearTimeout(timeout);peer.destroy();}
  };
}
