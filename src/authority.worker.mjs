import {step,DT} from './race.mjs';
let state,decisions,paused=false,inputs={},last=performance.now(),acc=0;
self.onmessage=({data})=>{
  if(data.type==='start'){state=data.race;decisions=data.decisions;last=performance.now();acc=0;}
  if(data.type==='input')inputs[data.id]=data.mask;
  if(data.type==='drop'&&state){state.riders[data.id].human=false;delete inputs[data.id];}
  if(data.type==='pause'){paused=data.value;last=performance.now();}
};
setInterval(()=>{
  if(!state||paused)return;
  const now=performance.now();acc+=Math.min(.25,(now-last)/1000);last=now;
  while(acc>=DT){step(state,inputs,decisions);acc-=DT;}
  self.postMessage(state);
},1000/30);
