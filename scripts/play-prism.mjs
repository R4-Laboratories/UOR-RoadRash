// The game host verifies the portable artifact and serves the files in its View.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve,extname} from 'node:path';
import {loadArchive} from 'prism-code';
import express from 'express';
import {ExpressPeerServer} from 'peer';
const file=resolve(process.argv[2]??'app.holo');
execFileSync(resolve('node_modules/.bin/prism-code'),['verify',file],{stdio:'inherit'});
const app=await loadArchive(await readFile(file)), enc=new TextEncoder(),dec=new TextDecoder();
const handler=express(),server=createServer(handler);
handler.use('/signal',ExpressPeerServer(server,{path:'/'}));
handler.post('/_hologram/intent',express.json({limit:'2kb'}),async(req,res)=>{
  const {version,name,payload}=req.body??{};
  if(version!==1||name!=='application.invoke'||typeof payload!=='string'||enc.encode(payload).length>app.limits.request){res.sendStatus(400);return;}
  try{res.json({version:1,outputs:[dec.decode(await app.dispatch(enc.encode(payload)))]});}catch{res.sendStatus(422);}
});
handler.get(/.*/, (req,res)=>{
  const path=req.path==='/'?'index.html':req.path.slice(1),content=app.view.files.get(path);
  if(!content){res.sendStatus(404);return;}
  res.set('X-Content-Type-Options','nosniff');
  res.set('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; worker-src 'self'; img-src 'self' data:; connect-src 'self' https: wss: ws:; object-src 'none'; base-uri 'self'");
  if(path==='index.html'){
    res.type('html').send(dec.decode(content).replace('<head>','<head><meta name="peer-server" content="./signal">'));
  }else res.type(extname(path)||'application/octet-stream').send(Buffer.from(content));
});
server.listen(Number(process.env.PORT??4180),process.env.HOST??'127.0.0.1',()=>{
  const a=server.address();console.log('UOR-RoadRash from the verified Prism at http://'+a.address+':'+a.port+'/');
});
