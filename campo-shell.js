(function(){
  const APP_VERSION='v83';
  const path=(location.pathname.split('/').pop()||'index.html').toLowerCase();
  const moduleName=path==='index.html'?'cortes':path==='lectura.html'?'demanda':path==='lectura-residencial.html'?'residencial':path==='notificaciones.html'?'notificaciones':path==='mapa.html'?'mapa':path==='hoy.html'?'hoy':path==='backup.html'?'respaldo':'';

  function clearNode(node){
    if(!node)return;
    if(typeof node.replaceChildren==='function')node.replaceChildren();
    else{node.textContent='';if(Array.isArray(node.children))node.children.length=0;}
  }
  function mk(tag,cls,text){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!==undefined)n.textContent=text;
    return n;
  }
  function countValidGps(){
    try{
      const cache=JSON.parse(localStorage.getItem('cnfl_geocache')||'{}');
      if(!cache||typeof cache!=='object')return 0;
      return Object.values(cache).filter(g=>g&&g.status!=='conflict'&&Number.isFinite(Number(g.lat))&&Number.isFinite(Number(g.lon))).length;
    }catch(_){return 0;}
  }

  document.body.classList.add('cnfl-unified');
  if(moduleName) document.body.classList.add('cnfl-module-'+moduleName);

  let menu=document.getElementById('cnflGlobalMenu');
  let drawer=document.getElementById('cnflGlobalDrawer');
  let scrim=document.getElementById('cnflGlobalScrim');

  if(!menu){
    menu=document.createElement('button');
    menu.id='cnflGlobalMenu';
    menu.className='cnfl-global-menu';
    menu.setAttribute('aria-label','Abrir menú de CNFL Campo');
    menu.innerHTML='<i class="fa-solid fa-bars"></i>';
    document.body.appendChild(menu);
  }

  const moduleHeader=document.querySelector('.topbar, .app-header');
  if(moduleHeader && menu && !moduleHeader.contains(menu)){
    moduleHeader.insertBefore(menu,moduleHeader.firstChild);
  }
  menu.classList.add('cnfl-menu-in-header');

  if(!drawer){
    drawer=document.createElement('aside');
    drawer.id='cnflGlobalDrawer';
    drawer.className='cnfl-global-drawer';
    drawer.innerHTML=
      '<div class="drawer-brand">'+
        '<div class="drawer-logo"><i class="fa-solid fa-bolt"></i></div>'+
        '<div><div class="drawer-title">CNFL CAMPO</div><div class="drawer-sub">CENTRO DE CONTROL</div></div>'+
      '</div>'+
      '<div id="cnflDrawerJourney"></div>'+
      '<a href="campo.html?inicio=1" data-module="jornada"><i class="fa-solid fa-calendar-day"></i><span>Mi jornada</span></a>'+
      '<div id="cnflDrawerQuick"></div>'+
      '<div class="drawer-label drawer-modules-label">TIPO DE TRABAJO</div>'+
      '<a href="index.html" data-module="cortes"><i class="fa-solid fa-bolt"></i><span>Cortes</span></a>'+
      '<a href="lectura.html" data-module="demanda"><i class="fa-solid fa-gauge-high"></i><span>Lectura de demanda</span></a>'+
      '<a href="lectura-residencial.html" data-module="residencial"><i class="fa-solid fa-house-signal"></i><span>Lectura residencial</span></a>'+
      '<a href="notificaciones.html" data-module="notificaciones"><i class="fa-solid fa-file-signature"></i><span>Notificaciones</span></a>'+
      '<a href="mapa.html" data-module="mapa"><i class="fa-solid fa-map-location-dot"></i><span>Mapa general</span></a>'+
      '<div id="cnflDrawerTimerSlot"></div>'+
      '<div class="drawer-spacer"></div>'+
      '<div id="cnflDrawerHealth"></div>'+
      '<a href="backup.html" data-module="respaldo"><i class="fa-solid fa-shield-halved"></i><span>Respaldo</span></a>'+
      '<div class="drawer-footer"><span>CNFL Campo · '+APP_VERSION+'</span><button id="cnflDrawerReload" class="drawer-reload-btn" type="button">Actualizar</button></div>';
    document.body.appendChild(drawer);
  }

  if(!scrim){
    scrim=document.createElement('div');
    scrim.id='cnflGlobalScrim';
    scrim.className='cnfl-global-scrim';
    document.body.appendChild(scrim);
  }

  function setMenuIcon(open){
    menu.textContent=open?'✕':'☰';
    menu.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú');
    menu.setAttribute('aria-expanded',open?'true':'false');
    menu.classList?.toggle?.('is-open',open);
  }
  function openMenu(){
    renderDrawerPanels();
    drawer.classList.add('open');
    scrim.classList.add('show');
    setMenuIcon(true);
  }
  function closeMenu(){
    drawer.classList.remove('open');
    scrim.classList.remove('show');
    setMenuIcon(false);
  }
  function toggleMenu(){
    if(drawer.classList.contains('open'))closeMenu();else openMenu();
  }

  window.cnflOpenMenu=openMenu;
  window.cnflCloseMenu=closeMenu;
  window.cnflToggleMenu=toggleMenu;
  menu.onclick=toggleMenu;
  scrim.onclick=closeMenu;
  drawer.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));
  document.addEventListener?.('keydown',e=>{
    if(e&&e.key==='Escape'&&drawer.classList.contains('open'))closeMenu();
  });
  let touchStartX=null,touchStartY=null;
  drawer.addEventListener?.('touchstart',e=>{
    const t=e&&e.touches&&e.touches[0];
    if(t){touchStartX=t.clientX;touchStartY=t.clientY;}
  },{passive:true});
  drawer.addEventListener?.('touchend',e=>{
    const t=e&&e.changedTouches&&e.changedTouches[0];
    if(t&&touchStartX!==null&&touchStartY!==null){
      const dx=t.clientX-touchStartX,dy=t.clientY-touchStartY;
      if(dx<-50&&Math.abs(dy)<60&&drawer.classList.contains('open'))closeMenu();
    }
    touchStartX=null;touchStartY=null;
  },{passive:true});
  const reloadBtn=document.getElementById('cnflDrawerReload');
  if(reloadBtn){
    reloadBtn.onclick=()=>{
      const sw=navigator&&navigator.serviceWorker;
      if(sw&&typeof sw.getRegistration==='function'){
        sw.getRegistration().then(r=>r&&typeof r.update==='function'?r.update():null).catch(()=>{}).finally(()=>location.reload());
      }else{location.reload();}
    };
  }

  drawer.querySelectorAll('[data-module]').forEach(a=>a.classList.remove('active'));
  const active=drawer.querySelector('[data-module="'+moduleName+'"]');
  if(active) active.classList.add('active');

  if(moduleName==='demanda'){
    const sub=document.querySelector('.brand-sub');
    if(sub) sub.textContent='LECTURA DE DEMANDA';
    document.title='CNFL Campo · Demanda';
  }

  const journey=window.CNFLJourney;
  const currentJourney=journey?.read(localStorage).active;
  const currentScope=moduleName==='mapa'?new URLSearchParams(location.search).get('volver'):moduleName;
  function checkNewDay(){
    if(currentJourney&&!currentJourney.finishedAt&&currentJourney.module===currentScope&&
      currentJourney.date!==journey.stamp()&&!new URLSearchParams(location.search).has('continuar_anterior')&&
      document.visibilityState==='visible')location.replace('campo.html');
  }
  checkNewDay();
  addEventListener('pageshow',checkNewDay);document.addEventListener('visibilitychange',checkNewDay);

  // Modo jornada: con una jornada abierta solo se trabaja en su módulo.
  // Entrar a otro módulo redirige al de la jornada (la de otro día, a Mi jornada
  // para cerrarla). El Mapa general y los botones de cambio de trabajo se ocultan.
  const openJourney=currentJourney&&!currentJourney.finishedAt&&Object.hasOwn(journey.MODULES,currentJourney.module)?currentJourney:null;
  if(openJourney){
    document.body.classList.add('cnfl-in-journey');
    const olderDay=openJourney.date!==journey.stamp();
    const foreignModule=Object.hasOwn(journey.MODULES,moduleName)&&moduleName!==openJourney.module;
    const foreignMap=moduleName==='mapa'&&currentScope!==openJourney.module;
    if(foreignModule||foreignMap){
      location.replace(olderDay?'campo.html?inicio=1':journey.pages[openJourney.module]+'?jornada=1');
      return;
    }
  }
  if(journey && Object.hasOwn(journey.MODULES,moduleName)){
    const active=journey.read(localStorage).active;
    if(active&&active.module===moduleName&&!active.finishedAt){
      // Las pantallas nativas son la navegación principal: no generar la
      // barra 1/4–4/4, que ocultaba pestañas y botones de trabajo.
      document.body.classList.add('cnfl-guided');
      function workRows(){
        try{
          if(moduleName==='cortes')return JSON.parse(localStorage.getItem('cnfl_work_orders')||'[]').map(o=>({done:!!o.status&&o.status!=='pending'}));
          if(moduleName==='notificaciones'){
            const s=JSON.parse(localStorage.getItem('cnfl_notificaciones_20261019_v2')||'{}');
            return (window.CNFL_NOTIFICATION_STOPS||[]).map(o=>({done:!!s.done?.[o[0]]}));
          }
          const key=moduleName==='demanda'?'cnfl_reading_orders_v2':'cnfl_residential_reading_v1';
          return (JSON.parse(localStorage.getItem(key)||'{}').orders||[]).map(o=>({done:o.status==='read'||o.status==='unread'}));
        }catch(_){return []}
      }
      function section(id){
        if(moduleName==='cortes')window.switchTab?.(id,id==='cargar'?document.querySelectorAll('.nav-tab-btn')[1]:id==='resumen'?document.querySelectorAll('.nav-tab-btn')[2]:document.querySelectorAll('.nav-tab-btn')[0]);
        else if(moduleName==='demanda'||moduleName==='residencial')window.switchReadingTab?.(id,document.getElementById('tab'+id[0].toUpperCase()+id.slice(1)));
      }
      function reportText(){
        const rows=workRows(),done=rows.filter(o=>o.done).length;
        return 'CNFL Campo · '+journey.MODULES[moduleName]+'\nJornada: '+active.date+'\nTotal: '+rows.length+'\nGestionadas: '+done+'\nPendientes: '+(rows.length-done);
      }
      function refresh(){
        const state=journey.read(localStorage).active;
        if(!state||state.id!==active.id||state.finishedAt)return;
        document.body.classList.toggle('cnfl-report-step',state.step==='report');
        document.body.classList.toggle('cnfl-load-empty',state.step==='load'&&!workRows().length);
      }
      window.cnflJourneyRefresh=refresh;
      window.cnflJourneyReview=()=>{
        const current=journey.read(localStorage).active;
        if(current?.id!==active.id||current.step!=='work')return;
        journey.step(localStorage,'report');
        section(moduleName==='cortes'?'resumen':'summary');
        refresh();
      };
      window.cnflJourneyLoaded=()=>{
        const current=journey.read(localStorage).active;
        if(current?.id!==active.id||current.step!=='load')return;
        journey.step(localStorage,'map');
        window.cnflOpenSharedMap?.(moduleName);
      };

      // Cerrar la jornada en un paso (confirmación incluida), desde el Resumen y,
      // cuando ya no quedan pendientes, desde una tarjeta al inicio del trabajo.
      function closeJourney(message){
        const state=journey.read(localStorage).active;
        if(!state||state.id!==active.id||state.finishedAt){if(message)message.textContent='Esta jornada ya no está activa.';return;}
        const p=journey.progress(localStorage,moduleName,window.CNFL_NOTIFICATION_STOPS);
        if(!confirm(p.pending?'Quedan '+p.pending+' pendientes. ¿Cerrar la jornada y guardarla?':'¿Cerrar la jornada y guardarla?'))return;
        try{
          const report=moduleName==='cortes'&&typeof window.generateLiquidationText==='function'
            ?window.generateLiquidationText():reportText();
          const saved=journey.close(localStorage,{...p,report});
          if(!saved)throw Error('No se pudo confirmar el cierre');
          location.assign('campo.html?inicio=1');
        }catch(error){
          if(message)message.textContent='No se pudo cerrar la jornada. Revisá el almacenamiento antes de intentarlo de nuevo.';
        }
      }
      function closeControls(withShare){
        const close=document.createElement('div');
        close.className='cnfl-finish-controls';
        if(withShare&&moduleName==='notificaciones'){
          const share=document.createElement('button');
          share.type='button';share.className='secondary';share.textContent='COMPARTIR REPORTE';
          share.onclick=async()=>{
            try{
              if(navigator.share)await navigator.share({title:'Control de notificaciones',text:reportText()});
              else{await navigator.clipboard.writeText(reportText());alert('Reporte copiado. Pegalo donde vayas a entregarlo.');}
            }catch(error){if(error?.name!=='AbortError')alert('No se pudo compartir el reporte.');}
          };
          close.append(share);
        }
        const finish=document.createElement('button');
        finish.type='button';finish.textContent='CERRAR JORNADA';
        const message=document.createElement('p');message.setAttribute('role','status');
        finish.onclick=()=>closeJourney(message);
        close.append(finish,message);
        return close;
      }
      const closeHost=moduleName==='cortes'
        ?document.getElementById('tab-resumen')
        :(moduleName==='notificaciones'
          ?document.querySelector('main')
          :document.querySelector('#view-summary .summary-actions'));
      if(closeHost)closeHost.append(closeControls(true));

      // Sin pendientes: aviso al inicio del trabajo para cerrar sin buscar el Resumen.
      let doneCard=null;
      function updateDoneCard(){
        const p=journey.progress(localStorage,moduleName,window.CNFL_NOTIFICATION_STOPS);
        const ready=p.total>0&&p.pending===0;
        if(ready&&!doneCard){
          doneCard=document.createElement('section');
          doneCard.className='cnfl-close-ready';
          const title=document.createElement('strong');title.textContent='Terminaste las '+p.total+' órdenes';
          const hint=document.createElement('span');hint.textContent='Cerrá la jornada para guardarla en Mi jornada.';
          doneCard.append(title,hint,closeControls(false));
          const head=document.querySelector('main .route-head');
          if(head)head.after(doneCard);else document.querySelector('main')?.prepend(doneCard);
        }else if(!ready&&doneCard){doneCard.remove();doneCard=null;}
        else if(ready&&doneCard){doneCard.querySelector('strong').textContent='Terminaste las '+p.total+' órdenes';}
      }
      refresh();updateDoneCard();
      addEventListener('cnfl-progress',()=>setTimeout(updateDoneCard,300));
      if(active.step==='load'&&location.search.includes('jornada=1')&&moduleName!=='notificaciones')section(moduleName==='cortes'?'cargar':'load');
      if(active.step==='work'&&location.search.includes('jornada=1')&&moduleName!=='notificaciones')section(moduleName==='cortes'?'ruta':'route');
      if(active.step==='report'&&location.search.includes('jornada=1')&&moduleName!=='notificaciones')section(moduleName==='cortes'?'resumen':'summary');
      addEventListener('pageshow',refresh);addEventListener('focus',refresh);addEventListener('cnfl-progress',refresh);
    }
  }

  const fieldModules={cortes:'CORTES',demanda:'DEMANDA',residencial:'RESIDENCIAL',notificaciones:'NOTIFICACIONES'};
  if(Object.hasOwn(fieldModules,moduleName)){
    try{localStorage.setItem('cnfl_last_module',moduleName);}catch(_){}
    window.cnflOpenSharedMap=function(kind=moduleName){
      const selected=Object.hasOwn(fieldModules,kind)?kind:moduleName;
      const olderFlag=new URLSearchParams(location.search).has('continuar_anterior')?'&continuar_anterior=1':'';
      location.assign('mapa.html?tipo='+encodeURIComponent(selected)+'&volver='+encodeURIComponent(moduleName)+'&v=20261030-simple1'+olderFlag);
    };
  }

  function drawerReportText(active,p){
    if(active.module==='cortes'&&typeof window.generateLiquidationText==='function')return window.generateLiquidationText();
    const label=journey?.MODULES?.[active.module]||active.module;
    return 'CNFL Campo · '+label+'\nJornada: '+active.date+(p.routeName?'\nRuta: '+p.routeName:'')+'\nTotal: '+p.total+'\nGestionadas: '+p.done+'\nPendientes: '+p.pending;
  }
  function renderDrawerPanels(){
    const journeySlot=document.getElementById('cnflDrawerJourney');
    const quickSlot=document.getElementById('cnflDrawerQuick');
    const healthSlot=document.getElementById('cnflDrawerHealth');
    const timerSlot=document.getElementById('cnflDrawerTimerSlot');
    if(timerSlot&&window.CNFLOperationalTimerUI){
      document.body.classList.add('cnfl-has-drawer-timer');
      if(typeof window.CNFLOperationalTimerUI.refresh==='function')window.CNFLOperationalTimerUI.refresh();
    }
    const active=journey?.read?.(localStorage)?.active;
    const isOpen=!!(active&&!active.finishedAt&&Object.hasOwn(journey.MODULES,active.module));
    if(journeySlot){
      clearNode(journeySlot);
      const card=mk('div','drawer-journey-card');
      if(isOpen){
        const p=journey.progress(localStorage,active.module,window.CNFL_NOTIFICATION_STOPS);
        const modLabel=journey.MODULES[active.module]||active.module;
        card.append(mk('div','drawer-journey-kicker','JORNADA EN CURSO'));
        card.append(mk('div','drawer-journey-title',modLabel+(p.routeName?' · '+p.routeName:'')));
        const summaryText=p.total?p.done+' de '+p.total+' gestionadas · '+p.pending+' pendientes':'Sin órdenes cargadas aún';
        card.append(mk('div','drawer-journey-meta',summaryText));
        const track=mk('div','drawer-progress-track');
        const fill=mk('div','drawer-progress-fill');
        const pct=p.total?Math.round((p.done/p.total)*100):0;
        if(fill.style)fill.style.width=pct+'%';
        track.append(fill);card.append(track);
        const closeJ=mk('button','drawer-journey-close','CERRAR JORNADA');
        closeJ.type='button';
        closeJ.onclick=()=>{
          const current=journey.read(localStorage).active;
          if(!current||current.id!==active.id||current.finishedAt){closeMenu();return;}
          const now=journey.progress(localStorage,current.module,window.CNFL_NOTIFICATION_STOPS);
          if(!confirm(now.pending?'Quedan '+now.pending+' pendientes. ¿Cerrar la jornada y guardarla?':'¿Cerrar la jornada y guardarla?'))return;
          try{
            const saved=journey.close(localStorage,{...now,report:drawerReportText(current,now)});
            if(!saved)throw Error('No se pudo confirmar el cierre');
            location.assign('campo.html?inicio=1');
          }catch(_){alert('No se pudo cerrar la jornada. Revisá el almacenamiento antes de intentarlo de nuevo.');}
        };
        card.append(closeJ);
      }else{
        card.append(mk('div','drawer-journey-kicker','SIN JORNADA ACTIVA'));
        card.append(mk('div','drawer-journey-meta','Elegí un trabajo desde Mi jornada para ver el avance aquí.'));
      }
      journeySlot.append(card);
    }
    if(quickSlot){
      clearNode(quickSlot);
      if(isOpen){
        const items=[];
        if(moduleName==='cortes'){
          items.push({icon:'fa-map-location-dot',label:'Mapa de cortes',run:()=>window.openCutsMap?.()});
          items.push({icon:'fa-file-arrow-up',label:'Cargar PDF',run:()=>window.switchTab?.('cargar',document.querySelectorAll('.nav-tab-btn')[1])});
          items.push({icon:'fa-file-lines',label:'Cierre / Reporte',run:()=>window.switchTab?.('resumen',document.querySelectorAll('.nav-tab-btn')[2])});
          items.push({icon:'fa-clock-rotate-left',label:'Memoria 14 días',run:()=>window.switchTab?.('historial',document.querySelectorAll('.nav-tab-btn')[3])});
        }else if(moduleName==='demanda'||moduleName==='residencial'){
          items.push({icon:'fa-map-location-dot',label:'Mapa de lectura',run:()=>window.cnflOpenSharedMap?.(moduleName)});
          items.push({icon:'fa-location-dot',label:'Pendientes cerca de mí',run:()=>{window.switchReadingTab?.('route',document.getElementById('tabRoute'));window.showNearbyReadings?.();}});
          items.push({icon:'fa-file-arrow-up',label:'Cargar PDFs',run:()=>window.switchReadingTab?.('load',document.getElementById('tabLoad'))});
          items.push({icon:'fa-chart-column',label:'Resumen / Control',run:()=>window.switchReadingTab?.('summary',document.getElementById('tabSummary'))});
        }else if(moduleName==='notificaciones'){
          items.push({icon:'fa-map-location-dot',label:'Mapa de notificaciones',run:()=>window.cnflOpenSharedMap?.('notificaciones')});
        }else if(moduleName==='mapa'){
          const target=active.module;
          items.push({icon:'fa-arrow-left',label:'Volver a '+(journey.MODULES[target]||target),run:()=>location.assign(journey.pages[target]+'?jornada=1')});
        }
        if(items.length){
          quickSlot.append(mk('div','drawer-label','ACCESOS RÁPIDOS'));
          const group=mk('div','drawer-quick-group');
          items.forEach(item=>{
            const b=mk('button','drawer-quick-btn');
            b.type='button';
            const icon=mk('i','fa-solid '+item.icon);
            icon.setAttribute('aria-hidden','true');
            b.append(icon,mk('span',null,item.label));
            b.onclick=()=>{closeMenu();item.run();};
            group.append(b);
          });
          quickSlot.append(group);
        }
      }
    }
    if(healthSlot){
      clearNode(healthSlot);
      const online=navigator?navigator.onLine!==false:true;
      const box=mk('div','drawer-health-card');
      const netRow=mk('div','drawer-health-row');
      const dot=mk('span','drawer-dot'+(online?'':' offline'));
      netRow.append(dot,mk('span',null,online?'En línea':'Sin señal · datos en teléfono'));
      const gpsRow=mk('div','drawer-health-row');
      const gpsIcon=mk('i','fa-solid fa-location-dot');
      gpsIcon.setAttribute('aria-hidden','true');
      gpsRow.append(gpsIcon,mk('span',null,countValidGps()+' GPS en memoria'));
      box.append(netRow,gpsRow);
      healthSlot.append(box);
    }
  }
  renderDrawerPanels();
  addEventListener('cnfl-progress',renderDrawerPanels);
  addEventListener('storage',renderDrawerPanels);
  addEventListener('online',renderDrawerPanels);
  addEventListener('offline',renderDrawerPanels);
})();
