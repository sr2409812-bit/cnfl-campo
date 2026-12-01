const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const journey=require('../journey.js');

// Auditoría semanal 2026-W48: la etapa 2a (PR #63) agregó closedFromStep,
// closeReason y summary.routeName a cnfl_journeys_v1. Esta prueba verifica,
// solo con datos ficticios, que esos campos sobreviven al respaldo y a la
// restauración de backup.js sin cambiar un byte ni tocar otras claves.
const backupCode=fs.readFileSync(path.join(__dirname,'../backup.js'),'utf8');

function memory(initial={}){
  const rows=new Map(Object.entries(initial));
  return {get length(){return rows.size},key:i=>[...rows.keys()][i],
    getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,String(v)),removeItem:k=>rows.delete(k),rows};
}
function backupPage(storage){
  const elements=new Map(),blobs=[];
  const el=id=>{
    if(!elements.has(id))elements.set(id,{textContent:'',disabled:false,style:{display:'none'},classList:{toggle(){}}});
    return elements.get(id);
  };
  const ctx=vm.createContext({
    document:{getElementById:el,addEventListener(){},
      createElement:()=>({click(){},remove(){}}),body:{appendChild(){}}},
    localStorage:storage,
    window:{CNFLStore:{snapshot:async()=>{},exportDb:async()=>({kv:[],records:[]}),
      importDb:async()=>{},counts:async()=>({available:true,records:0,kv:0})}},
    location:{origin:'https://example.invalid'},confirm:()=>true,console,
    Blob,URL:{createObjectURL:b=>{blobs.push(b);return 'blob:test'},revokeObjectURL(){}},
    setTimeout(){},Date
  });
  vm.runInContext(backupCode,ctx);
  return {ctx,el,blobs};
}
// Jornada ficticia: un día cerrado al siguiente ('next-day') y otro cerrado por el usuario.
function syntheticJourneys(){
  const s=memory();
  journey.begin(s,'demanda',new Date('2026-01-05T14:00:00Z'));
  journey.step(s,'work',new Date('2026-01-05T15:00:00Z'));
  journey.close(s,{total:4,done:2,pending:2,routeName:'Ruta ficticia A'},new Date('2026-01-06T13:00:00Z'),'next-day');
  journey.begin(s,'cortes',new Date('2026-01-06T13:05:00Z'));
  journey.close(s,{total:3,done:3,pending:0,routeName:'Ruta ficticia B'},new Date('2026-01-06T20:00:00Z'),'user');
  return s.getItem(journey.KEY);
}

test('respaldo y restauración conservan exactos los campos de cierre de la etapa 2a',async()=>{
  const value=syntheticJourneys();
  const parsed=JSON.parse(value);
  assert.equal(parsed.active.closeReason,'user');
  assert.equal(parsed.history[0].closeReason,'next-day');
  assert.equal(parsed.history[0].closedFromStep,'work');
  assert.equal(parsed.history[0].summary.routeName,'Ruta ficticia A');

  const phoneA=memory({[journey.KEY]:value,cnfl_work_orders:'[{"orden":"FICTICIA-1"}]'});
  const a=backupPage(phoneA);
  await a.ctx.exportBackup();
  assert.equal(a.blobs.length,1,a.el('exportStatus').textContent);
  const exported=await a.blobs[0].text();
  assert.equal(JSON.parse(exported).items[journey.KEY],value);

  const phoneB=memory({cnfl_other_state:'sin cambios'});
  const b=backupPage(phoneB);
  await b.ctx.prepareRestore({target:{files:[{name:'respaldo-ficticio.json',text:async()=>exported}]}});
  assert.equal(b.el('restoreBtn').disabled,false,b.el('restoreStatus').textContent);
  await b.ctx.restoreBackup();
  assert.equal(phoneB.getItem(journey.KEY),value);
  assert.equal(phoneB.getItem('cnfl_other_state'),'sin cambios');

  const saved=journey.saved(phoneB);
  assert.ok(Array.isArray(saved)&&saved.length>=2,'las jornadas restauradas deben verse en Jornadas guardadas');
});
