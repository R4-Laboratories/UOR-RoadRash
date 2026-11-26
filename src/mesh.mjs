// Flat-shaded triangles and smooth indexed surfaces in Verdant's split-buffer format.
const palette=new Map();
function color(hex,material){
  const key=hex+material;
  if(!palette.has(key)){
    const rgb=parseInt(hex.slice(1),16);
    palette.set(key,[rgb>>16,(rgb>>8)&255,rgb&255,material]);
  }
  return palette.get(key);
}
export class Mesh {
  constructor(){this.pos=[];this.norm=[];this.rgba=[];this.idx=[];}
  vertex(p,n,c,m){this.pos.push(...p);this.norm.push(...n);this.rgba.push(...color(c,m));}
  tri(a,b,c,shade,mat=0){
    const u=b.map((v,i)=>v-a[i]),v=c.map((k,i)=>k-a[i]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const len=Math.hypot(...n)||1,normal=n.map(k=>k/len),i=this.pos.length/3;
    for(const point of [a,b,c])this.vertex(point,normal,shade,mat);
    this.idx.push(i,i+1,i+2);
  }
  quad(a,b,c,d,col,mat=0){this.tri(a,b,c,col,mat);this.tri(a,c,d,col,mat);}
  box(x,y,z,w,h,d,col,mat=0){
    const p=Array.from({length:8},(_,i)=>[x+((i&1)?w:-w)/2,y+((i&2)?h:-h)/2,z+((i&4)?d:-d)/2]);
    for(const [a,b,c,e] of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[2,6,7,3],[0,1,5,4]])this.quad(p[a],p[b],p[c],p[e],col,mat);
  }
  oval(x,y,z,w,h,d,col,mat=0,tilt=0,rings=7,steps=12){
    const start=this.pos.length/3,ct=Math.cos(tilt),st=Math.sin(tilt);
    for(let i=0;i<=rings;i++){
      const lat=-Math.PI/2+Math.PI*i/rings;
      for(let j=0;j<=steps;j++){
        const a=j*2*Math.PI/steps,nx=Math.cos(lat)*Math.cos(a),ny=Math.sin(lat),nz=Math.cos(lat)*Math.sin(a);
        const py=ny*h,pz=nz*d,yy=ny/h,zz=nz/d;
        const normal=[nx/w,yy*ct-zz*st,yy*st+zz*ct],l=Math.hypot(...normal);
        this.vertex([x+nx*w,y+py*ct-pz*st,z+py*st+pz*ct],normal.map(v=>v/l),col,mat);
        if(i&&j){const k=start+i*(steps+1)+j;this.idx.push(k-steps-2,k-1,k,k-steps-2,k,k-steps-1);}
      }
    }
  }
  rod(a,b,rad,col,mat=0,segments=8,tip=rad){
    const axis=b.map((v,i)=>v-a[i]),length=Math.hypot(...axis),[x,y,z]=axis.map(v=>v/length);
    const perp=Math.abs(y)>.9?[1,0,0]:[z,0,-x],l=Math.hypot(...perp),u=perp.map(v=>v/l);
    const v=[y*u[2]-z*u[1],z*u[0]-x*u[2],x*u[1]-y*u[0]];
    const point=(p,r,i)=>p.map((k,j)=>k+r*(u[j]*Math.cos(i*2*Math.PI/segments)+v[j]*Math.sin(i*2*Math.PI/segments)));
    for(let i=0;i<segments;i++){
      const a0=point(a,rad,i),a1=point(a,rad,i+1),b0=point(b,tip,i),b1=point(b,tip,i+1);
      this.quad(a0,a1,b1,b0,col,mat);this.tri(b,b0,b1,col,mat);this.tri(a,a1,a0,col,mat);
    }
  }
  freeze(){return {pos:Float32Array.from(this.pos),norm:Float32Array.from(this.norm),rgba:Uint8Array.from(this.rgba),idx:Uint32Array.from(this.idx)};}
}

export function motorcycle(paint){
  const m=new Mesh(),black='#201e21',steel='#959d99',jacket='#262c2d',white='#e9ddbe';
  for(const z of [-.87,.85]){
    m.rod([-.155,.37,z],[.155,.37,z],.365,black,0,18);
    for(const side of [-1,1]){
      const x=side*.16;
      m.rod([x,.37,z],[x+side*.02,.37,z],.237,'#4a5558',2,16);
      m.rod([x+side*.025,.37,z],[x+side*.04,.37,z],.166,'#28282a',0,12);
      for(let i=0;i<5;i++){
        const a=i*Math.PI*2/5;
        m.rod([x+side*.047,.37,z],[x+side*.047,.37+.19*Math.cos(a),z+.19*Math.sin(a)],.018,steel,2,4);
      }
    }
  }
  for(const sign of [-1,1]){
    m.rod([sign*.18,.37,-.87],[sign*.19,.95,-.56],.052,steel,2);
    m.rod([sign*.19,.37,.85],[sign*.19,.56,.04],.058,steel,2);
  }
  m.oval(0,.63,-.09,.30,.27,.53,black,2);
  m.oval(0,.83,-.34,.32,.28,.54,paint,0,.20);
  m.oval(0,.97,-.14,.29,.25,.39,paint,0,.14);
  m.oval(0,1.03,-.68,.31,.23,.28,paint);
  m.oval(0,1.20,-.66,.23,.16,.17,'#353e42',2,.45);
  m.oval(0,1.07,-.89,.21,.065,.046,'#ffdd91',3);
  m.oval(0,.91,.29,.235,.10,.41,black,0,.10);
  m.oval(0,.88,.64,.25,.15,.42,paint,0,-.22);
  m.box(0,.91,.97,.34,.09,.08,'#ff382a',3);
  m.box(0,.75,.98,.24,.13,.04,white);
  m.rod([.23,.39,.1],[.34,.69,.97],.081,steel,2);
  for(const side of [-1,1]){
    m.rod([side*.21,.43,-.20],[side*.25,.83,.26],.018,white);
    m.oval(side*.245,.75,-.26,.083,.10,.34,white,0,.2);
  }
  // Crouched rider with bent knees, boots, elbows, a helmet shell and visor.
  m.oval(0,1.04,.26,.24,.18,.21,jacket);
  m.oval(0,1.27,.06,.265,.38,.18,jacket,0,-.73);
  m.oval(0,1.32,.17,.20,.235,.083,paint,0,-.73);
  m.oval(0,1.57,-.19,.194,.212,.198,white,0,-.2);
  m.oval(0,1.59,-.207,.07,.216,.199,paint);
  m.oval(0,1.57,-.281,.195,.102,.121,'#263136',2);
  for(const side of [-1,1]){
    m.rod([side*.17,1.04,.24],[side*.34,.75,-.07],.116,jacket);
    m.rod([side*.34,.75,-.07],[side*.25,.48,.31],.086,black);
    m.oval(side*.26,.47,.24,.095,.08,.15,black);
    m.rod([side*.19,1.41,-.10],[side*.34,1.18,.017],.083,jacket);
    m.oval(side*.24,1.38,-.08,.081,.091,.104,paint);
    m.rod([side*.34,1.18,.017],[side*.28,1.095,-.44],.063,jacket);
    m.oval(side*.28,1.09,-.44,.074,.064,.09,black);
  }
  return m.freeze();
}
export function carModel(col,van){
  const m=new Mesh();
  m.box(0,.56,0,1.74,.55,3.65,col);
  m.box(0,van?1.13:.97,van?.24:.12,1.51,van?.82:.52,van?2.65:1.91,col);
  m.box(0,1.05,van?-1.11:-.86,1.36,.33,.025,'#46545b',2);
  m.box(0,1.04,van?1.58:1.09,1.3,.30,.03,'#495459',2);
  for(const side of [-1,1]){
    m.box(side*.766,1.03,.09,.03,.30,1.43,'#454f54',2);
    m.box(side*.57,.62,-1.84,.4,.14,.04,'#ffe5ae',3);
    m.box(side*.62,.59,1.84,.31,.13,.04,'#f43029',3);
    for(const z of [-1.14,1.18])m.rod([side*.74,.31,z],[side*.90,.31,z],.29,'#232629',0,10);
  }
  return m.freeze();
}
