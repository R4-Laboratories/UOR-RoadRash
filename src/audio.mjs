export class Motor {
  constructor(){this.on=true;}
  async start(){
    if(!this.ctx){
      this.ctx=new AudioContext();this.gain=this.ctx.createGain();this.gain.gain.value=0;
      const filter=this.ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=390;
      this.osc=this.ctx.createOscillator();this.osc.type='sawtooth';this.osc.frequency.value=32;
      this.osc.connect(filter).connect(this.gain).connect(this.ctx.destination);this.osc.start();
    }
    await this.ctx.resume();
  }
  update(speed,gas,hit){
    if(!this.ctx)return;
    const now=this.ctx.currentTime,gear=Math.floor(speed/14),rpm=32+(speed-gear*14)*3.1+gear*3;
    this.osc.frequency.setTargetAtTime(rpm,now,.045);this.gain.gain.setTargetAtTime(this.on?(gas?.045:.022):0,now,.055);
    if(hit && !this.lastHit && this.on)this.tone(83,.12,'square');
    this.lastHit=hit;
  }
  tone(freq,duration,wave='sine'){
    if(!this.on||!this.ctx)return;
    const now=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain();
    o.type=wave;o.frequency.value=freq;g.gain.setValueAtTime(.065,now);g.gain.exponentialRampToValueAtTime(.0001,now+duration);
    o.connect(g).connect(this.ctx.destination);o.start();o.stop(now+duration);
    o.onended=()=>{o.disconnect();g.disconnect();};
  }
  idle(){if(this.gain)this.gain.gain.setTargetAtTime(0,this.ctx.currentTime,.04);}
}
