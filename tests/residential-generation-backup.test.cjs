const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

// Auditoría 2026-W49: el lector LMR0475 (PR #70) guarda dos campos nuevos en la
// lectura residencial: medidorGeneracion y lecturaGeneracion, también en el
// historial de visitas. Esta prueba comprueba, solo con datos ficticios, que el
// respaldo los exporta y que la restauración los devuelve sin cambios.
const code=fs.readFileSync(path.join(__dirname,'../backup.js'),'utf8');

function phone(initial={}){
  const values=new Map(Object.entries(initial));
  const elements=new Map();
  const el=id=>{
    if(!elements.has(id))elements.set(id,{textContent:'',disabled:false,style:{display:'none'},classList:{toggle(){}}});
    return elements.get(id);
  };
  const storage={
    get length(){return values.size},
    key:i=>[...values.keys()][i],
    getItem:k=>values.get(k)??null,
    setItem(k,v){values.set(k,String(v))},
    removeItem:k=>values.delete(k)
  };
  const blobs=[];
  class FakeBlob{constructor(parts){this.text=parts.join('');blobs.push(this.text);}}
  const context=vm.createContext({
    document:{getElementById:el,addEventListener(){},createElement:()=>({click(){},remove(){}}),body:{appendChild(){}}},
    localStorage:storage,
    window:{CNFLStore:{snapshot:async()=>{},exportDb:async()=>({kv:[],records:[]}),importDb:async()=>{},counts:async()=>({available:true,records:0,kv:0})}},
    location:{origin:'https://example.test'},confirm:()=>true,console,
    Blob:FakeBlob,URL:{createObjectURL:()=>'blob:test',revokeObjectURL(){}},setTimeout(){},
    Date
  });
  vm.runInContext(code,context);
  return {context,el,values,blobs};
}

// Datos ficticios, iguales a los de tests/lmr0475-generacion.test.cjs.
const residential={orders:[
  {localizacion:'0900000475',medidor:'7000001',medidorGeneracion:'7000002',lectura:'1234',lecturaGeneracion:'567',status:'read'},
  {localizacion:'0900000476',medidor:'7000003',medidorGeneracion:'7000004',status:'pending'}
]};
const history=[{localizacion:'0900000475',medidor:'7000001',medidorGeneracion:'7000002',lectura:'1234',lecturaGeneracion:'567'}];

test('respaldo LMR0475: exporta y restaura las dos mediciones de generación distribuida',async()=>{
  const origen=phone({
    cnfl_residential_reading_v1:JSON.stringify(residential),
    cnfl_residential_history_v1:JSON.stringify(history)
  });
  await origen.context.exportBackup();
  assert.match(origen.el('exportStatus').textContent,/2 residencial/);
  assert.equal(origen.blobs.length,1);
  const archivo=JSON.parse(origen.blobs[0]);

  const destino=phone();
  await destino.context.prepareRestore({target:{files:[{name:'respaldo.json',text:async()=>JSON.stringify(archivo)}]}});
  assert.match(destino.el('restoreStatus').textContent,/2 residencial/);
  await destino.context.restoreBackup();

  assert.deepEqual(JSON.parse(destino.values.get('cnfl_residential_reading_v1')),residential);
  assert.deepEqual(JSON.parse(destino.values.get('cnfl_residential_history_v1')),history);
});
