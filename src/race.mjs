export const ROUTES = [
  {name:'Saltline Pass', region:'Red Mesa', length:3200, seed:13, terrain:'desert', sky:[.58,.36,.26], fog:[.62,.41,.29]},
  {name:'Breaker Coast', region:'Pacific Shelf', length:4100, seed:31, terrain:'coast', sky:[.25,.48,.61], fog:[.36,.54,.58]},
  {name:'Blackpine Run', region:'North Divide', length:4800, seed:47, terrain:'forest', sky:[.28,.34,.44], fog:[.33,.41,.44]}
];
export const BIKES = [
  {name:'Vector 600', speed:61, drive:12.8, grip:1.04, price:0},
  {name:'Kestrel 750', speed:67, drive:14.1, grip:1.01, price:600},
  {name:'Comet 1000', speed:74, drive:15.2, grip:.98, price:1400}
];
export const NAMES = ['Cinder','Switch','Vega','Mako','Echo','Onyx','Flint','Sable'];
export const PAINT = ['#eb502c','#3cb0ae','#efd455','#8f80c4','#5090bc','#d78e49','#9db169','#cb6592'];
export const DT = 1/60;
export const clamp = (n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export const center = (s,r)=>18*Math.sin(s/(97-r.seed*.45)+r.seed)+8*Math.sin(s/54+r.seed*.3)+5*Math.sin(s/155);
export const grade = (s,r)=>3.1*Math.sin(s/83+r.seed)+1.8*Math.sin(s/47)+1.3*Math.sin(s/119+r.seed);
export const slope = (s,r)=>(center(s+1,r)-center(s-1,r))*.5;
export const order = riders=>[...riders].sort((a,b)=>(a.finish??Infinity)-(b.finish??Infinity)||b.s-a.s||a.id-b.id);
export const prize = rank=>[350,250,180,130,95,75,55,40][rank-1]??0;
export const flags = Object.freeze({gas:1,brake:2,left:4,right:8,hitLeft:16,hitRight:32,boost:64});
export function traffic(route,t){
  const vehicles=[];
  for(let i=0;i<Math.floor(route.length/100);i++){
    const dir=i%3===0?1:-1;
    const ring=route.length+240;
    const base=150+i*131+(i*71%92);
    const s=((base+dir*(10+i%8)*t)%ring+ring)%ring-80;
    vehicles.push({s,x:dir*(2.35+(i%3)*.62),dir,kind:i%4});
  }
  return vehicles;
}
export function newRace(routeId, humans=[{id:0,name:'Rider',bike:0}]) {
  const riders=NAMES.map((name,id)=>{
    const human=humans.find(p=>p.id===id);
    return {id,name:human?.name||name,human:!!human,bike:human?.bike??0,s:14-Math.floor(id/2)*4,x:id%2?1.1:-1.1,
      v:0,lean:0,hp:100,nitro:100,attack:0,side:0,cool:0,immune:0,down:0,hits:0,crashes:0,finish:null,
      flash:0,notice:'',noticeTime:0,heat:0,copGap:0,fines:0};
  });
  return {routeId,t:0,countdown:3,riders,finished:0};
}
function signal(p,message){p.notice=message;p.noticeTime=1.35;}
function impact(p,damage){
  if(p.immune>0||p.down>0||p.finish!==null)return;
  p.hp=Math.max(0,p.hp-damage);p.flash=.24;p.immune=.8;p.v*=.70;
  signal(p,'Impact');
}
function botInput(p,race,cars,route){
  const ahead=cars.find(c=>c.s>p.s-1 && c.s<p.s+44 && Math.abs(c.x-p.x)<1.65);
  const target=ahead?clamp(ahead.x+(ahead.x>0?-2.8:2.8),-4.4,4.4):3.5*Math.sin(p.s/(49+p.id*2)+p.id*2);
  const diff=target-p.x;
  const max=48+p.id*.85+3*Math.sin(p.id+race.t*.25)+Math.min(4,Math.max(0,(Math.max(...race.riders.map(q=>q.s))-p.s)/28));
  let mask=p.v<max?flags.gas:0;
  if(Math.abs(diff)>.21)mask|=diff>0?flags.right:flags.left;
  const rival=race.riders.find(q=>q!==p && !q.down && q.finish===null && Math.abs(q.s-p.s)<2.6 && Math.abs(q.x-p.x)<2.8);
  if(rival && Math.sin(race.t*2.4+p.id)>0.72)mask|=rival.x<p.x?flags.hitLeft:flags.hitRight;
  return mask;
}
export function step(race, inputs, decisions){
  if(race.countdown>0){race.countdown=Math.max(0,race.countdown-DT);return;}
  race.t+=DT;
  const route=ROUTES[race.routeId], cars=traffic(route,race.t);
  for(const p of race.riders){
    if(p.finish!==null)continue;
    for(const key of ['attack','cool','immune','flash','noticeTime'])p[key]=Math.max(0,p[key]-DT);
    if(p.down>0){
      p.down=Math.max(0,p.down-DT);
      if(p.down===0){p.hp=100;p.immune=2;p.x=clamp(p.x,-4,4);signal(p,'Back in the race');}
      continue;
    }
    const input=p.human?(inputs[p.id]??0):botInput(p,race,cars,route);
    const bike=BIKES[p.bike], steer=Number(!!(input&flags.right))-Number(!!(input&flags.left));
    const boost=!!(input&flags.boost)&&p.nitro>1&&!!(input&flags.gas)&&p.v>12;
    p.nitro=clamp(p.nitro+DT*(boost?-24:3.6),0,100);
    p.lean+=(steer-p.lean)*.13;
    const off=Math.abs(p.x)>5.35;
    const acceleration=(input&flags.gas)?bike.drive*(1-.70*p.v/bike.speed):0;
    p.v=clamp(p.v+DT*(acceleration+(boost?12:0)-(input&flags.brake?26:0)-(off?12:1.5)-p.v*.023),0,bike.speed+(boost?12:0));
    const bend=(slope(p.s+4,route)-slope(p.s-4,route))/8;
    p.x=clamp(p.x+DT*(p.lean*(3+Math.min(6,p.v*.21))*bike.grip-bend*p.v*p.v*.21),-8.2,8.2);
    p.s+=p.v*DT;
    // Staying at high speed draws a motorcycle patrol. Braking or a wreck lets it close in.
    if(p.copGap===0){
      p.heat=clamp(p.heat+DT*(p.v>47?1:-.65),0,8);
      if(p.heat>=8){p.copGap=25;signal(p,'Patrol approaching');}
    }else{
      p.copGap=clamp(p.copGap+(p.v-48)*DT*.24,2,57);
      if(p.copGap>=56){p.copGap=0;p.heat=0;signal(p,'Patrol lost');}
    }
    if(Math.abs(p.x)>7.9 && p.v>16)impact(p,65);
    for(const car of cars){
      if(Math.abs(car.s-p.s)<2.45 && Math.abs(car.x-p.x)<1.15 && p.v>4){impact(p,car.dir<0?100:65);break;}
    }
    if(p.cool===0 && p.v>3 && (input&(flags.hitLeft|flags.hitRight))){
      p.side=input&flags.hitLeft?-1:1;p.attack=.36;p.cool=.72;
      const enemy=race.riders.filter(q=>q!==p && !q.down && !q.immune && q.finish===null && Math.abs(q.s-p.s)<3.15 && (q.x-p.x)*p.side>=-.12 && (q.x-p.x)*p.side<3.0).sort((a,b)=>Math.abs(a.s-p.s)-Math.abs(b.s-p.s))[0];
      if(enemy){impact(enemy,38);enemy.x=clamp(enemy.x+p.side*.7,-8,8);p.hits++;signal(p,'Contact');}
    }
  }
  // Evaluate the four possible observations in the compiled Prism guest at boot.
  // Resolve simultaneous line crossings by distance beyond the line within the tick.
  for(const p of [...race.riders].sort((a,b)=>b.s-a.s||a.id-b.id)){
    if(p.finish!==null||p.down)continue;
    const verdict=decisions[(p.s>=route.length?2:0)+(p.hp<=0?1:0)];
    if(verdict==='finish'){p.finish=++race.finished;p.v=0;}
    if(verdict==='recover'){
      const caught=p.copGap>0 && p.copGap<12;
      p.down=caught?4.5:2.6;p.fines+=caught?30:0;p.crashes++;p.v=0;p.attack=0;
      p.copGap=0;p.heat=0;signal(p,caught?'Busted · 30 CR':'Wipeout');
    }
  }
}
