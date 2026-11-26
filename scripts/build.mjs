// One Pages entry at the repository root, one portable game holo, and a static distribution.
import {build} from 'vite';
import {execFileSync} from 'node:child_process';
import {mkdtemp,cp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const root=process.cwd(), view='prism/app/view', dist='dist';
await build();
const html=await readFile(dist+'/index.html','utf8');
await rm(view,{recursive:true,force:true});
await cp(dist,view,{recursive:true});
// In the portable view the SDK posts intents to this archive's own guest.
// Pages reads that same guest straight from the verified archive instead.
await writeFile(view+'/index.html',html.replace('<head>','<head><script type="module" src="./prism.js"></script>'));
const out=await mkdtemp(join(tmpdir(),'roadrash-build-'));
try{
  const cli=resolve('node_modules/.bin/prism-code');
  execFileSync(cli,['build','--out',out],{cwd:'prism',stdio:'inherit'});
  const artifact=join(out,'uor-roadrash.holo');
  execFileSync(cli,['verify',artifact],{stdio:'inherit'});
  await cp(artifact,'app.holo');
  await rm('site',{recursive:true,force:true});
  await cp(dist,'site',{recursive:true});
  await rm('site/index.html');
  await writeFile('index.html',html.replace('<head>','<head><base href="./site/"><meta name="race-prism" content="../app.holo">'));
  await cp(artifact,dist+'/app.holo');
}finally{await rm(out,{recursive:true,force:true});}
