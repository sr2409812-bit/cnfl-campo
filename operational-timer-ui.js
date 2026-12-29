/* M10 · Capa 4 + etapa 1 del rediseño — Tarjeta "Cronómetro de jornada".
   - Mapa: tarjeta completa con el interruptor "Medir tiempos" (decisión 0007).
   - Cortes, Demanda, Residencial y Notificaciones: tarjeta compacta con el mismo
     interruptor cuando la jornada activa es de ese módulo (encendida o apagada),
     ubicada justo antes de la orden actual cuando la página la tiene.
   Va dentro del contenido (sin barras flotantes, PR #46). El reloj en pantalla
   se recalcula cada segundo desde marcas guardadas; el segundero no es la fuente. */
(function(){
  'use strict';
  const T=window.CNFLOperationalTimer, SW=window.CNFLCaptureSwitch, J=window.CNFLJourney;
  if(!T||!SW||!J||typeof document==='undefined')return;

  const page=(location.pathname.split('/').pop()||'index.html').toLowerCase();
  const MODULE_BY_PAGE={'index.html':'cortes','lectura.html':'demanda','lectura-residencial.html':'residencial','notificaciones.html':'notificaciones'};
  const isMap=page==='mapa.html';
  const pageModule=MODULE_BY_PAGE[page]||null;
  if(!isMap&&!pageModule)return;
  const NAMES={cortes:'Cortes',demanda:'Lectura de demanda',residencial:'Lectura residencial',notificaciones:'Notificaciones'};

  const css=`
.cnfl-timer{background:#fff;border:0;border-left:4px solid #FF6A13;border-radius:16px;box-shadow:0 3px 14px rgba(15,23,42,.06);padding:8px 12px;margin:6px 0 10px;color:#172033;font-family:inherit}
.cnfl-timer[data-mode="off"]{background:#fff;border:1px solid #E2E8F0;border-left:1px solid #E2E8F0;border-radius:999px;padding:2px 14px;margin:4px 0 8px;box-shadow:0 2px 8px rgba(15,23,42,.04)}
.cnfl-timer .tm-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px}
.cnfl-timer h2{font-size:12px;letter-spacing:.08em;margin:0;color:#00264D;font-weight:900;text-transform:uppercase}
.cnfl-timer .tm-main{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cnfl-timer .tm-big{font-size:24px;font-weight:900;font-variant-numeric:tabular-nums;color:#00264D}
.cnfl-timer .tm-label{font-size:12px;color:#5A6678;font-weight:700}
.cnfl-timer .tm-row{font-size:12px;color:#172033;margin-top:3px;font-variant-numeric:tabular-nums}
.cnfl-timer .tm-note{font-size:12px;color:#5A6678;margin:4px 0 0;line-height:1.35}
.cnfl-timer .tm-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.cnfl-timer button{min-height:40px;border-radius:12px;border:1px solid #0033A0;background:#0033A0;color:#fff;font-weight:900;padding:0 12px;font-size:13px;transition:transform .12s ease}
.cnfl-timer button.tm-secondary{background:#fff;color:#0033A0}
.cnfl-timer .tm-pause{margin-left:auto;min-height:38px;padding:0 12px;font-size:12px}
.cnfl-timer button:focus-visible,.cnfl-timer input:focus-visible{outline:3px solid #FF6A13;outline-offset:2px}
.cnfl-timer .tm-switch{display:flex;align-items:center;gap:8px;font-weight:800;font-size:13px;min-height:36px;cursor:pointer}
.cnfl-timer[data-mode="off"] .tm-switch{width:100%;color:#334E68;font-weight:700}
.cnfl-timer .tm-off-state{margin-left:auto;font-size:11px;font-weight:700;color:#62758A}
.cnfl-timer .tm-switch input{width:20px;height:20px;accent-color:#FF6A13;margin:0}
.cnfl-timer .tm-badge{display:inline-block;background:#FFF1E8;color:#B54A08;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:900}
.cnfl-timer.compact{padding:6px 10px}
.cnfl-timer.compact .tm-big{font-size:22px}
.cnfl-drawer-timer{background:#F8FAFC;border:1px solid #E2E8F0;border-radius:14px;padding:10px 12px;margin:8px 4px 6px;color:#172033}
.cnfl-drawer-timer .tm-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.cnfl-drawer-timer .tm-title{font-size:11px;font-weight:900;letter-spacing:.08em;color:#00264D;text-transform:uppercase}
.cnfl-drawer-timer .tm-switch{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;min-height:32px;cursor:pointer}
.cnfl-drawer-timer .tm-switch input{width:18px;height:18px;accent-color:#FF6A13;margin:0}
.cnfl-drawer-timer .tm-note{font-size:11.5px;color:#5A6678;margin:4px 0 0;line-height:1.35}
.cnfl-drawer-timer .tm-main{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px}
.cnfl-drawer-timer .tm-big{font-size:20px;font-weight:900;font-variant-numeric:tabular-nums;color:#00264D}
.cnfl-drawer-timer .tm-badge{background:#FFF1E8;color:#B54A08;border-radius:999px;padding:2px 7px;font-size:10px;font-weight:900}
.cnfl-drawer-timer .tm-row{font-size:11.5px;color:#334E68;margin-top:4px;font-variant-numeric:tabular-nums}
.cnfl-drawer-timer button{min-height:36px;border-radius:10px;border:1px solid #0033A0;background:#0033A0;color:#fff;font-weight:800;padding:0 10px;font-size:12px;cursor:pointer}
.cnfl-drawer-timer button.tm-secondary{background:#fff;color:#0033A0}
.cnfl-drawer-timer .tm-pause{margin-left:auto}
.cnfl-drawer-timer .tm-actions{margin-top:6px}
.cnfl-timer [hidden]{display:none!important}
.cnfl-drawer-timer [hidden]{display:none!important}`;
  const style=document.createElement('style');style.textContent=css;document.head.appendChild(style);

  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  let card=null,cache=null,tick=null,refs={};

  function load(){cache=T.status(localStorage);}

  function host(){
    if(isMap)return document.querySelector('main .intro')||document.querySelector('main');
    return document.querySelector('main');
  }
  function place(node){
    // Demanda y Residencial: justo antes de la orden actual (donde se mira al trabajar).
    const cur=!isMap&&document.getElementById('currentReadingCard');
    if(cur&&cur.parentNode){cur.before(node);return true;}
    const h=host();if(!h)return false;
    if(isMap&&h.classList.contains('intro'))h.after(node);
    else h.prepend(node);
    return true;
  }

  // Modo de la tarjeta: solo se reconstruye cuando cambia; el segundero
  // actualiza textos sin reemplazar controles (conserva el foco del teclado).
  function modeOf(c){
    if(!c.switchOn)return 'off';
    if(!c.journey)return 'nojourney';
    if(!c.timer)return 'notstarted';
    return 'running';
  }

  function build(mode){
    card.replaceChildren();refs={};
    card.dataset.mode=mode;
    const label=el('label','tm-switch');
    const input=el('input');input.type='checkbox';input.id='cnflMeasureSwitch';
    input.onchange=()=>toggle(input.checked,input);
    label.append(input,document.createTextNode('Medir tiempos'));
    refs.input=input;
    if(mode==='off'){
      label.append(el('span','tm-off-state','Apagado'));
      card.append(label);
      return;
    }
    const head=el('div','tm-head');
    head.append(el('h2',null,'Cronómetro'),label);
    card.append(head);
    if(mode==='nojourney'){
      card.append(el('p','tm-note','No hay una jornada activa. Iniciala desde «Mi jornada» y volvé al mapa para arrancar el cronómetro.'));
      return;
    }
    if(mode==='notstarted'){
      refs.note=el('p','tm-note','');card.append(refs.note);
      const actions=el('div','tm-actions');
      const startBtn=el('button',null,isMap?'INICIAR CRONÓMETRO':'INICIAR AHORA');startBtn.type='button';
      startBtn.onclick=()=>{T.start(localStorage,{source:isMap?'map-button':'module-button'});refresh();};
      actions.append(startBtn);card.append(actions);
      return;
    }
    const main=el('div','tm-main');
    refs.big=el('span','tm-big','');refs.badge=el('span','tm-badge','EN PAUSA');
    refs.pause=el('button','tm-pause','');refs.pause.type='button';
    refs.pause.onclick=()=>{T.setPaused(localStorage,!refs.paused);refresh();};
    main.append(refs.big,el('span','tm-label','orden actual'),refs.badge,refs.pause);
    card.append(main);
    refs.row1=el('div','tm-row','');card.append(refs.row1);
    refs.row2=el('div','tm-row','');card.append(refs.row2);
    refs.warn=el('p','tm-note','El reloj del teléfono cambió: los tiempos no son confiables.');card.append(refs.warn);
    if(isMap)card.append(el('p','tm-note','Cada orden se cuenta desde la anterior hasta que la finalizás: incluye traslado y atención. Las pausas no cuentan.'));
  }

  function update(){
    if(refs.input)refs.input.checked=!!cache.switchOn;
    if(refs.note)refs.note.textContent='El cronómetro de '+(NAMES[cache.journey?.module]||'la jornada')+' arranca al abrir el mapa.';
    if(!refs.big)return;
    const s=T.summarize(cache.timer,cache.completions,{nowMs:Date.now(),clockIssue:cache.clockIssue});
    if(!s)return;
    refs.paused=s.paused;
    refs.big.textContent=T.format(s.currentOrderMs);
    refs.badge.hidden=!s.paused;
    refs.row1.textContent='Jornada '+T.format(s.effectiveMs)+' · '+s.completed+(s.completed===1?' orden':' órdenes')+(s.meanMs!==null?' · promedio '+T.format(s.meanMs):'');
    if(refs.row2){
      refs.row2.hidden=!s.durationsMs.length;
      refs.row2.textContent='Mediana '+T.format(s.medianMs)+' · P90 '+T.format(s.p90Ms)+' · última '+T.format(s.lastOrderMs)+(s.ordersPerHour!==null?' · '+s.ordersPerHour+' por hora':'');
    }
    refs.warn.hidden=s.quality==='observed';
    const label=s.paused?'REANUDAR':'PAUSAR';
    if(refs.pause.textContent!==label){refs.pause.textContent=label;refs.pause.className=s.paused?'tm-pause':'tm-pause tm-secondary';}
  }

  function render(){
    if(!cache)load();
    const relevant=isMap||(cache.journey&&cache.journey.module===pageModule);
    if(!relevant){card?.remove();card=null;renderDrawer();return;}
    if(!card){card=el('section','cnfl-timer'+(isMap?'':' compact'));card.setAttribute('aria-label','Cronómetro de jornada');if(!place(card)){card=null;renderDrawer();return;}}
    const mode=modeOf(cache);
    if(card.dataset.mode!==mode)build(mode);
    update();
    renderDrawer();
  }

  function toggle(on,input){
    const msg=on
      ?'¿Encender «Medir tiempos»?\n\nSe anotará la hora en que finalizás cada orden y el cronómetro de la jornada. Queda solo en este teléfono (entra en el respaldo), sin GPS ni datos de clientes. Podés apagarlo cuando quieras.'
      :'¿Apagar «Medir tiempos»?\n\nDeja de anotar desde ahora. El rato que esté apagado no se cuenta. Lo ya medido se conserva.';
    if(!confirm(msg)){input.checked=!on;return;}
    // Apagar: el tramo sin medir queda como pausa para no inflar los tiempos.
    if(!on)T.setPaused(localStorage,true,{kind:'off'});
    const r=SW.setEnabled(localStorage,on);
    if(!r.ok){input.checked=!on;alert('No se pudo guardar el cambio en este teléfono.');return;}
    if(on){
      const st=T.start(localStorage,{source:isMap?'map-switch':'module-switch'});
      if(st.ok&&st.already)T.setPaused(localStorage,false);
    }
    refresh();
  }

  function refresh(){load();render();}
  function init(){
    if(isMap&&SW.isEnabled(localStorage))T.start(localStorage,{source:'map-open'});
    refresh();
    clearInterval(tick);
    let n=0;
    tick=setInterval(()=>{if(document.visibilityState!=='visible')return;if(++n%5===0)load();render();},1000);
  }
  let drawerSlot=null,drawerMode='',dRefs={};
  function buildDrawer(slot,mode){
    if(typeof slot.replaceChildren==='function')slot.replaceChildren();
    else slot.textContent='';
    dRefs={};drawerMode=mode;
    const box=el('section','cnfl-drawer-timer');
    box.dataset.mode=mode;
    box.setAttribute('aria-label','Cronómetro en menú');
    const head=el('div','tm-head');
    head.append(el('span','tm-title','Cronómetro'));
    const label=el('label','tm-switch');
    const input=el('input');input.type='checkbox';input.id='cnflDrawerMeasureSwitch';
    input.onchange=()=>toggle(input.checked,input);
    label.append(input,document.createTextNode('Medir tiempos'));
    head.append(label);
    box.append(head);
    dRefs.input=input;
    if(mode==='off'){
      box.append(el('p','tm-note','Apagado · activalo aquí para medir tus tiempos sin ocupar la pantalla.'));
    }else if(mode==='nojourney'){
      box.append(el('p','tm-note','Iniciá una jornada para usar el cronómetro.'));
    }else if(mode==='notstarted'){
      box.append(el('p','tm-note','Listo para arrancar el reloj de tu jornada.'));
      const actions=el('div','tm-actions');
      const startBtn=el('button',null,'INICIAR AHORA');startBtn.type='button';
      startBtn.onclick=()=>{T.start(localStorage,{source:'drawer-button'});refresh();};
      actions.append(startBtn);box.append(actions);
    }else{
      const main=el('div','tm-main');
      dRefs.big=el('span','tm-big','');dRefs.badge=el('span','tm-badge','EN PAUSA');
      dRefs.pause=el('button','tm-pause','');dRefs.pause.type='button';
      dRefs.pause.onclick=()=>{T.setPaused(localStorage,!dRefs.paused);refresh();};
      main.append(dRefs.big,dRefs.badge,dRefs.pause);
      dRefs.row1=el('div','tm-row','');
      box.append(main,dRefs.row1);
    }
    slot.append(box);
  }
  function updateDrawer(){
    if(!cache)return;
    if(dRefs.input)dRefs.input.checked=!!cache.switchOn;
    if(!dRefs.big)return;
    const s=T.summarize(cache.timer,cache.completions,{nowMs:Date.now(),clockIssue:cache.clockIssue});
    if(!s)return;
    dRefs.paused=s.paused;
    dRefs.big.textContent=T.format(s.currentOrderMs);
    dRefs.badge.hidden=!s.paused;
    dRefs.row1.textContent='Jornada '+T.format(s.effectiveMs)+' · '+s.completed+(s.completed===1?' orden':' órdenes')+(s.meanMs!==null?' · prom. '+T.format(s.meanMs):'');
    const label=s.paused?'REANUDAR':'PAUSAR';
    if(dRefs.pause.textContent!==label){dRefs.pause.textContent=label;dRefs.pause.className=s.paused?'tm-pause':'tm-pause tm-secondary';}
  }
  function renderDrawer(){
    const slot=document.getElementById('cnflDrawerTimerSlot');
    if(!slot)return;
    document.body?.classList?.add('cnfl-has-drawer-timer');
    if(!cache)load();
    const mode=modeOf(cache);
    if(slot!==drawerSlot||drawerMode!==mode){drawerSlot=slot;buildDrawer(slot,mode);}
    updateDrawer();
  }
  window.CNFLOperationalTimerUI={refresh};
  addEventListener('pageshow',refresh);
  addEventListener('storage',e=>{if(!e.key||e.key.startsWith('cnfl_operation')||e.key==='cnfl_journeys_v1')refresh();});
  addEventListener('cnfl-progress',()=>setTimeout(refresh,400));
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh();});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
