// Editorial identity only. No simulation, promotion or canonical activation.
const fail=m=>{throw Error('Character identity: '+m)};
const exact=(o,keys)=>{if(!o||Object.getPrototypeOf(o)!==Object.prototype||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))fail('campos incompatibles')};
const str=(x,max=600)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const list=(x,min,max)=>Array.isArray(x)&&x.length>=min&&x.length<=max&&x.every(v=>str(v))&&new Set(x.map(v=>v.trim().toLowerCase())).size===x.length;
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
export function compileCharacterIdentities(c,records){
 if(!Array.isArray(records)||records.length>20000)fail('catálogo inválido');
 const seen=new Set(),out=[];
 for(const r of records){
  exact(r,['id','history','occupation','personality','goals','fears','values','limits','voice','knowledge','secrets','relationships']);
  const npc=c.characters.find(n=>n.id===r.id);
  if(!npc||seen.has(r.id)||npc.tier==='C')fail('identidad inexistente, duplicada o ambiental');
  seen.add(r.id);
  const min=npc.tier==='A'?2:1;
  if(!str(r.history,6000)||!str(r.occupation,160)||!str(r.voice,600))fail('biografía incompleta');
  for(const k of ['personality','goals','fears','values','limits'])if(!list(r[k],min,12))fail('rasgos incompletos: '+k);
  if(!Array.isArray(r.knowledge)||r.knowledge.length>100||!Array.isArray(r.secrets)||r.secrets.length>30||!Array.isArray(r.relationships)||r.relationships.length>100)fail('listas inválidas');
  const facts=new Set();
  for(const k of r.knowledge){
   exact(k,['factId','source','certainty']);
   if(!c.facts.some(f=>f.id===k.factId)||facts.has(k.factId)||!str(k.source)||!['witness','document','testimony','rumor'].includes(k.certainty))fail('conocimiento inválido');
   facts.add(k.factId);
  }
  const secrets=new Set();
  for(const s of r.secrets){exact(s,['id','description','disclosureCondition']);if(!str(s.id,80)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.id)||secrets.has(s.id)||!str(s.description,2000)||!str(s.disclosureCondition))fail('secreto inválido');secrets.add(s.id)}
  const relations=new Set();
  for(const rel of r.relationships){
   exact(rel,['targetId','history','attitude']);
   if(rel.targetId===r.id||relations.has(rel.targetId)||!c.characters.some(n=>n.id===rel.targetId)||!str(rel.history,2000)||!['friendly','neutral','hostile','conflicted'].includes(rel.attitude))fail('relación inválida');
   relations.add(rel.targetId);
  }
  out.push(JSON.parse(JSON.stringify(r)));
 }
 for(const npc of c.characters)if(npc.tier!=='C'&&!seen.has(npc.id))fail('falta identidad: '+npc.id);
 return freeze(out);
}
