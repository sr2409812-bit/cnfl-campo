(function () {
  const baseLoadReadingState = loadReadingState;
  const baseRestoreReadingRoute = restoreReadingRoute;

  function normalizeReadingStatuses() {
    readingOrders = readingOrders.map((o, index) => {
      const wasDeferredLegacy = o.status === 'unread';
      return {
        ...o,
        status: o.status === 'read' ? 'read' : 'pending',
        deferCount: Number(o.deferCount || (wasDeferredLegacy ? 1 : 0)),
        sequence: Number(o.sequence || index + 1),
        originalSequence: Number(o.originalSequence || o.sequence || index + 1)
      };
    });
  }

  loadReadingState = function () {
    baseLoadReadingState();
    normalizeReadingStatuses();
  };

  restoreReadingRoute = function (routeId) {
    baseRestoreReadingRoute(routeId);
    normalizeReadingStatuses();
    saveReadingState();
    renderAll();
  };

  stats = function (orders = readingOrders) {
    const total = orders.length;
    const read = orders.filter(o => o.status === 'read').length;
    const pending = total - read;
    return { total, read, pending, done: read };
  };

  renderCurrent = function () {
    const container = document.getElementById('currentReadingCard');
    const nextContainer = document.getElementById('nextReadingCard');
    const pending = readingOrders.filter(o => o.status !== 'read');
    const s = stats();

    if (!pending.length) {
      if (!readingOrders.length) {
        container.innerHTML = `
          <div class="done-card">
            <i class="fa-solid fa-file-arrow-up"></i>
            <h2>Sin jornada cargada</h2>
            <p>Entrá a CARGAR para abrir una jornada ${READING_MODE === 'residencial' ? 'residencial' : 'de Demanda'}.</p>
          </div>`;
      } else {
        container.innerHTML = `
          <div class="done-card">
            <i class="fa-solid fa-circle-check"></i>
            <h2>Jornada completada</h2>
            <p>${s.read} medidores visitados</p>
          </div>`;
      }
      nextContainer.innerHTML = '';
      return;
    }

    const current = pending[0];
    const gps = gpsLabel(current);
    const gpsOk = current.gpsStatus !== 'conflict' &&
      Number.isFinite(Number(current.lat)) && Number.isFinite(Number(current.lon));
    const waze = gpsOk ? `https://www.waze.com/ul?ll=${current.lat},${current.lon}&navigate=yes` : '#';
    const maps = gpsOk ? `https://www.google.com/maps/search/?api=1&query=${current.lat},${current.lon}` : '#';

    container.innerHTML = `
      <article class="reading-card">
        <div class="card-kicker">
          <span>${READING_MODE === 'residencial' && current.sourceRoute ? 'RUTA ' + escapeHtml(current.sourceRoute) : 'MEDIDOR ACTUAL'}</span>
          <span>${s.read + 1} / ${s.total}</span>
        </div>
        <div class="reading-main">
          <div class="reading-ident">
            <div>
              <span>${current.medidorGeneracion ? 'MEDIDOR 4Q' : 'MEDIDOR'}</span>
              <strong>${escapeHtml(current.medidor)}</strong>
            </div>
            <div class="loc">
              <span>LOCALIZACIÓN</span>
              <strong>${escapeHtml(current.localizacion)}</strong>
            </div>
            ${current.medidorGeneracion ? `
            <div class="gen">
              <span>MEDIDOR GENERACIÓN · GENERACIÓN DISTRIBUIDA</span>
              <strong>${escapeHtml(current.medidorGeneracion)}</strong>
            </div>` : ''}
          </div>

          ${READING_MODE === 'residencial' ? `
          <div class="reading-entry reading-entry-priority">
            <label for="cnflResidentialReadingInput">${current.medidorGeneracion ? 'LECTURA MEDIDOR 4Q · ENERGÍA DEPOSITADA (CÓD. 3 O 20)' : 'LECTURA DEL MEDIDOR'}</label>
            <input id="cnflResidentialReadingInput" type="text" inputmode="decimal"
              autocomplete="off" spellcheck="false" placeholder="Anotá la lectura"
              value="${escapeHtml(String(current.lectura ?? ''))}"
              onchange="saveResidentialReadingDraft(this.value)"
              aria-describedby="cnflResidentialReadingHelp">
            <small id="cnflResidentialReadingHelp">Se guarda al salir del campo o al marcar visitado.</small>
            ${current.medidorGeneracion ? `
            <label for="cnflResidentialGenerationInput">LECTURA MEDIDOR GENERACIÓN · ENERGÍA GENERADA</label>
            <input id="cnflResidentialGenerationInput" type="text" inputmode="decimal"
              autocomplete="off" spellcheck="false" placeholder="Anotá la lectura de generación"
              value="${escapeHtml(String(current.lecturaGeneracion ?? ''))}"
              onchange="saveResidentialReadingDraft(this.value,'lecturaGeneracion')">` : ''}
          </div>` : ''}

          <div class="primary-action reading-save-priority">
            <button class="btn-primary" onclick="markCurrentVisit()">
              <i class="fa-solid fa-check"></i> MARCAR VISITADO · SIGUIENTE
            </button>
          </div>

          <div class="gps-line">
            <span class="gps-status ${gps.cls}"><i class="fa-solid fa-location-dot"></i> ${gps.text}</span>
            <span class="circuit">${escapeHtml(current.circuito || '')}</span>
          </div>

          <div class="nav-grid">
            <a class="nav-link ${gpsOk ? '' : 'disabled'}" href="${waze}" target="_blank" rel="noopener">
              <i class="fa-brands fa-waze"></i> WAZE
            </a>
            <a class="nav-link ${gpsOk ? '' : 'disabled'}" href="${maps}" target="_blank" rel="noopener">
              <i class="fa-solid fa-map-location-dot"></i> MAPS
            </a>
          </div>
          <div class="secondary-actions">
            <button class="btn-secondary" onclick="deferCurrentReading()">
              <i class="fa-solid fa-forward-step"></i> DEJAR PENDIENTE
            </button>
          </div>
        </div>
      </article>`;

    const next = pending[1];
    nextContainer.innerHTML = next ? `
      <div class="next-card">
        <div class="eyebrow">SIGUIENTE EN LA RUTA</div>
        <div class="next-row">
          <div><span>MEDIDOR</span><br><strong>${escapeHtml(next.medidor)}</strong></div>
          <div style="text-align:right"><span>LOCALIZACIÓN</span><br><strong>${escapeHtml(next.localizacion)}</strong></div>
        </div>
      </div>` : '';
  };

  // El dato "lectura" ya existe en el modelo: recuperar su captura
  // únicamente en residencial, sin cambiar el flujo de Demanda.
  // field: 'lectura' (medidor principal o 4Q) o 'lecturaGeneracion' (generación distribuida).
  window.saveResidentialReadingDraft = function (value, field = 'lectura') {
    if (READING_MODE !== 'residencial') return false;
    if (field !== 'lectura' && field !== 'lecturaGeneracion') return false;
    const current = readingOrders.find(o => o.status !== 'read');
    if (!current) return false;
    if (field === 'lecturaGeneracion' && !current.medidorGeneracion) return false;
    const lectura = String(value ?? '').trim();
    if (lectura && !/^\d+(?:[.,]\d+)?$/.test(lectura)) {
      showReadingToast('La lectura debe contener solo números.');
      return false;
    }
    if (String(current[field] ?? '') !== lectura) {
      current[field] = lectura;
      saveReadingState();
    }
    return true;
  };

  window.markCurrentVisit = function () {
    const current = readingOrders.find(o => o.status !== 'read');
    if (!current) return;

    if (READING_MODE === 'residencial') {
      const input = document.getElementById('cnflResidentialReadingInput');
      if (input && !window.saveResidentialReadingDraft(input.value)) {
        input.focus();
        return;
      }
      const generation = document.getElementById('cnflResidentialGenerationInput');
      if (generation && !window.saveResidentialReadingDraft(generation.value, 'lecturaGeneracion')) {
        generation.focus();
        return;
      }
    }

    current.status = 'read';
    current.readAt = new Date().toISOString();
    archiveReadingEvent(current);

    const completed = readingOrders.every(o => o.status === 'read');
    if (completed) {
      readingRouteInfo.completedAt = new Date().toISOString();
    } else if (readingRouteInfo && readingRouteInfo.completedAt) {
      delete readingRouteInfo.completedAt;
    }

    saveReadingState();
    window.CNFLOperationalEvents?.captureTransition({
      module:READING_MODE,
      identity:[readingRouteInfo.routeId||'',current.localizacion||'',current.medidor||''].join('|'),
      previousDone:false,done:true,at:current.readAt,source:'reading-ui'
    });
    renderAll();
    showReadingToast(`Medidor ${current.medidor} visitado · siguiente`);
  };

  // Compatibilidad con botones/código anteriores.
  window.saveCurrentReading = window.markCurrentVisit;
  markCurrentReading = function (status) {
    if (status === 'read') return window.markCurrentVisit();
    window.deferCurrentReading();
  };

  window.deferCurrentReading = function () {
    const pendingIndexes = readingOrders
      .map((o, index) => o.status !== 'read' ? index : -1)
      .filter(index => index >= 0);

    if (!pendingIndexes.length) return;
    if (pendingIndexes.length === 1) {
      showReadingToast('Es el único medidor pendiente.');
      return;
    }

    const currentIndex = pendingIndexes[0];
    const current = readingOrders[currentIndex];
    current.status = 'pending';
    current.deferCount = Number(current.deferCount || 0) + 1;
    current.deferredAt = new Date().toISOString();

    readingOrders.splice(currentIndex, 1);
    readingOrders.push(current);
    readingRouteMeta = null;
    saveReadingState();
    renderAll();
    showReadingToast(`Medidor ${current.medidor} queda pendiente · seguimos`);
  };

  window.setNextReading = function (localizacion) {
    const targetIndex = readingOrders.findIndex(o =>
      o.localizacion === String(localizacion) && o.status !== 'read'
    );
    if (targetIndex < 0) return;

    const firstPendingIndex = readingOrders.findIndex(o => o.status !== 'read');
    if (firstPendingIndex < 0) return;

    const target = readingOrders[targetIndex];
    target.status = 'pending';

    if (targetIndex !== firstPendingIndex) {
      readingOrders.splice(targetIndex, 1);
      readingOrders.splice(firstPendingIndex, 0, target);
      readingRouteMeta = null;
      saveReadingState();
      renderAll();
    }

    switchReadingTab('route', document.getElementById('tabRoute'));
    showReadingToast(`Medidor ${target.medidor} será el siguiente`);
  };

  window.editSavedReading = function (localizacion) {
    const idx = readingOrders.findIndex(o => o.localizacion === String(localizacion));
    if (idx < 0) return;
    const target = readingOrders[idx];
    const previouslyDone=target.status==='read';
    target.status = 'pending';
    target.readAt = '';
    if (readingRouteInfo && readingRouteInfo.completedAt) delete readingRouteInfo.completedAt;
    readingOrders.splice(idx,1);
    const firstPendingIndex = readingOrders.findIndex(o => o.status !== 'read');
    readingOrders.splice(firstPendingIndex < 0 ? 0 : firstPendingIndex,0,target);
    readingRouteMeta = null;
    saveReadingState();
    window.CNFLOperationalEvents?.captureTransition({
      module:READING_MODE,
      identity:[readingRouteInfo.routeId||'',target.localizacion||'',target.medidor||''].join('|'),
      previousDone:previouslyDone,done:false,source:'reading-ui'
    });
    renderAll();
    switchReadingTab('route', document.getElementById('tabRoute'));
    showReadingToast(`Medidor ${target.medidor} vuelve a pendiente`);
  };

  renderList = function () {
    const q = readingSearch.trim().toLowerCase();
    const rows = readingOrders.filter(o =>
      !q || String(o.medidor).includes(q) || String(o.localizacion).includes(q)
    );

    document.getElementById('readingList').innerHTML = rows.map(o => {
      const visited = o.status === 'read';
      const deferred = !visited && Number(o.deferCount || 0) > 0;
      const label = visited ? 'VISITADO' : (deferred ? 'PENDIENTE · POSPUESTO' : 'PENDIENTE');
      const lecturaLabel = (READING_MODE === 'residencial' && String(o.lectura ?? '').trim()
        ? `<span class="list-reading-value">${o.medidorGeneracion ? 'LECTURA 4Q' : 'LECTURA'}: ${escapeHtml(String(o.lectura))}</span>`
        : '') + (READING_MODE === 'residencial' && o.medidorGeneracion && String(o.lecturaGeneracion ?? '').trim()
        ? `<span class="list-reading-value">GENERACIÓN: ${escapeHtml(String(o.lecturaGeneracion))}</span>`
        : '');
      const click = visited
        ? `onclick="editSavedReading('${o.localizacion}')"`
        : `onclick="setNextReading('${o.localizacion}')"`;
      const hint = visited
        ? '<span class="list-next-hint">VOLVER A PENDIENTE</span>'
        : '<span class="list-next-hint">HACER SIGUIENTE</span>';

      return `
        <div class="reading-list-item ${visited ? 'read' : 'pending selectable'}" ${click}>
          <div class="list-id">
            <div><span>MEDIDOR</span><strong>${escapeHtml(o.medidor)}</strong></div>
            <div><span>LOCALIZACIÓN</span><strong>${escapeHtml(o.localizacion)}</strong></div>
          </div>
          <div class="list-right">
            <div class="list-status ${visited ? 'read' : 'pending'}">${label}</div>
            ${lecturaLabel}
            ${hint}
          </div>
        </div>`;
    }).join('');
  };

  renderSummary = function () {
    const s = stats();
    const totalEl = document.getElementById('sumTotal');
    if (totalEl) totalEl.textContent = s.total;
    document.getElementById('sumRead').textContent = s.read;
    document.getElementById('sumPending').textContent = s.pending;

    const cache = loadJson(GEO_KEY, {});
    const count = Object.values(cache).filter(g =>
      g && Number.isFinite(Number(g.lat)) && Number.isFinite(Number(g.lon)) && g.status !== 'conflict'
    ).length;
    document.getElementById('gpsMemoryCount').textContent = count;
  };

  function buildReadingReport() {
    const s = stats();
    const now = new Date();
    const date = now.toLocaleDateString('es-CR');
    const time = now.toLocaleTimeString('es-CR',{hour:'2-digit',minute:'2-digit'});
    const lines = [
      'CNFL CAMPO · CONTROL DE RECORRIDO',
      routeDisplayName(),
      readingRouteInfo.subtitle || '',
      `Fecha: ${date} · Hora: ${time}`,
      '',
      `Total: ${s.total}`,
      `Visitados: ${s.read}`,
      `Pendientes: ${s.pending}`,
      '',
      'DETALLE'
    ];

    readingOrders.slice()
      .sort((a,b) => Number(a.originalSequence || a.sequence || 0) - Number(b.originalSequence || b.sequence || 0))
      .forEach((o,i) => {
        const status = o.status === 'read' ? 'VISITADO' : 'PENDIENTE';
        const routePart = READING_MODE === 'residencial' && o.sourceRoute ? `Ruta ${o.sourceRoute} · ` : '';
        const timePart = o.status === 'read' && o.readAt
          ? ' · ' + new Date(o.readAt).toLocaleTimeString('es-CR',{hour:'2-digit',minute:'2-digit'})
          : '';
        const lecturaPart = (READING_MODE === 'residencial' && String(o.lectura ?? '').trim()
          ? (o.medidorGeneracion ? ' · Lectura 4Q ' : ' · Lectura ') + String(o.lectura).trim()
          : '') + (o.medidorGeneracion && String(o.lecturaGeneracion ?? '').trim()
          ? ' · Lectura generación ' + String(o.lecturaGeneracion).trim()
          : '');
        const meterPart = o.medidorGeneracion
          ? `Medidor 4Q ${o.medidor} · Medidor generación ${o.medidorGeneracion}`
          : `Medidor ${o.medidor}`;
        lines.push(`${String(i+1).padStart(2,'0')}. ${routePart}Localización ${o.localizacion} · ${meterPart} · ${status}${lecturaPart}${timePart}`);
      });

    return lines.join('\n');
  }

  copyReadingSummary = function () {
    const text = buildReadingReport();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => showReadingToast('Control copiado.'));
    } else {
      prompt('Copia el reporte:', text);
    }
  };

  window.downloadReadingReport = function () {
    const text = buildReadingReport();
    const blob = new Blob([text],{type:'text/plain;charset=utf-8'});
    const a = document.createElement('a');
    const safe = String(readingRouteInfo.name || 'lectura').replace(/[^a-z0-9_-]+/gi,'-');
    a.href = URL.createObjectURL(blob);
    a.download = `reporte-${safe}-${localDateKey()}.txt`;
    document.body.appendChild(a);
    a.click();
    const url = a.href;
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url),1000);
    showReadingToast('Control descargado.');
  };

  window.shareReadingReport = async function () {
    const text = buildReadingReport();
    if (navigator.share) {
      try {
        await navigator.share({title:'Control de recorrido CNFL',text});
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    copyReadingSummary();
  };

  window.shareReadingPdf = async function () {
    if (!Array.isArray(readingOrders) || !readingOrders.length) {
      showReadingToast('Todavía no hay paradas cargadas para generar el PDF.');
      return;
    }
    if (!window.CNFLReportPdf || typeof window.CNFLReportPdf.buildReadingPdf !== 'function') {
      showReadingToast('No se cargó el generador de PDF. Recargá la app.');
      return;
    }
    try {
      const stats = getReadingStats();
      const bytes = window.CNFLReportPdf.buildReadingPdf({
        mode: READING_MODE,
        routeInfo: readingRouteInfo,
        orders: readingOrders
      });
      const filename = window.CNFLReportPdf.safeFilename('reporte-' + READING_MODE, readingRouteInfo?.name || '');
      const result = await window.CNFLReportPdf.shareOrDownloadPdf({
        bytes,
        filename,
        title: READING_MODE === 'residencial' ? 'Control de Lectura Residencial · CNFL' : 'Control de Lectura de Demanda · CNFL',
        text: `${readingRouteInfo?.name || 'Lectura'}: ${stats.read} visitados, ${stats.pending} pendientes.`
      });
      if (result.method === 'share') showReadingToast('Reporte PDF listo para compartir.');
      else if (result.method === 'download') showReadingToast(`PDF descargado: ${filename}`);
    } catch (_) {
      showReadingToast('No se pudo generar el PDF.');
    }
  };

  resetReadingDay = function () {
    if (!confirm('¿Reiniciar esta jornada de lectura? La memoria GPS NO se borra.')) return;

    readingOrders = readingOrders
      .slice()
      .sort((a,b) => Number(a.originalSequence || 0) - Number(b.originalSequence || 0))
      .map((o,index) => ({
        ...o,
        status:'pending',
        readAt:'',
        deferredAt:'',
        deferCount:0,
        sequence:index + 1
      }));

    readingRouteMeta = null;
    saveReadingState();
    renderAll();
    switchReadingTab('route', document.getElementById('tabRoute'));
    showReadingToast('Jornada reiniciada. La memoria GPS se conserva.');
  };

  function distanceMeters(lat1, lon1, lat2, lon2) {
    const toRad = n => n * Math.PI / 180;
    const R = 6371000;
    const p1 = toRad(lat1);
    const p2 = toRad(lat2);
    const dp = toRad(lat2 - lat1);
    const dl = toRad(lon2 - lon1);
    const a = Math.sin(dp / 2) ** 2 +
      Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function renderNearbyPanel(rows, title) {
    const panel = document.getElementById('nearbyReadingPanel');
    if (!panel) return;

    if (!rows.length) {
      panel.innerHTML = '<div class="nearby-empty">No hay otros pendientes con GPS disponible.</div>';
      panel.classList.add('show');
      return;
    }

    panel.innerHTML = `
      <div class="nearby-head">
        <div><strong>${escapeHtml(title)}</strong><span>No cambia tu ruta hasta que elijás uno.</span></div>
        <button onclick="document.getElementById('nearbyReadingPanel').classList.remove('show')">×</button>
      </div>
      <div class="nearby-list">
        ${rows.map(item => `
          <button class="nearby-item" onclick="setNextReading('${item.order.localizacion}')">
            <span><strong>${escapeHtml(item.order.medidor)}</strong><small>${escapeHtml(item.order.localizacion)}</small></span>
            <b>${item.distance < 1000 ? Math.round(item.distance) + ' m' : (item.distance / 1000).toFixed(1) + ' km'}</b>
          </button>
        `).join('')}
      </div>`;
    panel.classList.add('show');
  }

  window.showNearbyReadings = async function () {
    const panel = document.getElementById('nearbyReadingPanel');
    if (panel) {
      panel.innerHTML = '<div class="nearby-empty"><i class="fa-solid fa-spinner fa-spin"></i> Buscando pendientes cercanos…</div>';
      panel.classList.add('show');
    }

    try {
      const pos = await getCurrentPositionPromise();
      const lat = Number(pos.coords.latitude);
      const lon = Number(pos.coords.longitude);
      const current = readingOrders.find(o => o.status !== 'read');

      let candidates = readingOrders
        .filter(o =>
          o.status !== 'read' &&
          Number.isFinite(Number(o.lat)) &&
          Number.isFinite(Number(o.lon)) &&
          o.gpsStatus !== 'conflict'
        )
        .map(order => ({
          order,
          distance: distanceMeters(lat, lon, Number(order.lat), Number(order.lon))
        }))
        .sort((a,b) => a.distance - b.distance);

      if (candidates.length > 1 && current) {
        candidates = candidates.filter(x => x.order.localizacion !== current.localizacion);
      }

      const within250 = candidates.filter(x => x.distance <= 250).slice(0, 5);
      if (within250.length) {
        renderNearbyPanel(within250, `${within250.length} pendientes a menos de 250 m`);
      } else {
        renderNearbyPanel(candidates.slice(0, 3), 'No hay pendientes a menos de 250 m · más cercanos');
      }
    } catch (err) {
      if (panel) {
        panel.innerHTML = '<div class="nearby-empty">No pude obtener tu ubicación. Revisá el permiso de ubicación.</div>';
        panel.classList.add('show');
      }
    }
  };
})();
