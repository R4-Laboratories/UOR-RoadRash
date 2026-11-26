import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
const upstream=resolve(process.env.UPSTREAM_DIR??'../upstream');
const devrel=join(upstream,'prism-devrel');
const pins=JSON.parse(readFileSync('model/upstreams.json'));
const sha=execFileSync('git',['-C',devrel,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
if(sha!==pins['prism-devrel'].commit)throw Error('prism-devrel checkout differs from model/upstreams.json');
// Retain a seed lock accepted by the installed LexLean compiler. DevRel emits the older compiler's lock.
const seed=readFileSync('prism/app/lexlean.lock');
execFileSync('node',[join(devrel,'builder/cli.mjs'),'build','model/race.prompt.json','--out','prism','--last-modified','2026-11-26T00:00:00Z'],{stdio:'inherit'});
writeFileSync('prism/app/lexlean.lock',seed);
await import('./align-devrel.mjs');
execFileSync(resolve('node_modules/.bin/prism-code'),['lock'],{cwd:'prism',stdio:'inherit'});
