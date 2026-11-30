const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

// Hoja LMR0475 enteramente sintética: posiciones parecidas a las de PDF.js, datos inventados.
const item=(str,x,y)=>({str,transform:[1,0,0,1,x,y]});
function sheet({loc='0900000475',q4='7000001',gen='7000002',dropGen=false,twoLoc=false}={}){
  const page=[
    item('HOJA DE LECTURAS',200,767),item('MEDIDOR DE GENERACIÓN DISTRIBUIDA',142,752),
    item('Nombre Físico:',434,747),item('LMR0475',522,749),
    item('Localización:',23,653),item(loc,93,652),
    item('Contrato:',175,651),item('654321',226,651),item('Tarifa:',291,651),item('TG',328,652),
    item('Ruta:',25,632),item('RUTA 9999-1 RUTA FICTICIA',93,633),
    item('Dirección:',24,591),item('DIRECCION FICTICIA (GENERACION DISTRIBUIDA)',94,590),
    item('Unidad',58,521),item('Lectura',436,523),
    item('Medidor 4Q:',51,498),item(q4,302,494),
    item('COD.3 o 20 Energía Depositada (Inyectada):',52,479),
    item('Medidor Generación:',52,459),
    item('Energía Generada:',55,438),item('Observación:',25,404)
  ];
  if(!dropGen)page.push(item(gen,302,456));
  if(twoLoc)page.push(item('Localización:',23,380),item('0900000476',93,379));
  return page;
}
const doc=pages=>({pages,text:pages.flat().map(i=>i.str).join('\n')});
function ctx(){const c=vm.createContext({console:{log(){},error(){}}});vm.runInContext(fs.readFileSync(path.join(__dirname,'../lectura-pdf-v4.js'),'utf8'),c);return c;}

test('LMR0475: una ficha da una parada con Medidor 4Q y Medidor Generación (nunca el Contrato)',()=>{
  const d=doc([sheet()]);const c=ctx();
  const r=c.parseReadingPdfLayout(d.pages,d.text);
  assert.equal(r.parser,'lmr0475-gd-strict');
  assert.deepEqual(JSON.parse(JSON.stringify(r.rows)),[{localizacion:'0900000475',medidor:'7000001',medidorGeneracion:'7000002'}]);
  assert.equal(c.readingPdfRouteCode('x.pdf',d.text),'9999-1');
});

test('LMR0475: varias páginas, una ficha por página',()=>{
  const d=doc([sheet(),sheet({loc:'0900000476',q4:'7000003',gen:'7000004'})]);
  const r=ctx().parseReadingPdfLayout(d.pages,d.text);
  assert.equal(r.rows.length,2);assert.equal(r.expectedCount,2);
  assert.equal(r.rows[1].medidorGeneracion,'7000004');
});

test('LMR0475: bloquea fichas incompletas, ambiguas o repetidas',()=>{
  const bad=[
    [sheet({dropGen:true})],
    [sheet({twoLoc:true})],
    [sheet({q4:'7000001',gen:'7000001'})],
    [sheet(),sheet()]
  ];
  for(const pages of bad){
    const d=doc(pages);
    assert.throws(()=>ctx().parseReadingPdfLayout(d.pages,d.text),/LMR0475[\s\S]*No cargué datos/);
  }
});

test('LMR0475: Demanda la rechaza y la manda a Lectura residencial',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../lectura-pdf-v4.js'),'utf8');
  assert.ok(src.includes("READING_MODE !== 'residencial' && parsed.parser === 'lmr0475-gd-strict'"));
  assert.ok(src.includes('se carga en Lectura residencial'));
});

test('LMR0475: la orden residencial guarda el segundo medidor y la tarjeta pide las dos lecturas',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../lectura-pdf-v4.js'),'utf8');
  assert.ok(src.includes('if (row.medidorGeneracion) item.medidorGeneracion = row.medidorGeneracion;'));
  const ux=fs.readFileSync(path.join(__dirname,'../lectura-ux.js'),'utf8');
  assert.ok(ux.includes('id="cnflResidentialGenerationInput"'));
  assert.ok(ux.includes("saveResidentialReadingDraft(generation.value, 'lecturaGeneracion')"));
});

test('Residencial: un PDF que no se reconoce no frena a los demás y se nombra en la revisión',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../lectura-pdf-v4.js'),'utf8');
  assert.ok(src.includes("const partialAllowed = READING_MODE === 'residencial' && files.length > 1;"));
  assert.ok(src.includes('failed.push({fileName:file.name, message});'));
  assert.ok(src.includes("throw new Error('No cargué ningún PDF. '"));
});
