import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const [mode,target,...extra]=process.argv.slice(2);
if(!['--check','--write'].includes(mode)||!target||extra.length)throw new Error('Usage: node Tools/scripts/sync-workshop-unit-cards.mjs --check|--write WORKSHOP_PATH');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const workshop=path.resolve(target);
if(workshop===root)throw new Error('Select a separate Workshop checkout.');
const destination=path.join(workshop,'Vault/.obsidian/plugins/viscerium-unit-cards');
const source=path.join(root,'Tools/obsidian-viscerium-unit-cards');
await fs.access(path.join(workshop,'Vault/Drafts'));
for(const [a,b] of [['src/main.js','main.js'],['styles.css','styles.css'],['manifest.json','manifest.json']]){
  const from=path.join(source,a),to=path.join(destination,b);
  if(mode==='--write'){await fs.mkdir(destination,{recursive:true});await fs.copyFile(from,to);}
  else if(!(await fs.readFile(from)).equals(await fs.readFile(to))){console.error('Out of sync: '+to);process.exitCode=1;}
}
