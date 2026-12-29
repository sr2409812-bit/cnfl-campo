(function (root) {
  'use strict';

  const PAGE_W = 612;
  const PAGE_H = 792;
  const MARGIN_X = 36;
  const CONTENT_W = PAGE_W - MARGIN_X * 2; // 540 pt
  const FOOTER_Y = 42;
  const BOTTOM_LIMIT = 56;

  // Colores institucionales CNFL (RGB normalizado 0..1)
  const COLORS = {
    navy: [0, 0.149, 0.302],       // #00264D
    blue: [0, 0.200, 0.627],       // #0033A0
    orange: [1, 0.416, 0.075],     // #FF6A13
    orangeDark: [0.761, 0.255, 0.047], // #C2410C
    green: [0.086, 0.541, 0.357],  // #168A5B
    white: [1, 1, 1],
    text: [0.059, 0.090, 0.165],   // #0F172A
    muted: [0.322, 0.404, 0.482],  // #52677B
    sky: [0.655, 0.843, 1],        // #A7D7FF
    panelBg: [0.957, 0.969, 0.980],// #F4F7FA
    rowAlt: [0.969, 0.980, 0.992], // #F7FAFD
    border: [0.831, 0.875, 0.918], // #D4DFEA
    line: [0.886, 0.910, 0.941]    // #E2E8F0
  };

  const CUT_LABELS = {
    cortado: 'Cortado',
    avisado: 'Avisado',
    reconectado: 'Reconectado',
    pago: 'Pagó en sitio',
    ya_cortado: 'Ya cortado',
    no_acceso: 'Sin acceso',
    directo: 'Directo / anomalía',
    otro: 'Otro resultado'
  };

  function fmtNum(n) {
    return Number(n).toFixed(3).replace(/\.?0+$/, '');
  }

  function rgbFill(c) {
    return `${fmtNum(c[0])} ${fmtNum(c[1])} ${fmtNum(c[2])} rg`;
  }

  function rgbStroke(c) {
    return `${fmtNum(c[0])} ${fmtNum(c[1])} ${fmtNum(c[2])} RG`;
  }

  function normalizeText(value) {
    return String(value ?? '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\u20A1/g, 'CRC ')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/\u2026/g, '...')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u00A0]/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function encodeChar(ch) {
    const code = ch.charCodeAt(0);
    if (code === 0x5C) return '\\\\';
    if (code === 0x28) return '\\(';
    if (code === 0x29) return '\\)';
    if (code >= 0x20 && code <= 0x7E) return ch;
    if (code >= 0xA0 && code <= 0xFF) return '\\' + code.toString(8).padStart(3, '0');
    if (code > 0xFF && typeof ch.normalize === 'function') {
      const folded = ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
      let out = '';
      for (let i = 0; i < folded.length; i++) {
        const fc = folded.charCodeAt(i);
        if (fc === 0x5C) out += '\\\\';
        else if (fc === 0x28) out += '\\(';
        else if (fc === 0x29) out += '\\)';
        else if (fc >= 0x20 && fc <= 0x7E) out += folded[i];
        else if (fc >= 0xA0 && fc <= 0xFF) out += '\\' + fc.toString(8).padStart(3, '0');
      }
      return out || ' ';
    }
    return ' ';
  }

  function pdfEscape(value) {
    const clean = normalizeText(value);
    let out = '';
    for (let i = 0; i < clean.length; i++) {
      out += encodeChar(clean[i]);
    }
    return out;
  }

  function approxCharWidth(ch, fontSize, isBold) {
    const factor = isBold ? 1.05 : 1.0;
    if ('ilIj1.,:;|!()\'" '.includes(ch)) return 0.30 * fontSize * factor;
    if ('ftJr[]'.includes(ch)) return 0.37 * fontSize * factor;
    if ('WMm@%&'.includes(ch)) return 0.84 * fontSize * factor;
    if (ch >= 'A' && ch <= 'Z') return 0.67 * fontSize * factor;
    return 0.54 * fontSize * factor;
  }

  function approxTextWidth(text, fontSize, isBold) {
    let w = 0;
    for (let i = 0; i < text.length; i++) {
      w += approxCharWidth(text[i], fontSize, isBold);
    }
    return w;
  }

  function splitLongToken(token, maxWidth, fontSize, isBold) {
    const parts = [];
    let current = '';
    let width = 0;
    for (let i = 0; i < token.length; i++) {
      const ch = token[i];
      const cw = approxCharWidth(ch, fontSize, isBold);
      if (current && width + cw > maxWidth) {
        parts.push(current);
        current = ch;
        width = cw;
      } else {
        current += ch;
        width += cw;
      }
    }
    if (current) parts.push(current);
    return parts;
  }

  function wrapText(value, maxWidthPt, fontSize, isBold) {
    const clean = normalizeText(value);
    if (!clean) return [''];
    const safeWidth = Math.max(12, maxWidthPt - 2);
    const words = clean.split(' ');
    const lines = [];
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const candidate = line ? line + ' ' + word : word;
      if (approxTextWidth(candidate, fontSize, isBold) <= safeWidth) {
        line = candidate;
      } else {
        if (line) {
          lines.push(line);
          line = '';
        }
        if (approxTextWidth(word, fontSize, isBold) <= safeWidth) {
          line = word;
        } else {
          const chunks = splitLongToken(word, safeWidth, fontSize, isBold);
          for (let j = 0; j < chunks.length - 1; j++) lines.push(chunks[j]);
          line = chunks[chunks.length - 1] || '';
        }
      }
    }
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }

  function drawRect(cmds, x, y, w, h, fillColor, strokeColor, lineWidth) {
    if (fillColor) cmds.push(rgbFill(fillColor));
    if (strokeColor) {
      cmds.push(`${fmtNum(lineWidth || 0.6)} w`);
      cmds.push(rgbStroke(strokeColor));
    }
    cmds.push(`${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re ${fillColor && strokeColor ? 'B' : fillColor ? 'f' : 'S'}`);
  }

  function drawLine(cmds, x1, y1, x2, y2, strokeColor, lineWidth) {
    cmds.push(`${fmtNum(lineWidth || 0.5)} w`);
    cmds.push(rgbStroke(strokeColor));
    cmds.push(`${fmtNum(x1)} ${fmtNum(y1)} m ${fmtNum(x2)} ${fmtNum(y2)} l S`);
  }

  function drawText(cmds, text, x, y, fontKey, fontSize, color) {
    cmds.push('BT');
    cmds.push(`/${fontKey} ${fmtNum(fontSize)} Tf`);
    cmds.push(rgbFill(color));
    cmds.push(`1 0 0 1 ${fmtNum(x)} ${fmtNum(y)} Tm`);
    cmds.push(`(${pdfEscape(text)}) Tj`);
    cmds.push('ET');
  }

  function drawTextRight(cmds, text, rightX, y, fontKey, fontSize, color) {
    const clean = normalizeText(text);
    const estW = approxTextWidth(clean, fontSize, fontKey === 'F2');
    drawText(cmds, clean, Math.max(MARGIN_X, rightX - estW), y, fontKey, fontSize, color);
  }

  function formatDateTime(nowInput) {
    const d = nowInput instanceof Date && !Number.isNaN(nowInput.getTime()) ? nowInput : new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return {
      date: `${dd}/${mm}/${yyyy}`,
      time: `${hh}:${mi}`,
      isoDate: `${yyyy}-${mm}-${dd}`
    };
  }

  function formatClock(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '';
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mi}`;
  }

  function safeFilename(prefix, name, nowInput) {
    const stamp = formatDateTime(nowInput).isoDate;
    const base = normalizeText(prefix || 'reporte')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'reporte';
    const extra = normalizeText(name || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    return extra ? `${base}-${extra}-${stamp}.pdf` : `${base}-${stamp}.pdf`;
  }

  function stringToBytes(str) {
    const bytes = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) {
      bytes[i] = str.charCodeAt(i) & 0xFF;
    }
    return bytes;
  }

  function assemblePdf(pageStreams) {
    const objects = [];
    const addObj = body => {
      objects.push(body);
      return objects.length;
    };

    // 1: Catalog, 2: Pages, 3: Helvetica (/F1), 4: Helvetica-Bold (/F2)
    addObj(''); // placeholder 1
    addObj(''); // placeholder 2
    const f1Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const f2Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

    const pageIds = [];
    for (let i = 0; i < pageStreams.length; i++) {
      const streamData = pageStreams[i];
      const contentId = addObj(`<< /Length ${streamData.length} >>\nstream\n${streamData}\nendstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
        `/Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R >> >> ` +
        `/Contents ${contentId} 0 R >>`
      );
      pageIds.push(pageId);
    }

    objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
    objects[1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

    const chunks = [];
    const offsets = [0];
    let bytePos = 0;

    const pushPart = str => {
      chunks.push(str);
      bytePos += str.length;
    };

    pushPart(`%PDF-1.4\n%${String.fromCharCode(0xE2, 0xE3, 0xCF, 0xD3)}\n`);
    for (let i = 0; i < objects.length; i++) {
      offsets.push(bytePos);
      pushPart(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
    }

    const xrefOffset = bytePos;
    pushPart(`xref\n0 ${objects.length + 1}\n`);
    pushPart('0000000000 65535 f \n');
    for (let i = 1; i <= objects.length; i++) {
      pushPart(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    pushPart(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

    return stringToBytes(chunks.join(''));
  }

  function statusColorFor(tone) {
    if (tone === 'ok') return COLORS.green;
    if (tone === 'warn') return COLORS.orangeDark;
    if (tone === 'info') return COLORS.blue;
    return COLORS.text;
  }

  function buildPdfDocument(spec) {
    const dt = formatDateTime(spec && spec.now);
    const title = normalizeText(spec?.title || 'Reporte de Campo');
    const eyebrow = normalizeText(spec?.eyebrow || 'COMPAÑÍA NACIONAL DE FUERZA Y LUZ · CNFL CAMPO');
    const subtitle = normalizeText(spec?.subtitle || `Fecha: ${dt.date} · Hora: ${dt.time}`);
    const kpis = Array.isArray(spec?.kpis) ? spec.kpis : [];
    const summaryLine = normalizeText(spec?.summaryLine || '');
    const columns = Array.isArray(spec?.columns) ? spec.columns : [];
    const rows = Array.isArray(spec?.rows) ? spec.rows : [];
    const emptyText = normalizeText(spec?.emptyText || 'Sin registros para mostrar en este reporte.');
    const footerLeft = normalizeText(spec?.footerLeft || `Generado sin conexión desde CNFL Campo · ${dt.date} ${dt.time}`);

    const pages = [];
    let cmds = [];
    let cursorY = PAGE_H;

    function startFirstPage() {
      cmds = [];
      // Encabezado institucional
      drawRect(cmds, 0, PAGE_H - 78, PAGE_W, 78, COLORS.navy);
      drawRect(cmds, 0, PAGE_H - 82, PAGE_W, 4, COLORS.orange);
      drawText(cmds, eyebrow, MARGIN_X, PAGE_H - 27, 'F2', 8, COLORS.sky);
      drawText(cmds, title, MARGIN_X, PAGE_H - 48, 'F2', 15, COLORS.white);
      drawText(cmds, subtitle, MARGIN_X, PAGE_H - 65, 'F1', 9.2, [0.855, 0.906, 0.961]);
      cursorY = PAGE_H - 96;

      // Tarjetas KPI
      if (kpis.length) {
        const gap = 10;
        const cardW = (CONTENT_W - gap * (kpis.length - 1)) / kpis.length;
        const cardH = 44;
        const cardY = cursorY - cardH;
        for (let i = 0; i < kpis.length; i++) {
          const item = kpis[i];
          const x = MARGIN_X + i * (cardW + gap);
          drawRect(cmds, x, cardY, cardW, cardH, COLORS.panelBg, COLORS.border, 0.7);
          const accent = item.tone === 'ok' ? COLORS.green : item.tone === 'warn' ? COLORS.orangeDark : COLORS.navy;
          drawRect(cmds, x, cardY + cardH - 3, cardW, 3, accent);
          drawText(cmds, String(item.value ?? 0), x + 10, cardY + 18, 'F2', 16, accent);
          drawText(cmds, String(item.label || '').toUpperCase(), x + 10, cardY + 7, 'F2', 7.2, COLORS.muted);
        }
        cursorY = cardY - 12;
      }

      // Resumen por estados
      if (summaryLine) {
        const sLines = wrapText(summaryLine, CONTENT_W - 14, 8, false);
        const boxH = Math.max(18, sLines.length * 10 + 8);
        const boxY = cursorY - boxH;
        drawRect(cmds, MARGIN_X, boxY, CONTENT_W, boxH, [0.933, 0.957, 0.988], COLORS.border, 0.5);
        for (let i = 0; i < sLines.length; i++) {
          drawText(cmds, sLines[i], MARGIN_X + 7, boxY + boxH - 11.5 - i * 10, 'F1', 8, COLORS.navy);
        }
        cursorY = boxY - 10;
      }

      drawTableHeader();
    }

    function startContinuationPage() {
      pages.push(cmds);
      cmds = [];
      drawRect(cmds, 0, PAGE_H - 42, PAGE_W, 42, COLORS.navy);
      drawRect(cmds, 0, PAGE_H - 45, PAGE_W, 3, COLORS.orange);
      drawText(cmds, `CNFL CAMPO · ${title} (continuación)`, MARGIN_X, PAGE_H - 26, 'F2', 10.5, COLORS.white);
      drawTextRight(cmds, subtitle, PAGE_W - MARGIN_X, PAGE_H - 26, 'F1', 8, COLORS.sky);
      cursorY = PAGE_H - 60;
      drawTableHeader();
    }

    function drawTableHeader() {
      if (!columns.length) return;
      const headH = 22;
      const y = cursorY - headH;
      drawRect(cmds, MARGIN_X, y, CONTENT_W, headH, COLORS.navy);
      let x = MARGIN_X;
      for (let i = 0; i < columns.length; i++) {
        const col = columns[i];
        drawText(cmds, col.label || '', x + 5, y + 7.5, 'F2', 8.2, COLORS.white);
        x += col.width;
      }
      cursorY = y;
    }

    startFirstPage();

    if (!rows.length) {
      const boxY = cursorY - 34;
      drawRect(cmds, MARGIN_X, boxY, CONTENT_W, 34, COLORS.panelBg, COLORS.border, 0.6);
      drawText(cmds, emptyText, MARGIN_X + 10, boxY + 13, 'F1', 9, COLORS.muted);
    } else {
      const bodyFont = 8;
      const lineStep = 10.2;
      for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        const cellLines = [];
        let maxLines = 1;
        for (let c = 0; c < columns.length; c++) {
          const col = columns[c];
          const raw = Array.isArray(row.cells) ? row.cells[c] : '';
          const wrapped = wrapText(raw, col.width - 10, bodyFont, !!col.bold);
          cellLines.push(wrapped);
          if (wrapped.length > maxLines) maxLines = wrapped.length;
        }
        const rowH = Math.max(20, maxLines * lineStep + 8);
        if (cursorY - rowH < BOTTOM_LIMIT) {
          startContinuationPage();
        }
        const rowY = cursorY - rowH;
        if (r % 2 === 1) {
          drawRect(cmds, MARGIN_X, rowY, CONTENT_W, rowH, COLORS.rowAlt);
        }
        drawLine(cmds, MARGIN_X, rowY, MARGIN_X + CONTENT_W, rowY, COLORS.line, 0.5);

        let x = MARGIN_X;
        for (let c = 0; c < columns.length; c++) {
          const col = columns[c];
          const lines = cellLines[c];
          const isStatus = !!col.statusTone;
          const color = isStatus ? statusColorFor(row.tone) : COLORS.text;
          const fontKey = col.bold || isStatus ? 'F2' : 'F1';
          const textTopY = rowY + rowH - 11.5;
          for (let li = 0; li < lines.length; li++) {
            drawText(cmds, lines[li], x + 5, textTopY - li * lineStep, fontKey, bodyFont, color);
          }
          x += col.width;
        }
        cursorY = rowY;
      }
    }

    pages.push(cmds);
    const totalPages = pages.length;
    const streams = pages.map((pageCmds, idx) => {
      drawLine(pageCmds, MARGIN_X, FOOTER_Y, MARGIN_X + CONTENT_W, FOOTER_Y, COLORS.border, 0.6);
      drawText(pageCmds, footerLeft, MARGIN_X, FOOTER_Y - 12, 'F1', 7.5, COLORS.muted);
      drawTextRight(pageCmds, `Página ${idx + 1} de ${totalPages}`, PAGE_W - MARGIN_X, FOOTER_Y - 12, 'F2', 7.5, COLORS.muted);
      return pageCmds.join('\n');
    });

    return assemblePdf(streams);
  }

  function snapshotFromOrders(orders) {
    const list = Array.isArray(orders) ? orders : [];
    const managed = list.filter(o => o && o.status && o.status !== 'pending');
    const keys = ['cortado', 'avisado', 'reconectado', 'pago', 'ya_cortado', 'no_acceso', 'directo'];
    const groups = keys.map(key => ({
      key,
      label: CUT_LABELS[key] || key,
      rows: managed.filter(o => o.status === key)
    }));
    const unknown = managed.filter(o => !keys.includes(o.status));
    if (unknown.length) groups.push({ key: 'otro', label: 'Otro resultado', rows: unknown });
    return {
      total: list.length,
      managed: managed.length,
      pending: list.length - managed.length,
      groups,
      rows: managed.slice().sort((a, b) =>
        String(a.localizacion || '').localeCompare(String(b.localizacion || ''), 'es', { numeric: true })
      )
    };
  }

  function cutTone(status) {
    if (status === 'cortado' || status === 'reconectado' || status === 'pago') return 'ok';
    if (status === 'no_acceso' || status === 'directo') return 'warn';
    return 'info';
  }

  function buildCutsPdf(input) {
    const opts = input || {};
    const dt = formatDateTime(opts.now);
    const report = opts.report || snapshotFromOrders(opts.orders);
    const groups = Array.isArray(report.groups) ? report.groups : [];
    const summaryParts = groups
      .filter(g => Array.isArray(g.rows) && g.rows.length > 0)
      .map(g => `${g.label}: ${g.rows.length}`);

    const rows = (Array.isArray(report.rows) ? report.rows : []).map(row => {
      const label = groups.find(g => g.key === row.status)?.label || CUT_LABELS[row.status] || 'Otro resultado';
      const ordenNis = [
        row.orden ? `Ord. ${row.orden}` : '',
        row.nis ? `NIS ${row.nis}` : ''
      ].filter(Boolean).join(' / ') || '-';
      const detail = [
        row.lectura !== undefined && String(row.lectura).trim() ? `Lectura: ${row.lectura}` : '',
        row.sello_retirado ? `Sello ret.: ${row.sello_retirado}` : '',
        row.sello_instalado ? `Sello inst.: ${row.sello_instalado}` : '',
        row.observaciones ? String(row.observaciones).trim() : ''
      ].filter(Boolean).join(' · ') || '-';
      return {
        tone: cutTone(row.status),
        cells: [
          label,
          row.localizacion || '-',
          ordenNis,
          row.medidor || row.meter || '-',
          detail
        ]
      };
    });

    return buildPdfDocument({
      now: opts.now,
      title: 'Cierre de Jornada · Cortes y Reconexiones',
      subtitle: `Fecha: ${dt.date} · Hora: ${dt.time} · Ordenado por localización`,
      kpis: [
        { label: 'TOTAL ASIGNADAS', value: report.total ?? 0, tone: 'navy' },
        { label: 'GESTIONADAS', value: report.managed ?? 0, tone: 'ok' },
        { label: 'PENDIENTES', value: report.pending ?? 0, tone: (report.pending || 0) > 0 ? 'warn' : 'ok' }
      ],
      summaryLine: summaryParts.length ? `Desglose: ${summaryParts.join(' · ')}` : '',
      columns: [
        { label: 'Resultado', width: 80, statusTone: true },
        { label: 'Localización', width: 78, bold: true },
        { label: 'Orden / NIS', width: 94 },
        { label: 'Medidor', width: 66 },
        { label: 'Lectura / Sellos / Observaciones', width: 222 }
      ],
      rows,
      emptyText: 'Todavía no hay órdenes gestionadas en esta jornada de cortes.'
    });
  }

  function buildReadingPdf(input) {
    const opts = input || {};
    const mode = opts.mode === 'residencial' ? 'residencial' : 'demanda';
    const dt = formatDateTime(opts.now);
    const routeInfo = opts.routeInfo || {};
    const orders = (Array.isArray(opts.orders) ? opts.orders : []).slice().sort(
      (a, b) => Number(a.originalSequence || a.sequence || 0) - Number(b.originalSequence || b.sequence || 0)
    );
    const total = orders.length;
    const readCount = orders.filter(o => o && o.status === 'read').length;
    const pending = Math.max(0, total - readCount);
    const routeName = normalizeText(routeInfo.name || (mode === 'residencial' ? 'Lectura residencial' : 'Lectura de demanda'));
    const routeSub = normalizeText(routeInfo.subtitle || '');

    const columns = mode === 'residencial'
      ? [
          { label: '#', width: 26 },
          { label: 'Ruta', width: 66 },
          { label: 'Localización', width: 82, bold: true },
          { label: 'Medidor', width: 116 },
          { label: 'Estado', width: 68, statusTone: true },
          { label: 'Lectura / Hora', width: 182 }
        ]
      : [
          { label: '#', width: 28 },
          { label: 'Localización', width: 96, bold: true },
          { label: 'Medidor', width: 156 },
          { label: 'Estado', width: 80, statusTone: true },
          { label: 'Hora / Detalle', width: 180 }
        ];

    const rows = orders.map((o, idx) => {
      const isRead = o && o.status === 'read';
      const statusLabel = isRead ? 'VISITADO' : 'PENDIENTE';
      const tone = isRead ? 'ok' : 'warn';
      const meterText = o.medidorGeneracion
        ? `4Q: ${o.medidor || '-'} / Gen: ${o.medidorGeneracion}`
        : String(o.medidor || '-');
      const lecturaParts = [];
      if (mode === 'residencial' && String(o.lectura ?? '').trim()) {
        lecturaParts.push((o.medidorGeneracion ? '4Q: ' : 'Lect: ') + String(o.lectura).trim());
      }
      if (o.medidorGeneracion && String(o.lecturaGeneracion ?? '').trim()) {
        lecturaParts.push('Gen: ' + String(o.lecturaGeneracion).trim());
      }
      const clock = isRead && o.readAt ? formatClock(o.readAt) : '';
      if (clock) lecturaParts.push(`Hora ${clock}`);
      const detail = lecturaParts.join(' · ') || '-';

      return {
        tone,
        cells: mode === 'residencial'
          ? [String(idx + 1).padStart(2, '0'), o.sourceRoute || '-', o.localizacion || '-', meterText, statusLabel, detail]
          : [String(idx + 1).padStart(2, '0'), o.localizacion || '-', meterText, statusLabel, detail]
      };
    });

    const title = mode === 'residencial'
      ? 'Control de Recorrido · Lectura Residencial'
      : 'Control de Recorrido · Lectura de Demanda';
    const subParts = [`Ruta: ${routeName}`];
    if (routeSub) subParts.push(routeSub);
    subParts.push(`Fecha: ${dt.date} · Hora: ${dt.time}`);

    return buildPdfDocument({
      now: opts.now,
      title,
      subtitle: subParts.join(' · '),
      kpis: [
        { label: 'TOTAL', value: total, tone: 'navy' },
        { label: 'VISITADOS', value: readCount, tone: 'ok' },
        { label: 'PENDIENTES', value: pending, tone: pending > 0 ? 'warn' : 'ok' }
      ],
      columns,
      rows,
      emptyText: 'Todavía no hay paradas cargadas en esta ruta de lectura.'
    });
  }

  function buildNotificationsPdf(input) {
    const opts = input || {};
    const dt = formatDateTime(opts.now);
    const stops = Array.isArray(opts.stops) ? opts.stops : [];
    const doneMap = opts.done && typeof opts.done === 'object' ? opts.done : {};
    const total = stops.length;
    const doneCount = stops.filter(s => {
      const loc = Array.isArray(s) ? s[0] : s?.localizacion;
      return !!doneMap[loc];
    }).length;
    const pending = Math.max(0, total - doneCount);

    const rows = stops.map((s, idx) => {
      const loc = String(Array.isArray(s) ? s[0] : (s?.localizacion || '')).trim();
      const isDone = !!doneMap[loc];
      return {
        tone: isDone ? 'ok' : 'warn',
        cells: [
          String(idx + 1).padStart(2, '0'),
          loc.slice(0, 2) || '-',
          loc || '-',
          isDone ? 'GESTIONADA' : 'PENDIENTE'
        ]
      };
    });

    const subParts = [`Fecha: ${dt.date} · Hora: ${dt.time}`];
    if (opts.meta && opts.meta.control) subParts.push(`Control activo: ${opts.meta.control}`);

    return buildPdfDocument({
      now: opts.now,
      title: 'Control de Paradas · Notificaciones',
      subtitle: subParts.join(' · '),
      kpis: [
        { label: 'TOTAL PARADAS', value: total, tone: 'navy' },
        { label: 'GESTIONADAS', value: doneCount, tone: 'ok' },
        { label: 'PENDIENTES', value: pending, tone: pending > 0 ? 'warn' : 'ok' }
      ],
      columns: [
        { label: '#', width: 38 },
        { label: 'Control', width: 68 },
        { label: 'Localización', width: 224, bold: true },
        { label: 'Estado', width: 210, statusTone: true }
      ],
      rows,
      emptyText: 'No hay paradas de notificaciones para incluir en el reporte.'
    });
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return { ok: true, method: 'download', filename };
  }

  async function shareOrDownloadPdf(options) {
    const opts = options || {};
    const bytes = opts.bytes;
    const filename = opts.filename || safeFilename('reporte', '');
    const title = opts.title || 'Reporte CNFL Campo';
    const text = opts.text || '';
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const nav = root.navigator;

    if (typeof root.File === 'function' && nav && typeof nav.share === 'function' && typeof nav.canShare === 'function') {
      try {
        const file = new root.File([blob], filename, { type: 'application/pdf' });
        if (nav.canShare({ files: [file] })) {
          await nav.share({ title, text, files: [file] });
          return { ok: true, method: 'share', filename };
        }
      } catch (err) {
        if (err && err.name === 'AbortError') {
          return { ok: false, method: 'cancelled', filename };
        }
      }
    }

    return triggerDownload(blob, filename);
  }

  const api = {
    pdfEscape,
    wrapText,
    safeFilename,
    buildPdfDocument,
    buildCutsPdf,
    buildReadingPdf,
    buildNotificationsPdf,
    shareOrDownloadPdf
  };

  root.CNFLReportPdf = api;
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
