const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const repo=path.resolve(__dirname,"../..");
const source=fs.readFileSync(path.join(__dirname,"src/main.js"),"utf8");
const runtime=fs.readFileSync(path.join(repo,"Vault/.obsidian/plugins/viscerium-unit-cards/main.js"),"utf8");
assert.equal(source,runtime);
const coreText=source.split("// BEGIN ROSTER CORE\n")[1].split("\n// END ROSTER CORE")[0];
const rosterCore=new Function(coreText+"\nreturn rosterCore;")();
const registryText=fs.readFileSync(path.join(repo,"Vault/System/Reference Profiles.md"),"utf8");
const registry=Object.fromEntries(registryText.split("\n").filter(l=>/^  [a-z_]+: /.test(l)).map(l=>{const m=l.match(/^  ([a-z_]+): (.*)$/);return [m[1],JSON.parse(m[2])]}));
const scales={threat:{groups:[]}};
let definition="",inThreat=false;
for(const line of fs.readFileSync(path.join(repo,"Vault/System/Unit Scales.md"),"utf8").split("\n")){
  if(/^  threat:/.test(line)){inThreat=true;continue;}
  if(inThreat&&/^  \S/.test(line))break;
  if(!inThreat)continue;
  const d=line.match(/^        definition: (.*)$/);
  if(d)definition=JSON.parse(d[1]);
  const l=line.match(/^          - (\{.*\})$/);
  if(l)scales.threat.groups.push({definition,levels:[JSON.parse(l[1])]});
}
assert.equal(scales.threat.groups.length,11);
const {buildMatrix,role,assessThreat,rating,suggestFields,REFERENCES,validRegistry,referencesFor,hostReference,BANDS}=rosterCore(registry,scales);
const p={path:"a.md",unit_tier:"core",primary_role:"frontline",secondary_roles:["defence","hunter"],threat_rating:9,era:"CITADEL",faction:["A","B"]};
assert.equal(buildMatrix([p,p]).cells.core.line.length,1);
assert.equal(buildMatrix([p],{secondary:true}).cells.core.hunter.length,1);
assert.equal(buildMatrix([p]).cells.apex.line.length,0);
assert.equal(buildMatrix([{path:"b",threat_rating:0,primary_role:"siege"}],{rowAxis:"threat_rating",orders:{threat_rating:["0","1"]}}).cells["0"].siege.length,1);
assert.equal(buildMatrix([p],{rowAxis:"faction",filters:{era:"citadel"}}).cells.a.line.length,1);
assert.equal(buildMatrix([p],{filters:{era:"smog"}}).profiles,0);
assert.equal(role("constructor"),"unclassified");
assert.equal(role("engineering"),"engineering");
assert.equal(buildMatrix([{path:"b",size_class:"Elite",threat_rating:10}]).cells.unclassified.unclassified.length,1);
assert.equal(rating(null),null);
assert.equal(rating(""),null);
assert.equal(rating(0),0);
const ctx={era:"SMOG",scope:"entity",confirmed:true};
const ref={era:"SMOG",profile_scope:"entity",threat_rating:7};
assert.equal(assessThreat({...ctx,reference:ref,relation:"retained",response:"5"}).min,7);
assert.equal(assessThreat({...ctx,reference:{...ref,threat_rating:4},relation:"retained",response:"5"}).min,5);
assert.equal(assessThreat({...ctx,reference:{...ref,era:"CITADEL"},relation:"unchanged"}).status,"review");
assert.equal(assessThreat({...ctx,reference:{...ref,profile_scope:"unit"},relation:"unchanged"}).status,"review");
assert.equal(assessThreat({...ctx,response:"0"}).min,0);
assert.equal(assessThreat({...ctx,response:"1",confirmed:false}).status,"review");
assert.equal(assessThreat({...ctx,reference:ref,relation:"retained",response:"0"}).status,"review");
assert.equal(assessThreat({...ctx,response:""}).status,"review");
const wolf=REFERENCES.find(x=>x.id==="gray-wolf");
assert.equal(rating(wolf.threat_rating),null);
const target={era:"CITADEL",profile_scope:"entity",physical_scale:"unknown",protection:"standard"};
const reference={...wolf,era:"CITADEL",profile_scope:"entity",protection:"light"};
const orders={physical_scale:["human"],protection:["light","standard"]};
assert.equal(suggestFields({target,reference,confirmed:true,orders}).physical_scale,"human");
assert.equal(suggestFields({target,reference,confirmed:true,orders}).protection,undefined);
assert.equal(suggestFields({target,reference,confirmed:false,orders}).physical_scale,undefined);
assert.equal(suggestFields({target,reference:{...reference,era:"SMOG"},confirmed:true,orders}).physical_scale,undefined);
assert.equal(suggestFields({target:{...target,profile_scope:"unit"},reference,confirmed:true,orders}).physical_scale,undefined);
assert.equal(validRegistry(registry),true);
assert.equal(validRegistry({...registry,references:[...registry.references,registry.references[0]]}),false);
assert.equal(BANDS.find(b=>b.id==="5").max,6);
assert.equal(BANDS.find(b=>b.id==="5").label.includes("substantial specialist or organised response"),true);
const host={era:"CITADEL",profile_scope:"entity",natural_host:"Human (male)"};
assert.equal(hostReference(host,referencesFor(host)),"@human");
assert.equal(rating(referencesFor(host).find(r=>r.id==="human").threat_rating),null);
assert.equal(hostReference({...host,natural_host:"Wolf or large canine"},referencesFor(host)),"");
assert.equal(hostReference({...host,natural_host:"Cattle (calf)"},referencesFor(host)),"");
assert.equal(referencesFor({...host,profile_scope:"unit"}).length,0);
const gameRefs=REFERENCES.filter(r=>r.reference_kind==="game-archetype");
assert.equal(gameRefs.length>=18,true);
assert.equal(gameRefs.every(r=>rating(r.threat_rating)===null&&!r.protection&&!r.mobility),true);
assert.equal(referencesFor({era:"NEARSIGHT",profile_scope:"unit"}).find(r=>r.id==="nearsight-squad").formation_scale,"element");
assert.equal(referencesFor({era:"NEARSIGHT",profile_scope:"entity"}).some(r=>r.id==="nearsight-squad"),false);
assert.equal(referencesFor({era:"SMOG",profile_scope:"entity"}).some(r=>r.id==="nearsight-apc"),false);
assert.equal(referencesFor({era:"ENTROPY",profile_scope:"entity"}).some(r=>r.id==="entropy-ew-aircraft"),true);
const apc=referencesFor({era:"NEARSIGHT",profile_scope:"entity"}).find(r=>r.id==="nearsight-apc");
assert.equal(assessThreat({era:"NEARSIGHT",scope:"entity",reference:apc,relation:"unchanged",confirmed:true}).status,"review");
assert.equal(suggestFields({target:{era:"NEARSIGHT",profile_scope:"entity"},reference:apc,confirmed:true,orders:{physical_scale:["huge"]}}).physical_scale,"huge");
const a={path:"trait.md",traits:["anti-armour","subterranean"],primary_role:"hunter"};
assert.equal(buildMatrix([a],{rowAxis:"target_specialisation"}).cells["anti-armour"].hunter.length,1);
assert.equal(buildMatrix([{...a,traits:["not anti-armour"]}],{rowAxis:"target_specialisation"}).cells.unclassified.hunter.length,1);
assert.equal(buildMatrix([{...a,target_specialisation:["anti-air"]}],{rowAxis:"target_specialisation"}).cells["anti-air"].hunter.length,1);
assert.equal(buildMatrix([{...a,tags:["anti-air"],traits:[]}],{rowAxis:"target_specialisation"}).cells.unclassified.hunter.length,1);
assert.equal(rosterCore({...registry,role_aliases:{...registry.role_aliases,shock:"hunter"}},scales).role("shock"),"hunter");


const historical=REFERENCES.filter(r=>r.reference_kind==="historical-archetype");
assert.equal(historical.length>=3,true);
assert.equal(referencesFor({era:"CITADEL",profile_scope:"entity"}).some(r=>r.id==="citadel-mail-armour"),true);
assert.equal(referencesFor({era:"SMOG",profile_scope:"entity"}).some(r=>r.id==="citadel-mail-armour"),false);
assert.equal(historical.every(r=>rating(r.threat_rating)===null&&!r.protection&&!r.mobility),true);
assert.equal(assessThreat({era:"CITADEL",scope:"entity",response:"",confirmed:true,engagement:"non-combat"}).status,"review");
assert.equal(assessThreat({era:"CITADEL",scope:"entity",response:"3",confirmed:true,engagement:"non-combat"}).max,4);

const formatComposition=rosterCore(registry,scales).formatComposition;
assert.equal(formatComposition(null),"");
assert.equal(formatComposition(["Crew","Carried personnel"]),"Crew; Carried personnel");
assert.equal(formatComposition("Crewed platform\nPassengers"),"Crewed platform\nPassengers");
assert.equal(formatComposition([null,"",{}]),"");
const composed=buildMatrix([{...p,path:"crew.md",title:"Crewed platform",profile_scope:"entity",composition:"Crew and passengers"},{...p,path:"group.md",title:"Group",profile_scope:"unit",composition:["Members","Transport"]}],{rowAxis:"profile_scope"});
assert.equal(composed.cells.entity.line.length,1);
assert.equal(composed.cells.unit.line.length,1);
assert.equal(composed.profiles,2);

const distinct=[{path:"unit.md",title:"Crewed transport",composition:["Crew","Passengers"],unit_tier:"core",primary_role:"transport"},{path:"draft.md",title:"Draft",primary_role:"transport"},{path:"na.md",title:"Other",unit_tier:"not-applicable",primary_role:"transport"}];
assert.equal(buildMatrix(distinct).classifiedOccupied,1);
assert.equal(buildMatrix(distinct).unresolved,1);
assert.equal(buildMatrix(distinct).inapplicable,1);
assert.equal(buildMatrix(distinct,{search:"passengers"}).profiles,1);
assert.equal(buildMatrix(distinct,{search:"  CREWED  "}).profiles,1);
assert.equal(buildMatrix(distinct,{search:"missing"}).profiles,0);
assert.equal(buildMatrix(distinct,{search:"crew",filters:{era:"citadel"}}).profiles,0);

const compareCore=rosterCore(registry,scales);
const intentions=[{era:"CITADEL",faction:"Example A",tier:"core",role:"line",status:"intentional-absence",reason:"Synthetic fixture only"},{era:"CITADEL",faction:"Example B",tier:"core",role:"hunter",status:"planned",reason:"Synthetic fixture only"}];
const comparisonProfiles=[{path:"a.md",era:"CITADEL",faction:"Example A",unit_tier:"core",primary_role:"frontline"},{path:"b.md",era:"CITADEL",faction:"Example B",primary_role:"hunter"},{path:"other.md",era:"SMOG",faction:"Example A",unit_tier:"core",primary_role:"hunter"}];
assert.equal(compareCore.validIntentions(intentions),true);
assert.equal(compareCore.validIntentions([...intentions,intentions[0]]),false);
assert.equal(compareCore.validIntentions([{...intentions[0],reason:""}]),false);
assert.equal(compareCore.validIntentions([{...intentions[0],tier:"unknown"}]),false);
assert.equal(compareCore.validIntentions([{...intentions[0],status:"established"}]),false);
const comparison=compareCore.compareRosters(comparisonProfiles,{era:"CITADEL",factions:["Example A","Example B"],intentions,restricted:true});
assert.equal(comparison[0].matrix.profiles,1);
assert.equal(comparison[0].states.core.line.state,"conflict");
assert.equal(comparison[0].states.core.hunter.state,"filtered");
assert.equal(comparison[1].states.core.hunter.state,"filtered");
assert.equal(comparison[1].states.core.hunter.intention.status,"planned");
assert.equal(comparison[1].matrix.unresolved,1);
assert.equal(compareCore.compareRosters(comparisonProfiles,{era:"CITADEL",factions:["Example A","Example A"],intentions}),null);
assert.equal(compareCore.compareRosters(comparisonProfiles,{era:"CITADEL",factions:["Example A","Example B"],intentions}).at(1).states.core.hunter.state,"planned");
assert.equal(compareCore.cellState([],{status:"intentional-absence"}),"intentional-absence");
assert.equal(compareCore.cellState([{path:"x"}],{status:"planned"}),"planned-present");
assert.equal(compareCore.cellState([],null),"undetermined");

const resolved=rosterCore(registry,scales);
assert.equal(resolved.profileFields({type:"myrkild-unit"}).unit_class,"myrkild");
assert.equal(resolved.axesFor({type:"myrkild-unit"},"unit_class")[0],"myrkild");
assert.equal(resolved.axesFor({traits:"anti-armour, subterranean"},"target_specialisation")[0],"anti-armour");
assert.equal(resolved.axesFor({primary_role:"not-applicable"},"primary_role")[0],"not-applicable");
assert.equal(resolved.axesFor({faction:"unclassified",myrkild_species:"Envy"},"faction")[0],"envy");
assert.equal(resolved.axesFor({primary_role:"unknown",role:"hunter"},"primary_role")[0],"unclassified");
assert.equal(resolved.axesFor({role:"hunter"},"primary_role")[0],"hunter");
assert.equal(resolved.BANDS.map(b=>b.min+"-"+b.max).join(","),"0-0,1-1,2-2,3-4,5-6,7-8,9-9,10-10");


const mixed=[{path:"published.md",era:"CITADEL",faction:"Example A",unit_tier:"core",primary_role:"hunter",profile_scope:"entity",status:"published"},{path:"draft.md",era:"CITADEL",faction:"Example A",unit_tier:"core",primary_role:"hunter",profile_scope:"unit",status:"draft"}];
const allMixed=resolved.compareRosters(mixed,{era:"CITADEL",factions:["Example A","Example B"]})[0];
assert.equal(allMixed.matrix.profiles,2);
assert.equal(JSON.stringify(allMixed.statuses),JSON.stringify([["draft",1],["published",1]]));
assert.equal(resolved.compareRosters(mixed,{era:"CITADEL",factions:["Example A","Example B"],filters:{profile_scope:"entity"}})[0].matrix.profiles,1);
assert.equal(resolved.compareRosters(mixed,{era:"CITADEL",factions:["Example A","Example B"],filters:{status:"draft"}})[0].states.core.hunter.profiles[0].path,"draft.md");
assert.equal(resolved.compareRosters(mixed,{era:"CITADEL",factions:["Example A","Example B"],filters:{status:"published",profile_scope:"unit"}})[0].matrix.profiles,0);

const scopedProfiles=[
  {path:"individual.md",profile_scope:"entity",physical_scale:"human",primary_role:"hunter"},
  {path:"formation.md",profile_scope:"unit",formation_scale:"element",primary_role:"hunter"},
  {path:"unresolved.md",primary_role:"hunter"}
];
const physical=buildMatrix(scopedProfiles,{rowAxis:"physical_scale",orders:{physical_scale:["human"]}});
assert.equal(physical.cells.human.hunter[0].path,"individual.md");
assert.equal(physical.cells["not-applicable"].hunter[0].path,"formation.md");
assert.equal(physical.cells.unclassified.hunter[0].path,"unresolved.md");
assert.equal(physical.unresolved,1);
assert.equal(physical.inapplicable,1);
const formation=buildMatrix(scopedProfiles,{rowAxis:"formation_scale",orders:{formation_scale:["element"]}});
assert.equal(formation.cells.element.hunter[0].path,"formation.md");
assert.equal(formation.cells["not-applicable"].hunter[0].path,"individual.md");
assert.equal(resolved.axesFor({profile_scope:"unit",physical_scale:"huge"},"physical_scale")[0],"not-applicable");
assert.equal(resolved.axesFor({profile_scope:"entity"},"physical_scale")[0],"unclassified");
for(const threat of ["1,2",[1,2],2.5,11,"02"]){
  assert.equal(resolved.axesFor({threat_rating:threat},"threat_rating")[0],"unclassified");
}
assert.equal(resolved.axesFor({threat_rating:0},"threat_rating")[0],"0");
assert.equal(resolved.axesFor({threat_rating:"not-applicable"},"threat_rating")[0],"not-applicable");
console.log("Unit card and roster core assertions passed");
