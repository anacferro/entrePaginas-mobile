import { deflate } from 'pako';
import { encode, widthOf, pdfStr, utf16Hex } from '../converter/writers/pdf.js';

const W = 595.28;
const H = 841.89;
const M = 42;
const AVAIL = W - 2 * M;

const COLORS = {
  forest: [36, 76, 58],
  forestDeep: [23, 51, 37],
  sand: [233, 226, 208],
  sandSoft: [243, 239, 226],
  line: [221, 213, 191],
  text: [31, 42, 36],
  muted: [107, 116, 104],
  sage: [141, 184, 155],
  white: [255, 255, 255],
};

const FONT = { r: 'F1', b: 'F2', i: 'F3' };
const BASE_FONTS = { F1: 'Times-Roman', F2: 'Times-Bold', F3: 'Times-Italic' };

const rgb = (c) => `${(c[0] / 255).toFixed(3)} ${(c[1] / 255).toFixed(3)} ${(c[2] / 255).toFixed(3)}`;
const num = (n) => Number(n).toFixed(2);

function mix(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

function formatDate(date) {
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
}

export function buildReportPdf({ ind, pagesSeries, years, dist, report, finished = [], now = new Date() }) {
  const counter = { n: 0, sample: [] };
  const enc = (text) => encode(String(text ?? ''), counter);
  const pages = [];
  let pg = null;
  let y = 0;

  const newPage = () => {
    pg = { ops: [] };
    pages.push(pg);
    y = M;
  };
  const emit = (op) => pg.ops.push(op);

  const rect = (x, top, w, h, fill) => emit(`${rgb(fill)} rg ${num(x)} ${num(H - top - h)} ${num(w)} ${num(h)} re f\n`);

  const rrect = (x, top, w, h, r, fill, stroke) => {
    const k = 0.5523 * r;
    const x0 = x;
    const x1 = x + w;
    const y0 = H - top - h;
    const y1 = H - top;
    const path =
      `${num(x0 + r)} ${num(y0)} m ${num(x1 - r)} ${num(y0)} l ${num(x1 - r + k)} ${num(y0)} ${num(x1)} ${num(y0 + r - k)} ${num(x1)} ${num(y0 + r)} c ` +
      `${num(x1)} ${num(y1 - r)} l ${num(x1)} ${num(y1 - r + k)} ${num(x1 - r + k)} ${num(y1)} ${num(x1 - r)} ${num(y1)} c ` +
      `${num(x0 + r)} ${num(y1)} l ${num(x0 + r - k)} ${num(y1)} ${num(x0)} ${num(y1 - r + k)} ${num(x0)} ${num(y1 - r)} c ` +
      `${num(x0)} ${num(y0 + r)} l ${num(x0)} ${num(y0 + r - k)} ${num(x0 + r - k)} ${num(y0)} ${num(x0 + r)} ${num(y0)} c h`;
    emit(`${rgb(fill)} rg ${stroke ? `${rgb(stroke)} RG 0.8 w ` : ''}${path} ${stroke ? 'B' : 'f'}\n`);
  };

  const star = (cx, cy, r, fill) => {
    const pts = [];
    for (let i = 0; i < 10; i += 1) {
      const rad = i % 2 === 0 ? r : r * 0.42;
      const ang = (Math.PI / 5) * i - Math.PI / 2;
      pts.push(`${num(cx + rad * Math.cos(ang))} ${num(H - (cy + rad * Math.sin(ang)))}`);
    }
    emit(`${rgb(fill)} rg ${pts.map((pt, i) => `${pt} ${i === 0 ? 'm' : 'l'}`).join(' ')} h f
`);
  };

  const measure = (text, style, size) => widthOf(text, style, size);

  const fit = (text, style, size, maxW) => {
    let t = enc(text);
    if (measure(t, style, size) <= maxW) return t;
    while (t.length > 1 && measure(`${t}...`, style, size) > maxW) t = t.slice(0, -1);
    return `${t.trimEnd()}...`;
  };

  const wrapText = (text, style, size, maxW) => {
    const words = enc(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    words.forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (measure(next, style, size) <= maxW || !line) line = next;
      else {
        lines.push(line);
        line = word;
      }
    });
    if (line) lines.push(line);
    return lines;
  };

  const put = (encoded, x, baseline, { style = 'r', size = 11, color = COLORS.text, align = 'left', spacing = 0 } = {}) => {
    const w = measure(encoded, style, size) + spacing * encoded.length;
    const px = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    emit(`BT /${FONT[style]} ${num(size)} Tf ${rgb(color)} rg ${num(spacing)} Tc ${num(px)} ${num(H - baseline)} Td ${pdfStr(encoded)} Tj ET\n`);
  };

  const ensure = (height) => {
    if (y + height > H - M - 24) newPage();
  };

  const section = (title, need = 0) => {
    ensure(44 + need);
    y += 6;
    put(enc(title), M, y + 14, { style: 'b', size: 15, color: COLORS.forest });
    rect(M, y + 19, 28, 2.5, COLORS.sage);
    y += 30;
  };

  newPage();
  rect(0, 0, W, 100, COLORS.forest);
  rect(0, 100, W, 3, COLORS.sage);
  put(enc('ENTRE PÁGINAS'), M, 36, { style: 'b', size: 10, color: COLORS.sage, spacing: 2.2 });
  put(enc('Relatório de leitura'), M, 68, { style: 'b', size: 29, color: COLORS.white });
  put(enc(`Gerado em ${formatDate(now)}`), M, 88, { style: 'i', size: 11, color: COLORS.sand });
  y = 118;

  section('Seu resumo');
  const summary = report.lines.length ? report.lines : ['Ainda não há leitura suficiente para um resumo.'];
  const summaryLines = summary.map((line) => wrapText(line, 'r', 11.5, AVAIL - 44));
  const boxHeight = summaryLines.reduce((s, l) => s + l.length * 15 + 6, 0) + 18;
  ensure(boxHeight + 6);
  rrect(M, y, AVAIL, boxHeight, 8, COLORS.sandSoft, COLORS.line);
  rect(M, y + 10, 3.5, boxHeight - 20, COLORS.sage);
  let ty = y + 24;
  summaryLines.forEach((lines) => {
    lines.forEach((line, i) => {
      put(line, M + 22, ty, { size: 11.5, color: COLORS.text });
      ty += 15;
      if (i === lines.length - 1) ty += 6;
    });
  });
  y += boxHeight + 6;

  section('Números do seu acervo', 130);
  const tiles = [
    ['Livros lidos', String(ind.finished)],
    ['Lendo agora', String(ind.inProgress)],
    ['Abandonados', String(ind.abandoned)],
    ['Adicionados', String(ind.added)],
    ['Páginas lidas', ind.pagesRead.toLocaleString('pt-BR')],
    ['Média de páginas', ind.avgPagesFinished === null ? '-' : ind.avgPagesFinished.toLocaleString('pt-BR')],
    ['Nota média', ind.avgRating === null ? '-' : ind.avgRating.toFixed(1).replace('.', ',')],
    ['Horas de leitura', ind.hours === null ? '-' : `${String(ind.hours).replace('.', ',')} h`],
    ['Maior sequência', ind.streak.longest ? plural(ind.streak.longest, 'dia', 'dias') : '-'],
    ['Dias de leitura', String(ind.streak.readingDays)],
  ];
  const cols = 5;
  const gap = 6;
  const tw = (AVAIL - gap * (cols - 1)) / cols;
  const th = 50;
  ensure(th * 2 + gap + 6);
  tiles.forEach(([label, value], i) => {
    const x = M + (i % cols) * (tw + gap);
    const top = y + Math.floor(i / cols) * (th + gap);
    rrect(x, top, tw, th, 7, COLORS.sandSoft, COLORS.line);
    put(fit(value, 'b', 18, tw - 8), x + tw / 2, top + 23, { style: 'b', size: 18, color: COLORS.forest, align: 'center' });
    put(fit(label, 'r', 8.5, tw - 8), x + tw / 2, top + 38, { size: 8.5, color: COLORS.muted, align: 'center' });
  });
  y += th * 2 + gap + 8;

  if (ind.goal) {
    ensure(50);
    put(enc(`Meta de ${ind.goal.year}: ${ind.goal.done} de ${ind.goal.target} livros (${ind.goal.percent}%)`), M, y + 10, { style: 'b', size: 11, color: COLORS.text });
    rrect(M, y + 18, AVAIL, 10, 5, COLORS.sand);
    if (ind.goal.percent > 0) rrect(M, y + 18, Math.max(10, (AVAIL * ind.goal.percent) / 100), 10, 5, COLORS.forest);
    y += 40;
  }

  section('Páginas por mês', 96);
  const chartH = 62;
  ensure(chartH + 30);
  const maxPages = Math.max(1, ...pagesSeries.map((d) => d.value));
  const slot = AVAIL / pagesSeries.length;
  const barW = Math.min(24, slot - 8);
  const base = y + chartH;
  rect(M, base, AVAIL, 0.8, COLORS.line);
  pagesSeries.forEach((d, i) => {
    const cx = M + slot * i + slot / 2;
    const bh = d.value > 0 ? Math.max(4, (d.value / maxPages) * (chartH - 16)) : 1.5;
    const last = i === pagesSeries.length - 1;
    rrect(cx - barW / 2, base - bh, barW, bh, Math.min(3, bh / 2), d.value > 0 ? (last ? COLORS.forest : COLORS.sage) : COLORS.sand);
    if (d.value > 0) put(enc(String(d.value)), cx, base - bh - 4, { size: 8, color: COLORS.muted, align: 'center' });
    put(enc(d.label), cx, base + 12, { size: 8.5, color: COLORS.muted, align: 'center' });
    if (i === 0 || String(d.key).endsWith('-01')) put(enc(String(d.key).slice(0, 4)), cx, base + 22, { style: 'b', size: 8, color: COLORS.forest, align: 'center' });
  });
  y = base + 28;

  section('Calendário de leitura por ano', 130);
  const opacity = [0, 0.3, 0.55, 0.8, 1];
  const levelColor = (l) => (l ? mix(COLORS.sand, COLORS.forest, opacity[l]) : mix(COLORS.sand, COLORS.white, 0.35));
  const labelW = 24;
  const gridW = AVAIL - labelW;
  years.heat.forEach((yc, yi) => {
    const weeks = yc.columns.length;
    const pitch = gridW / weeks;
    const cell = pitch - 1.8;
    const rgap = 1.8;
    const blockH = 18 + 12 + 7 * (cell + rgap) + 10;
    ensure(blockH);
    if (yi > 0) y += 4;
    put(enc(String(yc.year)), M, y + 12, { style: 'b', size: 13, color: COLORS.forest });
    const info = `${plural(yc.days, 'dia com leitura', 'dias com leitura')} · ${plural(yc.pages, 'página', 'páginas')} · ${plural(yc.finished, 'livro concluído', 'livros concluídos')}`;
    put(enc(info), W - M, y + 12, { style: 'i', size: 9.5, color: COLORS.muted, align: 'right' });
    y += 18;
    yc.monthMarks.forEach((m) => put(enc(m.label), M + labelW + m.week * pitch, y + 8, { size: 8, color: COLORS.muted }));
    const gridTop = y + 12;
    ['seg', '', 'qua', '', 'sex', '', 'dom'].forEach((label, r) => {
      if (label) put(enc(label), M, gridTop + r * (cell + rgap) + cell - 0.5, { size: 7, color: COLORS.muted });
    });
    yc.columns.forEach((col, w) => {
      col.forEach((c, r) => {
        if (c.skip) return;
        rrect(M + labelW + w * pitch, gridTop + r * (cell + rgap), cell, cell, 1.6, levelColor(c.level));
      });
    });
    y = gridTop + 7 * (cell + rgap) + 8;
  });
  const legendRight = W - M;
  put(enc('Mais'), legendRight, y + 8, { size: 8.5, color: COLORS.muted, align: 'right' });
  const lw = widthOf(enc('Mais'), 'r', 8.5);
  [4, 3, 2, 1, 0].forEach((l, i) => rrect(legendRight - lw - 6 - (i + 1) * 12, y - 1, 9, 9, 2, levelColor(l)));
  put(enc('Menos'), legendRight - lw - 6 - 5 * 12 - 4, y + 8, { size: 8.5, color: COLORS.muted, align: 'right' });
  put(enc('Cada quadradinho é um dia; mais escuro, mais páginas lidas.'), M, y + 8, { style: 'i', size: 9, color: COLORS.muted });
  y += 20;

  if (years.summary.length > 1) {
    section('Resumo por ano', 24 + Math.min(years.summary.length, 8) * 20);
    const colsX = [M + 10, M + AVAIL * 0.34, M + AVAIL * 0.62, M + AVAIL - 10];
    ensure(22);
    rect(M, y, AVAIL, 20, COLORS.forest);
    ['Ano', 'Livros concluídos', 'Páginas lidas', 'Dias de leitura'].forEach((h, i) => {
      put(enc(h), colsX[i], y + 14, { style: 'b', size: 9.5, color: COLORS.white, align: i === 3 ? 'right' : 'left' });
    });
    y += 20;
    years.summary.slice(0, 12).forEach((r, i) => {
      ensure(20);
      if (i % 2 === 0) rect(M, y, AVAIL, 20, COLORS.sandSoft);
      put(enc(String(r.year)), colsX[0], y + 14, { style: 'b', size: 10, color: COLORS.forest });
      put(enc(String(r.finished)), colsX[1], y + 14, { size: 10, color: COLORS.text });
      put(enc(r.pages.toLocaleString('pt-BR')), colsX[2], y + 14, { size: 10, color: COLORS.text });
      put(enc(String(r.days)), colsX[3], y + 14, { size: 10, color: COLORS.text, align: 'right' });
      y += 20;
    });
    y += 8;
  }

  if (finished.length) {
    const rowH2 = 28;
    const shown = finished.slice(0, 6);
    section('Últimas leituras concluídas', 30);
    shown.forEach((b, i) => {
      ensure(rowH2 + 4);
      if (i > 0) rect(M, y, AVAIL, 0.6, COLORS.line);
      put(fit(b.title, 'b', 11, AVAIL - 150), M, y + 13, { style: 'b', size: 11, color: COLORS.text });
      put(fit(b.author || 'Autor não informado', 'i', 9.5, AVAIL - 150), M, y + 24, { style: 'i', size: 9.5, color: COLORS.muted });
      put(enc(b.date), W - M, y + 13, { size: 9.5, color: COLORS.muted, align: 'right' });
      if (b.stars) {
        for (let k = 0; k < 5; k += 1) star(W - M - 8 - (4 - k) * 12, y + 20, 5, k < b.stars ? COLORS.forest : COLORS.sand);
      }
      y += rowH2;
    });
    y += 6;
  }

  section('Como você lê', 250);
  const blocks = [
    ['Gênero', dist.genre],
    ['Autor', dist.author],
    ['Idioma', dist.language],
    ['Década', dist.decade],
    ['Tipo', dist.type],
    ['País do autor', dist.country],
  ];
  const colGap = 18;
  const bw = (AVAIL - colGap * 2) / 3;
  const rowH = 26;
  const groupH = 18 + 5 * rowH + 8;
  for (let line = 0; line < 2; line += 1) {
    ensure(groupH);
    blocks.slice(line * 3, line * 3 + 3).forEach(([title, rows], bi) => {
      const x = M + bi * (bw + colGap);
      put(enc(title.toUpperCase()), x, y + 8, { style: 'b', size: 9, color: COLORS.muted, spacing: 1.2 });
      const shown = rows.slice(0, 5);
      if (!shown.length) put(enc('Sem dados'), x, y + 30, { style: 'i', size: 10, color: COLORS.muted });
      const max = Math.max(1, ...shown.map((r) => r.count));
      shown.forEach((r, i) => {
        const top = y + 18 + i * rowH;
        put(fit(r.label, 'r', 10.5, bw - 26), x, top + 11, { size: 10.5, color: COLORS.text });
        put(enc(String(r.count)), x + bw, top + 11, { style: 'b', size: 10.5, color: COLORS.forest, align: 'right' });
        rrect(x, top + 15, bw, 5, 2.5, COLORS.sand);
        rrect(x, top + 15, Math.max(5, (bw * r.count) / max), 5, 2.5, COLORS.sage);
      });
    });
    y += groupH;
  }
  put(enc(`Considera ${plural(dist.total, 'livro lido', 'livros lidos')}.${dist.aiCount ? ' Informações que a fonte não traz foram estimadas pela IA e podem errar.' : ''}`), M, y + 4, { style: 'i', size: 9.5, color: COLORS.muted });
  y += 20;

  if (report.caveats.length) {
    section('Observações');
    report.caveats.forEach((c) => {
      const lines = wrapText(c, 'i', 10, AVAIL - 14);
      ensure(lines.length * 13 + 6);
      rect(M, y + 4, 4, 4, COLORS.sage);
      lines.forEach((line, i) => put(line, M + 12, y + 9 + i * 13, { style: 'i', size: 10, color: COLORS.muted }));
      y += lines.length * 13 + 6;
    });
  }

  const total = pages.length;
  pages.forEach((p, i) => {
    pg = p;
    rect(M, H - M + 2, AVAIL, 0.6, COLORS.line);
    put(enc('Entre Páginas · Relatório de leitura'), M, H - M + 16, { style: 'i', size: 8.5, color: COLORS.muted });
    put(enc(`página ${i + 1} de ${total}`), W - M, H - M + 16, { size: 8.5, color: COLORS.muted, align: 'right' });
  });

  const objects = [];
  const add = (body) => {
    objects.push(body);
    return objects.length;
  };
  const bytesOf = (text) => Uint8Array.from(text, (c) => c.charCodeAt(0) & 255);
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add(null);
  const fontRefs = {};
  Object.entries(BASE_FONTS).forEach(([key, name]) => {
    fontRefs[key] = add(`<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`);
  });
  const infoRef = add(`<< /Title ${utf16Hex('Relatório de leitura')} /Producer ${utf16Hex('Entre Páginas')} >>`);
  const fonts = Object.entries(fontRefs).map(([k, r]) => `/${k} ${r} 0 R`).join(' ');
  const pageRefs = pages.map((p) => {
    const content = deflate(bytesOf(p.ops.join('')));
    const contentRef = add({ dict: `/Length ${content.length} /Filter /FlateDecode`, bytes: content });
    return add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(W)} ${num(H)}] /Contents ${contentRef} 0 R /Resources << /Font << ${fonts} >> >> >>`);
  });
  objects[1] = `<< /Type /Pages /Count ${pageRefs.length} /Kids [${pageRefs.map((r) => `${r} 0 R`).join(' ')}] >>`;

  const chunks = [];
  let length = 0;
  const push = (data) => {
    const bytes = typeof data === 'string' ? bytesOf(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  push('%PDF-1.4\n%âãÏÓ\n');
  const offsets = [];
  objects.forEach((obj, i) => {
    offsets.push(length);
    push(`${i + 1} 0 obj\n`);
    if (typeof obj === 'string') push(`${obj}\n`);
    else {
      push(`<< ${obj.dict} >>\nstream\n`);
      push(obj.bytes);
      push('\nendstream\n');
    }
    push('endobj\n');
  });
  const xref = length;
  push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((off) => `${String(off).padStart(10, '0')} 00000 n \n`).join('')}`);
  push(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${infoRef} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const bytes = new Uint8Array(length);
  let at = 0;
  chunks.forEach((c) => {
    bytes.set(c, at);
    at += c.length;
  });
  return { bytes, pages: total };
}
