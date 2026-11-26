import {createGlRenderer,mat4LookAt,mat4Mul,mat4Perspective} from './verdant/scene-renderer.mjs';
import {Mesh,motorcycle,carModel} from './mesh.mjs';
import {ROUTES,PAINT,center,grade,slope,traffic} from './race.mjs';
import {storeColors,unpackColors} from './hardware.mjs';

const CHUNK=100;
function seeded(i){
  let seed=i>>>0;
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function ridge(m,x,y,z,w,h,d,color,rng,flat){
  const base=[],rim=[],n=11;
  for(let j=0;j<n;j++){
    const angle=j*2*Math.PI/n,noise=.86+rng()*.23,dx=w*Math.cos(angle)*noise,dz=d*Math.sin(angle)*noise;
    base.push([x+dx,y,z+dz]);rim.push([x+dx*flat,y+h*(.9+.1*rng()),z+dz*flat]);
  }
  const tone=(hex,gain)=>'#'+[1,3,5].map(k=>Math.min(255,Math.round(parseInt(hex.slice(k,k+2),16)*gain)).toString(16).padStart(2,'0')).join('');
  const rings=[base];
  for(const f of [.28,.37,.68,.73]){
    rings.push(base.map((p,i)=>p.map((v,k)=>v+(rim[i][k]-v)*f+(k===1?.15*Math.sin(i*2.5):0))));
  }
  rings.push(rim);
  for(let j=0;j<n;j++){
    const k=(j+1)%n;
    for(let i=1;i<rings.length;i++){
      const shade=tone(color,[0,1,.78,.94,.82,1.04][i]*(.94+.07*rng()));
      m.quad(rings[i-1][k],rings[i-1][j],rings[i][j],rings[i][k],shade);
    }
    m.tri(rim[k],rim[j],[x,y+h,z],tone(color,1.07));
  }
}
function pine(m,x,y,z,size){
  m.box(x,y+size*.23,z,.25,size*.55,.25,'#65513c');
  for(let i=0;i<3;i++)m.rod([x,y+size*(.24+i*.2),z],[x,y+size*(.83+i*.14),z],size*(.22-.045*i),['#2d4942','#365348','#456452'][i],0,6,.035);
}
function makeChunk(id,r){
  const m=new Mesh(),rng=seeded((id+100)*131+r.seed);
  const desert=r.terrain==='desert',coast=r.terrain==='coast';
  const soil=desert?'#bb7750':coast?'#aaa47e':'#647759';
  const surface=(s,x,lift=0)=>[center(s,r)+x,grade(s,r)+lift,-s];
  const strip=(s,e,left,right,y,c,mat=0)=>m.quad(surface(s,left,y),surface(s,right,y),surface(e,right,y),surface(e,left,y),c,mat);
  for(let i=0;i<20;i++){
    const s=id*CHUNK+i*5,e=s+5;
    strip(s,e,-5.55,5.55,0,'#4a4545');
    for(const sign of [-1,1]){
      strip(s,e,sign*5.12-.058,sign*5.12+.058,.019,'#e8e1cc');
      const edge=sign*5.56,far=sign*(coast&&sign<0?14:95);
      strip(s,e,Math.min(edge,far),Math.max(edge,far),-.046,soil);
    }
    strip(s,e,-.14,-.05,.018,'#e8b14c');
    if(i%2===0)strip(s,e,.05,.14,.018,'#f4c467');
    if(coast)strip(s,e,-195,-14,-.9,'#40838c',1);
    if(i%4===0){
      for(const sign of [-1,1]){
        const [x,y,z]=surface(s,sign*6.05);
        m.box(x,y+.41,z,.095,.82,.15,'#ddd3b5');m.box(x,y+.65,z,.10,.16,.16,'#bd4d2b');
      }
    }
    if(i%2===0 && (id%3===0||coast)){
      const sign=coast?-1:1,a=surface(s,sign*6.18,.66),b=surface(s+10,sign*6.18,.66);
      m.rod(a,b,.072,'#ada99c',2,5);
      m.box(a[0],a[1]-.31,a[2],.14,.69,.13,'#706c60');
    }
    if(i%6===2){
      const lane=i%4===0?-3:2.4;
      strip(s,e,lane-.035,lane+.025,.012,'#454041');
      strip(s+.4,e,lane+1.25,lane+1.30,.014,'#454041');
    }
    if(i%5===1){
      const sign=coast?1:rng()>.48?1:-1,[x,y,z]=surface(s,(8+rng()*10)*sign);
      if(desert && rng()>.5){
        const h=1.5+rng()*2.3;
        m.rod([x,y-.1,z],[x,y+h,z],.21,'#536950',0,6,.15);
        for(const side of [-1,1]){
          const at=y+h*(side>0?.56:.37);
          m.rod([x,at,z],[x+side*.51,at+.10,z],.105,'#536950',0,6);
          m.rod([x+side*.51,at+.10,z],[x+side*.51,at+.59,z],.113,'#536950',0,6,.09);
        }
      }else if(!desert)pine(m,x,y,z,3+rng()*5);
      else ridge(m,x,y-.3,z,.7+rng(),.5+rng(),1.3,'#986448',rng,.38);
    }
  }
  for(const sign of [-1,1]){
    const s=id*CHUNK+32+rng()*27;
    if(coast&&sign<0)continue;
    const [x,y,z]=surface(s,(30+rng()*25)*sign);
    ridge(m,x,y-3,z,15+rng()*19,9+rng()*16,22+rng()*17,desert?'#a35e43':coast?'#8d8063':'#546454',rng,desert?.55:.17);
    ridge(m,x+sign*47,y-7,z-29,39,24+rng()*27,39,desert?'#b17458':'#73817a',rng,.45);
    if(!desert)for(let j=0;j<8;j++){const ss=id*CHUNK+rng()*100;pine(m,center(ss,r)+sign*(12+rng()*23),grade(ss,r)-.12,-ss,4+rng()*8);}
  }
  if(desert){
    const pole=s=>surface(s,-11,.05),a=pole(id*CHUNK),b=pole((id+1)*CHUNK);
    m.rod(a,[a[0],a[1]+7,a[2]],.14,'#70513c',0,7,.10);
    m.box(a[0],a[1]+6.65,a[2],2.45,.13,.14,'#70513c');
    for(const dx of [-1,0,1]){
      const mid=[(a[0]+b[0])/2+dx,(a[1]+b[1])/2+5.65,(a[2]+b[2])/2];
      m.rod([a[0]+dx,a[1]+6.8,a[2]],mid,.025,'#49433e',0,3);
      m.rod(mid,[b[0]+dx,b[1]+6.8,b[2]],.025,'#49433e',0,3);
    }
  }
  if(id%3===1){
    const s=id*CHUNK+48,[x,y,z]=surface(s,7.2);
    m.box(x,y+.9,z,.12,1.8,.12,'#9d9991',2);
    m.rod([x,y+1.84,z],[x,y+1.84,z+.075],.69,'#e9ab35',0,4);
    m.box(x,y+1.84,z+.08,.41,.12,.025,'#30332d');
  }
  if(id*CHUNK<=r.length&&r.length<(id+1)*CHUNK){
    const [x,y,z]=surface(r.length,0);
    for(const side of [-1,1])m.box(x+side*6,y+2.55,z,.28,5.1,.35,'#443e3d',2);
    for(let i=0;i<24;i++)for(let j=0;j<2;j++)m.box(x-5.75+i*.5,y+4.65+j*.46,z,.5,.46,.26,(i+j)%2?'#25262a':'#f7ecd5');
    strip(r.length,r.length+.7,-5.4,5.4,.035,'#f8eee1');
  }
  return m.freeze();
}
function prepare(mesh,hw){
  const pages=storeColors(mesh.rgba,hw);
  return {pos:mesh.pos,norm:mesh.norm,idx:mesh.idx,pages};
}
function merge(parts){
  const count=parts.reduce((n,p)=>n+p.pos.length,0),indices=parts.reduce((n,p)=>n+p.idx.length,0);
  const result={pos:new Float32Array(count),norm:new Float32Array(count),col:new Float32Array(count),idx:new Uint32Array(indices)};
  let base=0,at=0;
  for(const p of parts){
    result.pos.set(p.pos,base);result.norm.set(p.norm,base);result.col.set(p.col??unpackColors(p.pages,p.pos.length/3),base);
    for(const i of p.idx)result.idx[at++]=i+base/3;
    base+=p.pos.length;
  }
  return result;
}
function batch(instances){
  const count=instances.reduce((n,o)=>n+o.mesh.pos.length,0),indices=instances.reduce((n,o)=>n+o.mesh.idx.length,0);
  const out={pos:new Float32Array(count),norm:new Float32Array(count),col:new Float32Array(count),idx:new Uint32Array(indices)};
  let at=0,ib=0;
  for(const {mesh,x,y,z,yaw,tilt=0,pitch=0} of instances){
    const start=at,cy=Math.cos(yaw),sy=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const xx=cy*ct+sy*sp*st,xy=-cy*st+sy*sp*ct,xz=sy*cp;
    const yx=cp*st,yy=cp*ct,yz=-sp;
    const zx=-sy*ct+cy*sp*st,zy=sy*st+cy*sp*ct,zz=cy*cp;
    for(let i=0;i<mesh.pos.length;i+=3){
      const px=mesh.pos[i],py=mesh.pos[i+1],pz=mesh.pos[i+2],nx=mesh.norm[i],ny=mesh.norm[i+1],nz=mesh.norm[i+2];
      out.pos[at]=x+xx*px+xy*py+xz*pz;out.pos[at+1]=y+yx*px+yy*py+yz*pz;out.pos[at+2]=z+zx*px+zy*py+zz*pz;
      out.norm[at]=xx*nx+xy*ny+xz*nz;out.norm[at+1]=yx*nx+yy*ny+yz*nz;out.norm[at+2]=zx*nx+zy*ny+zz*nz;
      at+=3;
    }
    out.col.set(mesh.col,start);
    for(const index of mesh.idx)out.idx[ib++]=index+start/3;
  }
  return out;
}
export async function makeWorld(canvas,hw,profile){
  const renderer=await createGlRenderer(canvas);
  if(!renderer)throw Error('WebGL 2 is required. Enable graphics acceleration and reload.');
  const prepModel=mesh=>{const p=prepare(mesh,hw);p.col=unpackColors(p.pages,p.pos.length/3);return p;};
  const bikes=PAINT.map(c=>prepModel(motorcycle(c)));
  const patrol=prepModel(motorcycle('#e2e5db'));
  const lights=['#f44338','#55a9ff'].map(c=>{const m=new Mesh();m.box(0,0,0,.32,.13,.15,c,3);return prepModel(m.freeze());});
  const cars=['#9db8af','#a34b38','#c0a873','#727c95'].map((c,i)=>prepModel(carModel(c,i===2)));
  const limb=new Mesh();limb.rod([0,0,0],[.93,-.10,.07],.094,'#29292a');limb.oval(.91,-.10,.07,.115,.11,.12,'#cf6843');
  const strike=prepModel(limb.freeze());
  let cache=new Map(),key='',epoch=0,routeId=-1;
  return (race,player,time)=>{
    const r=ROUTES[race.routeId],p=race.riders[player],chunk=Math.floor(p.s/CHUNK);
    if(routeId!==race.routeId){cache=new Map();key='';routeId=race.routeId;}
    let world=null;
    if(key!==String(chunk)){
      const ids=[chunk-1,chunk,chunk+1,chunk+2];
      cache=new Map(ids.map(id=>[id,cache.get(id)??prepare(makeChunk(id,r),hw)]));
      world=merge([...cache.values()]);world.epoch=++epoch;key=String(chunk);
    }
    const instances=[];
    for(const rider of race.riders){
      if(rider.s<p.s-15 || rider.s>p.s+155)continue;
      const yaw=-Math.atan(slope(rider.s,r)),x=center(rider.s,r)+rider.x,y=grade(rider.s,r),z=-rider.s;
      const tilt=rider.down?1.30:rider.lean*-.37;
      instances.push({mesh:bikes[rider.id],x,y:y+(rider.down?-.01:.025),z,yaw,tilt,pitch:Math.atan((grade(rider.s+1,r)-grade(rider.s-1,r))*.5)});
      if(rider.attack>0)instances.push({mesh:strike,x:x+.19*rider.side,y:y+1.27,z,yaw:yaw+(rider.side<0?Math.PI:0),tilt:rider.side*.18});
    }
    if(p.copGap>0){
      const s=p.s-p.copGap,x=center(s,r)+p.x+1.6,y=grade(s,r),yaw=-Math.atan(slope(s,r));
      instances.push({mesh:patrol,x,y,z:-s,yaw},{mesh:lights[Math.floor(time*6)%2],x,y:y+1.15,z:-s-.7,yaw});
    }
    for(const car of traffic(r,race.t)){
      if(car.s<p.s-13||car.s>p.s+173)continue;
      instances.push({mesh:cars[car.kind],x:center(car.s,r)+car.x,y:grade(car.s,r),z:-car.s,yaw:-Math.atan(slope(car.s,r))+(car.dir===1?0:Math.PI)});
    }
    const scale=(renderer.isSoftware?Math.min(1,800/canvas.clientWidth):Math.min(devicePixelRatio||1,1.5));
    const width=Math.max(16,Math.round(canvas.clientWidth*scale)),height=Math.max(16,Math.round(canvas.clientHeight*scale));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const back=5.5+.012*p.v,shake=p.flash>0?.10*Math.sin(time*70):0;
    const eye=[center(p.s-back,r)+p.x*.86+shake,grade(p.s,r)+2.65,-p.s+back];
    const look=[center(p.s+11,r)+p.x*.73,grade(p.s+11,r)+.78,-p.s-11];
    const fov=.89+p.v*.0022,projection=mat4Perspective(fov,width/height,.12,310);
    renderer.uploadSplitBuffers(world,batch(instances));
    renderer.render(mat4Mul(projection,mat4LookAt(eye,look,[0,1,0])),eye,{rank:profile.rank,sky:r.sky,fog:r.fog},time,look,fov);
  };
}
