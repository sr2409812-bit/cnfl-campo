/* Mi panel — jornada en curso y «Mis tiempos» (M10 · capa 5).
   Solo lee: cnfl_journeys_v1, cnfl_operation_timer_v1, cnfl_operation_events_v1
   y el avance de cada módulo (CNFLJourney.progress). No escribe nada, no usa GPS
   ni red, y no muestra datos de clientes: solo cantidades y tiempos.
   Los tiempos salen del motor del cronómetro (operational-timer.js), que cuenta
   por jornada desde marcas guardadas; cada orden incluye traslado y atención
   (decisión 0003) y las pausas no cuentan. */
(function(root){
  'use strict';

  const TIMER_KEY='cnfl_operation_timer_v1';
  const EVENTS_KEY='cnfl_operation_events_v1';
  const STEP={load:'Cargar órdenes',map:'Armar ruta',work:'Visitar órdenes',report:'Revisar cierre'};
  const MONTHS=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  const SHORT={cortes:'Cortes',demanda:'Demanda',residencial:'Residencial',notificaciones:'Notific.'};

  function parse(storage,key){
    try{return JSON.parse(storage.getItem(key)||'null');}catch(_){return null;}
  }
  function readEvents(storage){
    const l=parse(storage,EVENTS_KEY);
    return Array.isArray(l&&l.events)?l.events:[];
  }
  function timerIds(storage){
    const all=parse(storage,TIMER_KEY);
    return all&&typeof all==='object'&&all.timers&&typeof all.timers==='object'&&!Array.isArray(all.timers)
      ?Object.keys(all.timers):[];
  }

  function clipPauses(timer,endIso,nowMs){
    const endMs=Date.parse(endIso),t=v=>Date.parse(v);
    if(timer.pauses.some(p=>t(p[0])>nowMs||(p[1]!==null&&t(p[1])>nowMs)))return timer;
    return {...timer,pauses:timer.pauses.filter(p=>t(p[0])<=endMs)
      .map(p=>[p[0],p[1]===null||t(p[1])>endMs?endIso:p[1],...(p.length>2?[p[2]]:[])])};
  }

  // Igual que Mi jornada: con la ruta sin armar ni órdenes hechas, se retoma en el mapa.
  function destination(J,j,progress){
    const older=j.date!==J.stamp()?'&continuar_anterior=1':'';
    const toMap=j.step==='map'&&!(progress&&progress.done>0);
    return toMap
      ?'mapa.html?tipo='+encodeURIComponent(j.module)+'&volver='+encodeURIComponent(j.module)+'&jornada=1'+older
      :J.pages[j.module]+'?jornada=1'+older;
  }

  // Una orden es atípica si dura más del doble de la mediana de su jornada.
  function orderBars(durations,medianMs){
    const max=Math.max(0,...durations);
    return durations.map((ms,i)=>({
      n:i+1,ms,pct:max?Math.max(2,Math.round(ms/max*100)):0,
      atypical:medianMs!==null&&durations.length>=3&&ms>2*medianMs
    }));
  }

  // Datos del panel, puros: se pueden probar sin pantalla.
  function build(storage,{nowMs=Date.now()}={}){
    const J=root.CNFLJourney,T=root.CNFLOperationalTimer,SW=root.CNFLCaptureSwitch;
    if(!J||!T)return {available:false};
    const switchOn=!!(SW&&(()=>{try{return SW.isEnabled(storage);}catch(_){return false;}})());
    const jr=J.read(storage);
    const active=jr.active&&!jr.active.finishedAt?jr.active:null;
    const byId=new Map([...(jr.active?[jr.active]:[]),...jr.history].filter(x=>x&&x.id).map(x=>[x.id,x]));
    const events=readEvents(storage);
    const rows=[];
    for(const id of timerIds(storage)){
      const timer=T.read(storage,id);
      if(!timer)continue;
      const journey=byId.get(id)||null;
      const open=!!(active&&active.id===id);
      const q=T.completionsWithQuality(events,id);
      let end=journey&&journey.finishedAt?journey.finishedAt:null,measured=timer;
      // Archivada sin cerrar: termina en su última orden finalizada, no en «ahora».
      // Las pausas posteriores a ese final son legítimas: se recortan para que no
      // parezcan un reloj alterado. Una marca posterior a «ahora» sí lo es y se deja.
      if(!open&&!end){
        end=new Date(q.times.length?q.times[q.times.length-1]:Date.parse(timer.startedAt)).toISOString();
        measured=clipPauses(timer,end,nowMs);
      }
      const s=T.summarize(measured,q.times,{nowMs,finishedAt:open?null:end,clockIssue:q.clockIssue});
      if(!s)continue;
      rows.push({
        journeyId:id,open,closed:!!(journey&&journey.finishedAt),
        module:(journey&&journey.module)||timer.module,
        date:(journey&&journey.date)||J.stamp(new Date(timer.startedAt)),
        summary:s,bars:orderBars(s.durationsMs,s.medianMs)
      });
    }
    rows.sort((a,b)=>Date.parse(b.summary.startedAt)-Date.parse(a.summary.startedAt));
    const current=active?{
      journey:{id:active.id,module:active.module,date:active.date,step:active.step},
      older:active.date!==J.stamp(new Date(nowMs)),
      progress:J.progress(storage,active.module),
      times:rows.find(r=>r.journeyId===active.id)||null
    }:null;
    return {available:true,switchOn,current,history:rows.filter(r=>!r.open).slice(0,10)};
  }

  function fmtDate(d){
    const [y,m,day]=String(d||'').split('-');
    return day?Number(day)+' '+(MONTHS[Number(m)-1]||m)+' '+y:String(d||'');
  }

  // ── Pantalla (solo createElement/textContent) ─────────────────────────────
  function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
  function card(title){const c=el('section','card');c.append(el('h2',null,title));return c;}
  function stat(value,label){const d=el('div','pn-stat');d.append(el('strong',null,value),el('span',null,label));return d;}

  function renderCurrent(main,data,J,T){
    const c=card(data.current?(data.current.older?'Quedó abierta la jornada del '+fmtDate(data.current.journey.date):'Jornada en curso'):'Sin jornada abierta');
    if(!data.current){
      c.append(el('p',null,'Cuando inicies una jornada vas a ver acá el avance y tus tiempos.'));
      const go=el('a','pn-btn primary','IR A MI JORNADA');go.href='campo.html?inicio=1';c.append(go);
      main.append(c);return;
    }
    const cur=data.current,p=cur.progress;
    c.append(el('p','pn-sub',J.MODULES[cur.journey.module]+(p.routeName?' · '+p.routeName:'')));
    if(p.total){
      const line=el('div','pn-progress-line');
      line.append(el('strong',null,p.done+' de '+p.total),el('span',null,p.pending?(p.pending===1?'falta 1':'faltan '+p.pending):'terminadas'));
      const track=el('div','pn-track');track.setAttribute('role','img');track.setAttribute('aria-label','Avance: '+p.done+' de '+p.total);
      const fill=el('div','pn-fill');fill.style.width=Math.round(p.done/p.total*100)+'%';track.append(fill);
      c.append(line,track);
    }else c.append(el('p',null,STEP[cur.journey.step]||'Continuar'));
    const s=cur.times&&cur.times.summary;
    if(data.switchOn&&s&&s.quality==='observed'){
      c.append(el('p','pn-meta',(s.paused?'En pausa · ':'')+'orden actual '+T.format(s.currentOrderMs)+' · jornada '+T.format(s.effectiveMs)));
    }
    const actions=el('div','pn-actions');
    const go=el('a','pn-btn primary',cur.older?'VER LA JORNADA':'CONTINUAR TRABAJO');go.href=cur.older?'campo.html?inicio=1':destination(J,cur.journey,cur.progress);
    const home=el('a','pn-btn ghost','MI JORNADA');home.href='campo.html?inicio=1';
    actions.append(go,home);c.append(actions);
    main.append(c);
  }

  function renderTimes(main,row,T){
    const s=row.summary;
    const c=card('Mis tiempos · '+(row.open?'jornada en curso':fmtDate(row.date)));
    if(s.quality!=='observed'){
      c.append(el('p','pn-warn','El reloj del teléfono cambió durante la jornada: estos tiempos no son confiables y no se muestran.'));
      main.append(c);return;
    }
    if(!s.durationsMs.length){
      c.append(el('p',null,s.completed?'Hace falta terminar otra orden para calcular tiempos por orden.':'Todavía no terminaste órdenes con la medición encendida.'));
      const g=el('div','pn-grid');g.append(stat(T.format(s.effectiveMs),'jornada efectiva'),stat(T.format(s.pausedMs),'en pausa (no cuenta)'));c.append(g);
      main.append(c);return;
    }
    const big=el('div','pn-big');
    big.append(stat(T.format(s.medianMs),'mediana por orden'),stat(T.format(s.meanMs),'promedio'),stat(T.format(s.p90Ms),'P90'));
    const g=el('div','pn-grid');
    g.append(stat(T.format(s.effectiveMs),'jornada efectiva'),stat(T.format(s.pausedMs),'en pausa (no cuenta)'),
      stat(String(s.completed),s.completed===1?'orden terminada':'órdenes terminadas'),
      stat(s.ordersPerHour===null?'—':String(s.ordersPerHour).replace('.',','),'órdenes por hora'));
    c.append(big,g,el('h3',null,'Cada orden'),el('p','pn-note','Incluye traslado y atención. Marcamos como atípica la que dura más del doble de la mediana.'));
    const list=el('ol','pn-bars');
    for(const b of row.bars){
      const li=el('li');
      li.append(el('span','pn-n',String(b.n)));
      const track=el('span','pn-bar');track.setAttribute('aria-hidden','true');
      const fill=el('span','pn-bar-fill'+(b.atypical?' atypical':''));fill.style.width=b.pct+'%';track.append(fill);
      const val=el('span','pn-val');val.append(el('strong',null,T.format(b.ms)));if(b.atypical)val.append(el('small',null,'atípica'));
      li.append(track,val);list.append(li);
    }
    c.append(list);main.append(c);
  }

  function renderHistory(main,data,J,T){
    const c=card('Jornadas anteriores');
    if(!data.history.length){c.append(el('p',null,'Todavía no hay jornadas medidas para comparar.'));main.append(c);return;}
    const wrap=el('div','pn-table-wrap');const t=el('table','pn-table');
    const head=el('tr');['Día','Trabajo','Órdenes','Mediana','Jornada'].forEach(h=>{const th=el('th',null,h);th.scope='col';head.append(th);});
    const fmtShort=d=>{const [,m,day]=String(d||'').split('-');return day?Number(day)+' '+(MONTHS[Number(m)-1]||m):String(d||'');};
    const thead=el('thead');thead.append(head);const tbody=el('tbody');
    for(const r of data.history){
      const s=r.summary,ok=s.quality==='observed';
      const tr=el('tr');const th=el('th',null,fmtShort(r.date)+(r.closed?'':' · sin cerrar'));th.scope='row';
      tr.append(th,el('td',null,SHORT[r.module]||r.module),el('td',null,String(s.completed)),
        el('td',null,ok?T.format(s.medianMs):'No medido'),el('td',null,ok?T.format(s.effectiveMs):'No medido'));
      tbody.append(tr);
    }
    t.append(thead,tbody);wrap.append(t);c.append(wrap);main.append(c);
  }

  function render(storage){
    const J=root.CNFLJourney,T=root.CNFLOperationalTimer;
    const main=document.getElementById('panel');if(!main)return;
    const data=build(storage);
    main.replaceChildren();
    main.append(el('h1',null,'Mi panel'));
    if(!data.available){main.append(el('p',null,'No se pudo leer la información de este teléfono.'));return;}
    renderCurrent(main,data,J,T);
    if(!data.switchOn){
      const c=card('Medición apagada');
      c.append(el('p',null,'No se están anotando tiempos. Encendé «Medir tiempos» en la tarjeta del cronómetro de tu trabajo o del mapa. Se guarda solo en este teléfono, sin GPS ni datos de clientes.'));
      main.append(c);
    }
    if(data.current&&data.current.times)renderTimes(main,data.current.times,T);
    else if(data.switchOn&&data.current){const c=card('Mis tiempos');c.append(el('p',null,'El cronómetro de esta jornada todavía no arrancó. Arranca al abrir el mapa con la medición encendida.'));main.append(c);}
    renderHistory(main,data,J,T);
    main.append(el('p','pn-note','Estos tiempos son para tu propio uso y no son una evaluación. Quedan solo en este teléfono y entran en el respaldo.'));
  }

  const api=Object.freeze({build,orderBars,fmtDate,render,destination,clipPauses});
  root.CNFLPanel=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;

  if(typeof document!=='undefined'&&document.getElementById('panel')){
    const refresh=()=>{try{render(localStorage);}catch(_){}};
    refresh();
    // Actualiza el cronómetro sin quitar el foco de un control que se esté usando.
    setInterval(()=>{if(document.visibilityState==='visible'&&(!document.activeElement||document.activeElement===document.body))refresh();},15000);
    addEventListener('pageshow',refresh);
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh();});
    addEventListener('storage',e=>{if(!e.key||e.key.startsWith('cnfl_'))refresh();});
  }
})(typeof window==='undefined'?globalThis:window);
