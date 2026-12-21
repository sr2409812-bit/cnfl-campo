const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

// Datos ficticios. «Procesar Texto» (Cortes) no puede cambiar la jornada activa
// si el texto pegado no pasa la validación.
const fila=n=>({orden:String(90000000+n),nis:String(70000000+n),loc:String(2010000000+n),med:String(800000+n)});
function texto(filas){
  const col=k=>filas.map(f=>f[k]);
  const rep=v=>filas.map(()=>v);
  return [...col('orden'),'Orden',...col('loc'),'Localización',...col('med'),'Medidor',...rep('1'),'Pendientes',
    ...rep('1,000.00'),'Monto Total',...rep('DIRECCION FICTICIA'),'Dirección',...rep('CLIENTE FICTICIO'),'Nombre',
    'NISE',...col('nis'),...rep('TR - RESIDENCIAL'),'Plan'].join('\n');
}
function setup(orders,raw){
  const saved=new Map([['cnfl_work_orders',JSON.stringify(orders)]]);
  const elements=new Map([['rawOrdersText',{value:raw}]]);
  const alerts=[];
  const context=vm.createContext({
    window:{},console:{error(){},warn(){},log(){}},
    document:{addEventListener(){},getElementById:id=>elements.get(id)||null,querySelectorAll:()=>[]},
    localStorage:{getItem:id=>saved.get(id)||null,setItem:(id,value)=>saved.set(id,value),removeItem:id=>saved.delete(id)},
    addEventListener(){},confirm:()=>true,alert:text=>alerts.push(text)
  });
  context.window=context;
  context.initialOrders=orders;
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),context);
  vm.runInContext('workOrders=initialOrders',context);
  // Sustituir solo renderizado; lector, validación y almacenamiento son los reales.
  for(const name of ['renderOrders','updateLiquidation','updateTgCommandsCount','setRouteFilter','archiveOrdersToHistory','showToast'])context[name]=()=>{};
  return {context,saved,alerts,active:()=>vm.runInContext('workOrders',context)};
}
const jornada=()=>[1,2,3].map(n=>({id:'ord-'+fila(n).orden,orden:fila(n).orden,nis:fila(n).nis,localizacion:fila(n).loc,medidor:fila(n).med,status:n<3?'cortado':'pending',lectura:n<3?'15':''}));

test('texto rechazado: la jornada activa y sus resultados quedan intactos, también al marcar la siguiente orden',async()=>{
  // La orden 3 viene repetida (como al pasar de página en un STR5080, #37): se rechaza.
  const app=setup(jornada(),texto([fila(3),fila(3),fila(4)]));
  await app.context.processRawOrders();
  assert.match(app.alerts.join(' '),/No cargué el texto/);
  assert.deepEqual(app.active().map(o=>o.orden),jornada().map(o=>o.orden));

  app.context.setOrderStatus('ord-'+fila(3).orden,'cortado');
  const saved=JSON.parse(app.saved.get('cnfl_work_orders'));
  assert.deepEqual(saved.map(o=>[o.orden,o.status,o.lectura]),[
    [fila(1).orden,'cortado','15'],[fila(2).orden,'cortado','15'],[fila(3).orden,'cortado','']
  ]);
});

test('texto válido: se carga como antes',async()=>{
  const app=setup([],texto([fila(1),fila(2)]));
  await app.context.processRawOrders();
  assert.deepEqual(app.alerts,[]);
  assert.deepEqual(JSON.parse(app.saved.get('cnfl_work_orders')).map(o=>o.orden),[fila(1).orden,fila(2).orden]);
});
