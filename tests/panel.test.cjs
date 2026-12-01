const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
// Los módulos se publican en globalThis al no haber ventana (como en el teléfono en window).
const journey=require('../journey.js');
const sw=require('../operational-capture-switch.js');
const timer=require('../operational-timer.js');
const panel=require('../panel.js');
const ROOT=path.join(__dirname,'..');

function memory(initial={}){
  const rows=new Map(Object.entries(initial));
  return {getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k),rows};
}
const T=s=>new Date('2026-11-30T'+s+':00.000-06:00');
const key=n=>'ord_'+crypto.createHash('md5').update('ficticio-'+n).digest('hex');
let seq=0;
function completed(journeyId,at,n){
  const iso=at.toISOString();
  return {schemaVersion:1,eventId:'e'+(++seq),journeyId,module:'demanda',operationalDay:'2026-11-30',orderKey:key(n),
    eventType:'order_completed',at:iso,recordedAt:iso,source:'reading-ui',quality:'observed'};
}
// Jornada ficticia de Demanda: inicio 08:00, órdenes a las 08:10, 08:22, 08:30 y 09:10 (40 min: atípica).
function fixture({switchOn=true}={}){
  const s=memory({cnfl_reading_orders_v2:JSON.stringify({routeInfo:{routeId:'reading-1',name:'Ruta ficticia'},orders:[{status:'read'},{status:'read'},{status:'read'},{status:'read'},{status:'pending'}]})});
  sw.setEnabled(s,switchOn,T('07:59'));
  const j=journey.begin(s,'demanda',T('07:59'));
  if(switchOn)timer.start(s,{now:T('08:00')});
  else s.setItem('cnfl_operation_timer_v1',JSON.stringify({version:1,timers:{[j.id]:{module:'demanda',startedAt:T('08:00').toISOString(),startSource:'map',pauses:[]}}}));
  const ev=[completed(j.id,T('08:10'),1),completed(j.id,T('08:22'),2),completed(j.id,T('08:30'),3),completed(j.id,T('09:10'),4)];
  s.setItem('cnfl_operation_events_v1',JSON.stringify({version:1,events:ev}));
  return {s,j};
}

test('panel: jornada en curso con avance y tiempos por orden (atípica > 2× mediana)',()=>{
  const {s}=fixture();
  const d=panel.build(s,{nowMs:T('09:20').getTime()});
  assert.equal(d.available,true);assert.equal(d.switchOn,true);
  assert.deepEqual({...d.current.progress},{total:5,done:4,pending:1,routeName:'Ruta ficticia'});
  const t=d.current.times.summary;
  assert.deepEqual([...t.durationsMs].map(x=>x/60000),[10,12,8,40]);
  assert.equal(t.medianMs,11*60000);
  assert.equal(t.currentOrderMs,10*60000);
  assert.deepEqual(d.current.times.bars.map(b=>b.atypical),[false,false,false,true]);
  assert.equal(d.history.length,0);
});

test('panel: una jornada cerrada queda en el historial y su tiempo no sigue corriendo',()=>{
  const {s}=fixture();
  journey.close(s,{total:5,done:4,pending:1},T('09:30'));
  const a=panel.build(s,{nowMs:T('10:00').getTime()}),b=panel.build(s,{nowMs:T('18:00').getTime()});
  assert.equal(a.current,null);
  assert.equal(a.history.length,1);assert.equal(a.history[0].closed,true);
  assert.equal(a.history[0].summary.effectiveMs,90*60000);
  assert.equal(b.history[0].summary.effectiveMs,90*60000,'no crece con la hora');
});

test('panel: una jornada archivada sin cerrar termina en su última orden',()=>{
  const {s,j}=fixture();
  // Datos viejos: la jornada quedó en el historial sin finishedAt.
  s.setItem('cnfl_journeys_v1',JSON.stringify({active:null,history:[{...j,step:'work'}]}));
  const d=panel.build(s,{nowMs:T('20:00').getTime()});
  assert.equal(d.history[0].closed,false);
  assert.equal(d.history[0].summary.effectiveMs,70*60000);
});

test('panel: con la medición apagada lo indica y no inventa tiempos',()=>{
  const {s}=fixture({switchOn:false});
  const d=panel.build(s,{nowMs:T('09:20').getTime()});
  assert.equal(d.switchOn,false);
  assert.equal(panel.fmtDate('2026-11-30'),'30 nov 2026');
  const src=fs.readFileSync(path.join(ROOT,'panel.js'),'utf8');
  assert.ok(src.includes("card('Medición apagada')"));
});

test('panel: solo lee, sin HTML dinámico, sin GPS ni red',()=>{
  const src=fs.readFileSync(path.join(ROOT,'panel.js'),'utf8');
  assert.ok(!/innerHTML|insertAdjacentHTML/.test(src),'solo createElement/textContent');
  assert.ok(!/setItem|removeItem|indexedDB/.test(src),'no escribe almacenamiento');
  assert.ok(!/geolocation|fetch\(|XMLHttpRequest/.test(src),'sin GPS ni red');
});

test('panel: página, accesos y precarga',()=>{
  const html=fs.readFileSync(path.join(ROOT,'panel.html'),'utf8');
  const order=['journey.js?v=','operational-capture-switch.js?v=','operational-timer.js?v=','panel.js?v='].map(x=>html.indexOf(x));
  assert.ok(order.every(i=>i>0)&&order.every((i,k)=>!k||i>order[k-1]),'orden de scripts');
  assert.ok(html.includes('id="panel"'));
  const sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
  const core=sw.slice(sw.indexOf('CORE_ASSETS'),sw.indexOf('OPTIONAL_ASSETS'));
  assert.ok(core.includes("'./panel.html'")&&core.includes("'./panel.js'"));
  assert.ok(fs.readFileSync(path.join(ROOT,'campo-shell.js'),'utf8').includes('<a href="panel.html" data-module="panel">'));
  assert.ok(fs.readFileSync(path.join(ROOT,'campo.html'),'utf8').includes('href="panel.html"'));
  assert.ok(fs.readFileSync(path.join(ROOT,'operational-timer-ui.js'),'utf8').includes("more.href='panel.html'"));
  const css=fs.readFileSync(path.join(ROOT,'journey.css'),'utf8');
  assert.ok(css.includes('body.cnfl-in-journey .cnfl-global-drawer a[data-module]:not([data-module="jornada"]):not([data-module="panel"])'),'el panel queda en el menú durante la jornada');
});

// ── Revisión de Codex (PR #71) ──────────────────────────────────────────────
test('panel · Codex: una pausa después de la última orden no invalida una jornada archivada',()=>{
  const {s,j}=fixture();
  timer.setPaused(s,true,{now:T('09:15')});           // pausa después de la última orden (09:10)
  s.setItem('cnfl_journeys_v1',JSON.stringify({active:null,history:[{...j,step:'work'}]}));
  const d=panel.build(s,{nowMs:T('20:00').getTime()});
  assert.equal(d.history[0].summary.quality,'observed');
  assert.equal(d.history[0].summary.effectiveMs,70*60000);
  assert.equal(d.history[0].summary.medianMs,11*60000);
});

test('panel · Codex: una marca posterior a «ahora» sigue siendo reloj alterado',()=>{
  const {s,j}=fixture();
  const all=JSON.parse(s.getItem('cnfl_operation_timer_v1'));
  all.timers[j.id].pauses.push([T('23:00').toISOString(),null]);
  s.setItem('cnfl_operation_timer_v1',JSON.stringify(all));
  s.setItem('cnfl_journeys_v1',JSON.stringify({active:null,history:[{...j,step:'work'}]}));
  assert.equal(panel.build(s,{nowMs:T('20:00').getTime()}).history[0].summary.quality,'invalid_timing');
});

test('panel · Codex: «Continuar trabajo» retoma el mapa si la ruta no está armada, como Mi jornada',()=>{
  const today=journey.stamp();
  const j={module:'demanda',date:today,step:'map'};
  assert.equal(panel.destination(journey,j,{done:0}),'mapa.html?tipo=demanda&volver=demanda&jornada=1');
  assert.equal(panel.destination(journey,j,{done:2}),'lectura.html?jornada=1');
  assert.equal(panel.destination(journey,{...j,step:'work'},{done:0}),'lectura.html?jornada=1');
  assert.equal(panel.destination(journey,{...j,date:'2000-01-01',step:'work'},{done:0}),'lectura.html?jornada=1&continuar_anterior=1');
  const home=fs.readFileSync(path.join(ROOT,'campo.html'),'utf8');
  assert.ok(home.includes("const toMap=active.step==='map'&&!(j.progress(localStorage,active.module).done>0);"),'misma regla que Mi jornada');
});
