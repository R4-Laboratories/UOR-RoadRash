import {defineConfig} from 'vite';
import {readFile} from 'node:fs/promises';
export default defineConfig({
  root:'client',base:'./',publicDir:'../public',
  build:{outDir:'../dist',emptyOutDir:true,target:'es2022',modulePreload:false},
  server:{port:5173,fs:{allow:['.']}},
  plugins:[{name:'game-prism',configureServer(server){
    server.middlewares.use('/app.holo',async (_req,res,next)=>{
      try{res.setHeader('Content-Type','application/octet-stream');res.end(await readFile('app.holo'));}catch(e){next(e);}
    });
  }}]
});
