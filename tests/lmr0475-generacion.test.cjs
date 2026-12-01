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

// ── Revisión de Codex (PR #70) ──────────────────────────────────────────────
test('LMR0475 · Codex: una página sin ficha legible (escaneada) bloquea el archivo',()=>{
  const d=doc([sheet(),[]]);
  assert.throws(()=>ctx().parseReadingPdfLayout(d.pages,d.text),/página 2 no trae una ficha legible[\s\S]*No cargué datos/);
});

// Carga real de Residencial con PDF.js simulado (solo la extracción de texto).
function inspection(loc,med){
  // La ruta 1111-1 ordena la inspección antes que la hoja 9999-1: así la hoja de
  // generación llega a una parada creada en el mismo lote.
  const page=[item('HOJA DE INSPECCIONES A LECTURAS',150,780),item('RUTA 1111-1 RUTA FICTICIA',150,760),item('Localización:',20,600),item(loc,90,600),
    item('Medidor:',200,600),item(med,260,600),item('Total Inspecciones: 1',20,100)];
  return {pages:[page],text:page.map(i=>i.str).join('\n')};
}
function residential(prior=[]){
  const c=ctx(),alerts=[];
  const elements=Object.fromEntries(['readingPdfStatus','newRouteData','newRouteName','readingPdfReview','tabRoute'].map(id=>[id,{hidden:true,style:{},value:'',innerHTML:'',textContent:'',scrollIntoView(){}}]));
  const info={routeId:'residential-sintetico',name:'Jornada ficticia',date:'2026-01-15',sourceRoutes:[]};
  const memory=new Map([['reading',JSON.stringify({orders:prior,info})]]);
  let docs=[];
  Object.assign(c,{
    document:{getElementById:id=>elements[id]},
    localStorage:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)},
    readingOrders:JSON.parse(JSON.stringify(prior)),readingRouteInfo:info,readingRouteMeta:null,
    READING_MODE:'residencial',READING_KEY:'reading',READING_ROUTE_HISTORY_KEY:'history',localDateKey:()=>'2026-01-15',
    alert:m=>alerts.push(m),renderAll(){},hydrateReadingGps(){},switchReadingTab(){},showReadingToast(){},escapeHtml:String,
    saveReadingState:()=>memory.set('reading',JSON.stringify({orders:c.readingOrders,info:c.readingRouteInfo})),
    pdfjsLib:{GlobalWorkerOptions:{},getDocument:({data})=>{const d=docs[data];return {promise:Promise.resolve({numPages:d.pages.length,getPage:async n=>({getTextContent:async()=>({items:d.pages[n-1]})})})};}}
  });
  return {c,alerts,elements,memory,
    upload:async list=>{docs=list;await c.handleReadingPdfUpload({target:{value:'x',files:list.map((_,i)=>({name:'ficticio-'+i+'.pdf',arrayBuffer:async()=>i}))}});},
    orders:()=>JSON.parse(memory.get('reading')).orders};
}
const pending=(loc,med,extra={})=>({id:'read-'+loc,localizacion:loc,medidor:med,status:'pending',lectura:'',sourceRoute:'9999-1',sequence:1,originalSequence:1,...extra});

test('LMR0475 · Codex: dos hojas con distinto medidor de generación para la misma parada se rechazan',async()=>{
  const app=residential(),before=app.memory.get('reading');
  await app.upload([doc([sheet({gen:'7000002'})]),doc([sheet({gen:'7000009'})])]);
  assert.equal(app.alerts.length,1);
  assert.match(app.alerts[0],/medidores de generación distintos/);
  assert.equal(app.elements.readingPdfReview.hidden,true);
  app.c.confirmResidentialPdfImport();
  assert.equal(app.memory.get('reading'),before);
});

test('LMR0475 · Codex: completa el medidor de generación de una parada pendiente con el mismo 4Q',async()=>{
  const app=residential([pending('0900000475','7000001')]);
  await app.upload([doc([sheet()])]);
  assert.equal(app.alerts.length,0);
  assert.match(app.elements.readingPdfReview.innerHTML,/1 con medidor de generación agregado/);
  app.c.confirmResidentialPdfImport();
  const o=app.orders();
  assert.equal(o.length,1);
  assert.equal(o[0].medidorGeneracion,'7000002');
});

test('LMR0475 · Codex: corrige un medidor de generación pendiente y descarta su borrador de lectura',async()=>{
  const app=residential([pending('0900000475','7000001',{medidorGeneracion:'7000008',lecturaGeneracion:'55'})]);
  await app.upload([doc([sheet()])]);
  app.c.confirmResidentialPdfImport();
  const o=app.orders()[0];
  assert.equal(o.medidorGeneracion,'7000002');
  assert.equal(o.lecturaGeneracion,undefined);
});

test('LMR0475 · Codex: nunca cambia el medidor de generación de una parada con lectura guardada',async()=>{
  const app=residential([pending('0900000475','7000001',{status:'read',lectura:'123'})]),before=app.memory.get('reading');
  await app.upload([doc([sheet()])]);
  assert.equal(app.alerts.length,1);
  assert.match(app.alerts[0],/ya tiene una lectura guardada sin medidor de generación/);
  app.c.confirmResidentialPdfImport();
  assert.equal(app.memory.get('reading'),before);
});

test('LMR0475 · Codex: en un mismo lote, la inspección y la hoja de generación forman una sola parada nueva',async()=>{
  const app=residential();
  await app.upload([inspection('0900000475','7000001'),doc([sheet()])]);
  assert.equal(app.alerts.length,0,app.alerts.join('\n'));
  assert.match(app.elements.readingPdfReview.innerHTML,/1 medidores · 1 rutas · 1 nuevos · 0 repetidos · 0 corregidos/);
  assert.doesNotMatch(app.elements.readingPdfReview.innerHTML,/con medidor de generación agregado/);
  app.c.confirmResidentialPdfImport();
  const o=app.orders();
  assert.equal(o.length,1);
  assert.equal(o[0].medidorGeneracion,'7000002');
  assert.equal(o[0].sourceRoute,'1111-1','la inspección creó la parada y la hoja la completó');
});

test('LMR0475 · Codex: el historial de visitas guarda las dos mediciones',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../lectura.js'),'utf8');
  const start=src.indexOf('function archiveReadingEvent(');
  const fn=src.slice(start,src.indexOf('\n}\n',start)+2);
  const store=new Map(),records=[];
  const c=vm.createContext({
    readingRouteInfo:{routeId:'residential-1',name:'Ruta ficticia'},READING_MODE:'residencial',READING_HISTORY_KEY:'hist',
    loadJson:(k,d)=>store.has(k)?JSON.parse(store.get(k)):d,
    localStorage:{setItem:(k,v)=>store.set(k,v)},
    window:{CNFLStore:{putRecord:(ns,id,ev)=>{records.push({ns,ev});return Promise.resolve();}}}
  });
  vm.runInContext(fn,c);
  c.archiveReadingEvent({localizacion:'0900000475',medidor:'7000001',lectura:'123',medidorGeneracion:'7000002',lecturaGeneracion:'45',status:'read',readAt:'2026-01-15T15:00:00.000Z'});
  c.archiveReadingEvent({localizacion:'0900000476',medidor:'7000003',lectura:'9',status:'read',readAt:'2026-01-15T15:05:00.000Z'});
  const hist=JSON.parse(store.get('hist'));
  assert.equal(hist[1].medidorGeneracion,'7000002');
  assert.equal(hist[1].lecturaGeneracion,'45');
  assert.equal(hist[0].medidorGeneracion,undefined,'las paradas comunes no cambian');
  assert.equal(records[0].ns,'residential-reading-events');
  assert.equal(records[0].ev.lecturaGeneracion,'45');
});
