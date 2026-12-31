// Peças visuais compartilhadas
import { marcas } from './dominio.js';
import { prefs } from './prefs.js';
export const $ = (s, r) => (r || document).querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const TRACOS = {
  alvo: '<circle cx="12" cy="12" r="8.500"/>',
  cima: '<path d="M5 15l7-7 7 7"/>', baixo: '<path d="M5 9l7 7 7-7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', pausa: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 4l13 8-13 8z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', menos: '<path d="M5 12h14"/>', mais: '<path d="M5 12h14M12 5v14"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5"/>', ir: '<path d="M9 5l7 7-7 7"/>', voltar: '<path d="M15 5l-7 7 7 7"/>',
  chama: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2.5 1.5-4 2.5-5 .3 1.800 1 2.500 2 3C10.500 9 10.500 6 12 3z"/>',
  alerta: '<path d="M12 4L2.500 20h19zM12 10v4.500M12 17.200v.1"/>', sobe: '<path d="M4 17l6-6 4 4 6-8M15 7h5v5"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.1"/>',
  halter: '<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>', pulso: '<path d="M2 12h5l3-7 4 14 3-7h5"/>', editar: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>'
};
export const icone = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${TRACOS[n]}</svg>`;

export function toast(m, ms, acao) {
  const t = $('#toast'); t.textContent = m; t.classList.add('on');
  if (acao) { const b = document.createElement('button'); b.textContent = acao[0]; b.onclick = () => { t.classList.remove('on'); acao[1](); }; t.append(b); }
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms || 2500);
}
export const vibrar = p => { try { prefs.vibrar && navigator.userActivation?.hasBeenActive !== false && navigator.vibrate && navigator.vibrate(p); } catch { /* sem suporte */ } };

export function confirmar(titulo, texto, botao) {
  return new Promise(res => {
    const d = document.createElement('dialog'); d.className = 'modal';
    d.innerHTML = `<form method="dialog"><h2>${esc(titulo)}</h2><p class="mut">${esc(texto)}</p>
      <div class="lado"><button class="bt" value="">Cancelar</button><button class="bt pri" value="sim">${esc(botao)}</button></div></form>`;
    d.addEventListener('close', () => { res(d.returnValue === 'sim'); d.remove(); });
    document.body.append(d); d.showModal();
  });
}

export function confete(n, pai) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cores = ['#FFC72C', '#7FE0A8', '#8CC8FF', '#F3F7F2'];
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i'); s.className = 'conf';
    s.style.cssText = `left:${Math.random() * 100}vw;background:${cores[i % 4]};animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random() * .5}s`;
    (pai || document.body).append(s); setTimeout(() => s.remove(), 5000);
  }
}

// Anilhas numa barra. l: [{ h: altura, c: 'cheia' | 'vez' | 'cardio' | '', idade: ms desde que entrou, para a animação não recomeçar a cada desenho }]
export const anilhas = l => `<svg class="anilhas" viewBox="0 0 ${l.length * 16} 60" preserveAspectRatio="none" aria-hidden="true">${l.map((a, i) => `<rect class="${a.c}${a.idade == null ? '' : ' nova'}" ${a.idade == null ? '' : `style="animation-delay:-${a.idade}ms"`} x="${i * 16 + 2}" y="${(30 - a.h / 2).toFixed(1)}" width="12" height="${a.h.toFixed(1)}" rx="3"/>`).join('')}</svg>`;

// Subseções de cada aba
export const sub = { treino: 'fichas', evolucao: 'resumo', cardio: 'registrar', perfil: 'corpo' };
export const subabas = (aba, l) => `<div class="sub" role="group" aria-label="Subseções">${l.map(([k, r]) => `<button data-acao="sub" data-a="${aba}" data-k="sub-${k}" data-v="${k}" aria-pressed="${sub[aba] === k}">${r}</button>`).join('')}</div>`;
export const entrada = (id, r, v, attr = '') => `<div><label class="f" for="${id}">${r}</label><input class="t" id="${id}" autocomplete="off" value="${esc(v)}" ${attr}></div>`;
export const seletor = (id, r, ops, v, attr = '') => `<div><label class="f" for="${id}">${r}</label><select id="${id}" ${attr}>${ops.map(o => { const [k, n] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(n)}</option>`; }).join('')}</select></div>`;
export const numeros = l => `<section class="numeros">${l.map(([v, r]) => `<div><b class="num">${v}</b><span>${r}</span></div>`).join('')}</section>`;
export function baixar(nome, texto, tipo) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export const barra = (a, b, rotulo) => `<div class="barra" role="progressbar" aria-label="${esc(rotulo)}" aria-valuemin="0" aria-valuemax="${b}" aria-valuenow="${Math.min(a, b)}"><i style="width:${b ? Math.min(100, a * 100 / b) : 0}%"></i></div>`;
export const vazio = (ic, titulo, texto) => `<div class="vazio">${icone(ic)}<b>${esc(titulo)}</b><span class="mut">${esc(texto)}</span></div>`;

// pontos: [{ r: rótulo, v: valor, t: data em ms, para o eixo respeitar o tempo entre sessões }]. Uma série só.
// O último valor e o melhor vão escritos; os outros ficam no toque/mouse e na tabela.
const nf = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
export function grafico({ pontos, tipo, unidade, nome, meta, cor = '' }) {
  const W = 340, H = 160, E = 40, B = 22, T = 22, larg = W - E - 6, alt = H - B - T, n = pontos.length;
  const vs = pontos.map(p => p.v), linha = tipo === 'linha', ult = n - 1, topo = vs.indexOf(Math.max(...vs)), t0 = pontos[0].t, dt = pontos[ult].t - t0;
  let mn = linha ? Math.min(...vs) : 0, mx = Math.max(...vs, meta || 0);
  if (linha) { const f = Math.max((mx - mn) * .15, mx * .01, .01); mn = Math.max(0, mn - f); mx += f; } else mx = Math.max(mx, 1);
  const x = i => linha ? E + 6 + (dt > 0 ? (pontos[i].t - t0) / dt * (larg - 12) : n > 1 ? i * (larg - 12) / (n - 1) : larg / 2) : E + (i + .5) * larg / n;
  const y = v => T + alt - (v - mn) / (mx - mn) * alt;
  const grade = marcas(mn, mx).map(v => `<line class="g-grade" x1="${E}" x2="${W}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="${E - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${nf(v)}</text>`).join('');
  const lb = Math.max(3, Math.min(20, larg / n - 4)), q = Math.min(4, lb / 2), folga = n > 1 && linha ? Math.min(...pontos.slice(1).map((_, i) => x(i + 1) - x(i))) : 99;
  const ponto = i => `<circle class="g-ponto" cx="${x(i).toFixed(1)}" cy="${y(vs[i]).toFixed(1)}" r="${i === ult || i === topo ? 5 : 4}"/>`;
  const corpo = linha
    ? `<polyline class="g-linha" points="${pontos.map((p, i) => x(i).toFixed(1) + ',' + y(p.v).toFixed(1)).join(' ')}"/>${pontos.map((_, i) => folga >= 10 || i === ult || i === topo ? ponto(i) : '').join('')}`
    : pontos.map((p, i) => p.v ? `<path class="g-barra" d="M${x(i) - lb / 2} ${y(0)}V${Math.min(y(0), y(p.v) + q)}q0-${q} ${q}-${q}h${lb - 2 * q}q${q} 0 ${q} ${q}V${y(0)}z"/>` : '').join('');
  const rot = i => `<text class="g-valor" x="${Math.min(Math.max(x(i), E + 14), W - 2 - nf(vs[i]).length * 3.6).toFixed(1)}" y="${(y(vs[i]) - (linha ? 10 : 5)).toFixed(1)}" text-anchor="middle">${nf(vs[i])}</text>`;
  const rotulos = (vs[ult] ? rot(ult) : '') + (topo !== ult && Math.abs(x(topo) - x(ult)) > 44 ? rot(topo) : '');
  const linhaMeta = meta ? `<line class="g-meta" x1="${E}" x2="${W}" y1="${y(meta).toFixed(1)}" y2="${y(meta).toFixed(1)}"/>` : '';
  const dados = pontos.map((p, i) => [Math.round(x(i) * 10) / 10, Math.round(y(p.v) * 10) / 10, p.r, nf(p.v) + ' ' + unidade]);
  return `<figure class="graf ${cor}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${nome}: ${nf(vs[0])} em ${pontos[0].r}, ${nf(vs[ult])} em ${pontos[ult].r}, maior valor ${nf(vs[topo])} ${unidade}`)}" data-graf="${esc(JSON.stringify(dados))}">${grade}${linha ? linhaMeta + corpo : corpo + linhaMeta}${rotulos}
    <line class="g-mira" y1="${T}" y2="${T + alt}" hidden/><text x="${E}" y="${H - 4}">${esc(pontos[0].r)}</text>${n > 1 ? `<text x="${W}" y="${H - 4}" text-anchor="end">${esc(pontos[ult].r)}</text>` : ''}</svg><div class="dica" hidden></div>
    <details class="tabela"><summary>Ver em tabela</summary><table><thead><tr><th>Quando</th><th>${esc(unidade)}</th></tr></thead><tbody>${pontos.map(p => `<tr><td>${esc(p.r)}</td><td>${nf(p.v)}</td></tr>`).join('')}${meta ? `<tr><td>Meta</td><td>${nf(meta)}</td></tr>` : ''}</tbody></table></details></figure>`;
}
function mira(e) {
  const g = e.target.closest && e.target.closest('[data-graf]');
  document.querySelectorAll('.graf .dica:not([hidden])').forEach(d => { if (!g || d.previousElementSibling !== g) { d.hidden = true; $('.g-mira', d.previousElementSibling).setAttribute('hidden', ''); } });
  if (!g) return;
  const r = g.getBoundingClientRect(), esc_ = r.width / 340, px = (e.clientX - r.left) / esc_;
  const p = JSON.parse(g.dataset.graf).reduce((a, b) => Math.abs(b[0] - px) < Math.abs(a[0] - px) ? b : a);
  const m = $('.g-mira', g), d = g.nextElementSibling;
  m.setAttribute('x1', p[0]); m.setAttribute('x2', p[0]); m.removeAttribute('hidden');
  const b = document.createElement('b'); b.textContent = p[3];
  d.replaceChildren(b, ' ' + p[2]); d.hidden = false;
  d.style.left = Math.min(Math.max(p[0] * esc_, 62), r.width - 62) + 'px';
}
document.addEventListener('pointermove', mira);
document.addEventListener('pointerdown', mira);
