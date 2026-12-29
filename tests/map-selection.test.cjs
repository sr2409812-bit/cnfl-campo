const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../mapa.js'),'utf8');

// Exercise the production render/click handlers with Leaflet's documented
// event dispatch contract: paths bubble by default, markers do not.
function setup({type='cortes',numbered=false,cluster=false,routeMode=false}={}){
  const rows=[{type,loc:'test-1',label:'Orden de prueba',lat:9.93,lon:-84.08,done:false}];
  if(cluster)rows.push({...rows[0],loc:'test-2'});
  const markers=[];
  const node=()=>({textContent:'',hidden:true,children:[],classList:{toggle(){}},
    setAttribute(){},append(...items){this.children.push(...items)},replaceChildren(){this.children=[]}});
  const elements=new Map();
  const document={createElement:node,querySelectorAll:()=>[],getElementById(id){
    if(!elements.has(id))elements.set(id,node());return elements.get(id);
  }};
  const map={getZoom:()=>15,project:p=>p};
  const L={layerGroup:()=>({addTo(){return this},remove(){},eachLayer(){}}),
    divIcon:options=>options,polyline:()=>({addTo(){return this}})};
  for(const kind of ['marker','circleMarker'])L[kind]=(coords,options)=>{
    const marker={options:{bubblingMouseEvents:kind==='circleMarker',...options},
      on(event,handler){this[event]=handler;return this},addTo(){markers.push(this);return this}};
    return marker;
  };
  const ctx={document,L,map,layer:null,routeLayer:null,shown:[],preview:null,manualTrace:null,
    selectedKey:null,clusterKeys:null,routeMode,manualKeys:numbered?[type+':test-1']:[],
    type,pendingOnly:false,count:node(),list:node(),selectedPanel:node(),
    names:{[type]:type},colors:{[type]:'#F26C21'},syncManual(){},
    visibleRows:()=>rows,manualStops:()=>numbered?[rows[0]]:[],renderManual(){},
    key:o=>o.type+':'+o.loc,
    renderSelection(){ctx.selectedPanel.hidden=!(ctx.selectedKey||ctx.clusterKeys)},
    addManual(o){ctx.manualKeys.push(ctx.key(o));ctx.render()},
    toggleManualStop(o){const k=ctx.key(o),i=ctx.manualKeys.indexOf(k);if(i>=0){ctx.manualKeys.splice(i,1);ctx.render();}else{ctx.addManual(o);}},
    window:{CNFLMapClusters:{group:()=>cluster?[rows]:rows.map(o=>[o])}}};
  ctx.routeKeys=()=>ctx.manualKeys;
  vm.createContext(ctx);
  vm.runInContext(source.slice(source.indexOf('  function render(){'),source.indexOf('  function clearPreview(){')),ctx);
  // Run the actual background click handler from the application as well.
  ctx.map.on=(event,handler)=>{ctx.backgroundClick=handler};
  vm.runInContext(source.match(/map\.on\('click',.*?;\}\);/)[0],ctx);
  ctx.render();
  return {ctx,markers,tap(marker){marker.click();if(marker.options.bubblingMouseEvents)ctx.backgroundClick()}};
}

for(const type of ['cortes','demanda','residencial','notificaciones']){
  test(type+': un toque mantiene abierta la orden; tocar el fondo la cierra',()=>{
    const {ctx,markers,tap}=setup({type});
    tap(markers[0]);
    assert.equal(ctx.selectedKey,type+':test-1');
    assert.equal(ctx.selectedPanel.hidden,false);
    ctx.backgroundClick();
    assert.equal(ctx.selectedKey,null);
    assert.equal(ctx.selectedPanel.hidden,true);
  });
}
test('un punto numerado mantiene su ficha abierta',()=>{
  const {ctx,markers,tap}=setup({numbered:true});tap(markers[0]);
  assert.equal(ctx.selectedPanel.hidden,false);
});
test('un grupo mantiene abierta la lista de órdenes cercanas',()=>{
  const {ctx,markers,tap}=setup({cluster:true});tap(markers[0]);
  assert.equal(ctx.clusterKeys.length,2);
  assert.equal(ctx.selectedPanel.hidden,false);
});
test('armar ruta agrega y quita en 1 toque sin abrir la ficha sobre el mapa',()=>{
  const {ctx,markers,tap}=setup({routeMode:true});
  tap(markers[0]);
  assert.deepEqual(ctx.manualKeys,['cortes:test-1']);
  assert.equal(ctx.selectedPanel.hidden,true);
  tap(markers[0]);
  assert.deepEqual(ctx.manualKeys,[]);
  assert.equal(ctx.selectedPanel.hidden,true);
});

test('agregar desde un grupo largo conserva el desplazamiento y todas las opciones',()=>{
  const rows=Array.from({length:25},(_,i)=>({loc:String(i),label:'Orden '+i,done:false}));
  const panel={scrollTop:420,hidden:false,set innerHTML(value){this.scrollTop=0;choices.children=[];}};
  const choices={children:[],append(b){this.children.push(b)}};
  const close={};
  const ctx={selectedPanel:panel,clusterKeys:rows.map(o=>o.loc),routeMode:true,
    visibleRows:()=>rows,key:o=>o.loc,routeKeys:()=>ctx.saved,
    saved:[],focusJob(){throw Error('No debe salir del grupo al agregar');},
    addManual(o){ctx.saved.push(o.loc);ctx.renderCluster();},
    toggleManualStop(o){const i=ctx.saved.indexOf(o.loc);if(i>=0){ctx.saved.splice(i,1);ctx.renderCluster();}else{ctx.addManual(o);}},
    document:{getElementById:id=>id==='clusterChoices'?choices:close,createElement:()=>({})}};
  vm.createContext(ctx);
  vm.runInContext(source.slice(source.indexOf('  function renderCluster(){'),source.indexOf('  function renderSelection(){')),ctx);
  ctx.renderCluster();
  choices.children[20].onclick();
  assert.equal(panel.scrollTop,420);
  assert.equal(panel.hidden,false);
  assert.equal(choices.children.length,25);
  assert.deepEqual(ctx.saved,['20']);
  assert.match(choices.children[20].textContent,/#1 .*EN RUTA/);
});
