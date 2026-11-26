import {parseArchive,resolveArchive} from '../node_modules/prism-code/src/archive.mjs';
import {compileGuest,runGuest} from '../node_modules/prism-code/src/core.mjs';
const enc=new TextEncoder(),dec=new TextDecoder();
async function bytes(path){
  const response=await fetch(new URL(path,document.baseURI));
  if(!response.ok)throw Error('Cannot load '+path+' (HTTP '+response.status+')');
  return new Uint8Array(await response.arrayBuffer());
}
async function guest(path){
  const parsed=parseArchive(await bytes(path));
  const resolved=resolveArchive(parsed);
  if(!resolved.identities.verified)throw Error('Invalid Prism archive: '+path);
  const mod=await compileGuest(resolved.guest.content);
  return input=>dec.decode(runGuest(mod,enc.encode(input)));
}
export async function boot(){
  const [engine,race,hardware]=await Promise.all([guest('./prism/verdant.holo'),globalThis.prism?.invoke??guest(document.querySelector('meta[name="race-prism"]')?.content??'./app.holo'),bytes('./hardware/roadrash_hardware.wasm').then(b=>WebAssembly.instantiate(b))]);
  const spec=await engine('scene:lod:3');
  const rank=Number(/conformant:rank=(\d+)/.exec(spec)?.[1]);
  if(!Number.isInteger(rank))throw Error('The engine prism refused the scene profile.');
  const decisions=await Promise.all(['open intact','open wrecked','crossed intact','crossed wrecked'].map(q=>race(q)));
  if(decisions.some(d=>!['race','recover','finish'].includes(d)))throw Error('The game prism refused its race observations.');
  return {hw:hardware.instance.exports,profile:{rank},decisions};
}
