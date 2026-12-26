// Semana flexível. A agenda da planilha é a base; `ajustes` guarda mudanças por data ({ id: 'AAAA-MM-DD', musculacao, cardio, motivo })
// e treinos dispensados ({ id: 'pular:<segunda>', planos }).
import { chaveDia, dia, somaDias, diaSemana } from './dominio.js';
import { normalAgenda, segunda } from './analise.js';

const mais = (k, n) => chaveDia(somaDias(dia(k), n));
export function agendaDe(agenda, ajustes, k) {
  const a = ajustes.find(x => x.id === k), b = (agenda || [])[diaSemana(dia(k))] || {};
  return { musculacao: normalAgenda(a ? a.musculacao : b.musculacao), cardio: normalAgenda(a ? a.cardio : b.cardio), motivo: a ? a.motivo || '' : '', mudou: !!a };
}

// Retrato da semana: dias, o que ficou em aberto e o que já tem dia marcado
export function lerSemana({ agenda, ajustes, cal, sessoes, hoje }) {
  const seg = segunda(hoje), dias = Array.from({ length: 7 }, (_, i) => {
    const k = mais(seg, i), f = (cal || {})[k] || 0, a = agendaDe(agenda, ajustes, k), base = (agenda || [])[i] || {}, s = sessoes.filter(x => x.data === k).pop();
    return { k, ...a, base: { musculacao: normalAgenda(base.musculacao), cardio: normalAgenda(base.cardio) }, forca: !!(f & 2), fezCardio: !!(f & 1), feito: f & 2 ? (s && s.plano) || '' : '' };
  });
  const tirar = (l, x) => { const i = l.indexOf(x); if (i >= 0) l.splice(i, 1); return i >= 0; };
  const pend = dias.map(d => d.base.musculacao).filter(Boolean), cPend = dias.map(d => d.base.cardio).filter(Boolean);
  // sessão sem nome conhecido (feita antes desta versão): vale o plano do dia ou, se não havia, o mais antigo em aberto
  dias.filter(d => d.forca && d.feito).forEach(d => tirar(pend, d.feito));
  dias.filter(d => d.forca && !d.feito).forEach(d => { d.feito = d.musculacao && pend.includes(d.musculacao) ? d.musculacao : pend[0] || ''; tirar(pend, d.feito); });
  dias.filter(d => d.fezCardio).forEach(d => { if (!tirar(cPend, d.cardio)) cPend.shift(); });
  ((ajustes.find(x => x.id === 'pular:' + seg) || {}).planos || []).forEach(p => tirar(pend, p) || tirar(cPend, p));
  const futuros = dias.filter(d => d.k >= hoje), aberto = pend.slice(), cAberto = cPend.slice();
  futuros.forEach(d => { if (!d.forca) tirar(aberto, d.musculacao); if (!d.fezCardio) tirar(cAberto, d.cardio); });
  return { seg, dias, pend, cPend, aberto, cAberto };
}

// Duas fichas brigam se repetem pelo menos dois grupos musculares; sem a ficha, compara o nome (Upper A, Upper B)
export function conflito(a, b, gruposDe) {
  if (!a || !b) return false; if (a === b) return true;
  const x = gruposDe(a), y = gruposDe(b);
  if (x.length && y.length) return x.filter(g => y.includes(g)).length >= 2;
  return a.split(' ')[0].toLowerCase() === b.split(' ')[0].toLowerCase();
}

// Encaixa os treinos em aberto nos dias livres: menos sobra, menos grupo repetido em dias seguidos, menos mudança.
export function encaixar(sem, { hoje, livres, gruposDe }) {
  const pode = sem.dias.filter(d => d.k >= hoje && !d.forca && livres.includes(d.k)), orig = {};
  sem.dias.forEach((d, i) => { if (d.base.musculacao) orig[d.base.musculacao] = i; });
  const fixo = sem.dias.map(d => d.forca ? d.feito || '?' : ''); let melhor = null;
  const custo = (pl, sobra) => {
    let c = sobra.length * 100, corrida = 0, ult = -1;
    pl.forEach((p, i) => {
      corrida = p ? corrida + 1 : 0; if (corrida > 3) c += 6;
      if (i && conflito(pl[i - 1], p, gruposDe)) c += 12;
      if (p && !fixo[i]) { const o = orig[p] ?? i; c += Math.abs(i - o); if (o < ult) c += 2; ult = o; }
    });
    return c;
  };
  (function tentar(j, pl, resta) {
    if (j === pode.length) { const c = custo(pl, resta); if (!melhor || c < melhor.c) melhor = { c, pl, sobra: resta }; return; }
    const i = sem.dias.indexOf(pode[j]);
    [...new Set(resta)].forEach(p => { const n = pl.slice(); n[i] = p; const r = resta.slice(); r.splice(r.indexOf(p), 1); tentar(j + 1, n, r); });
    tentar(j + 1, pl, resta);
  })(0, fixo, sem.pend);
  // cardio: mantém o dia quando dá; o que perdeu o dia vai para um livre, com HIIT longe de treino de perna
  const c = {}, resta = sem.cPend.slice(), dc = sem.dias.filter(d => d.k >= hoje && !d.fezCardio && livres.includes(d.k)), perna = p => gruposDe(p).includes('Quadríceps') || /lower|inferior|perna/i.test(p || '');
  dc.forEach(d => { const i = resta.indexOf(d.cardio || d.base.cardio); if (i >= 0) c[d.k] = resta.splice(i, 1)[0]; });
  const sobraCardio = resta.filter(x => {
    const l = dc.filter(d => !c[d.k]).map(d => { const i = sem.dias.indexOf(d); return { k: d.k, c: (/hiit/i.test(x) && (perna(melhor.pl[i]) || perna(melhor.pl[i + 1])) ? 5 : 0) + (melhor.pl[i] ? 1 : 0) }; }).sort((a, b) => a.c - b.c)[0];
    if (!l) return true; c[l.k] = x; return false;
  });
  return { mudancas: sem.dias.filter(d => d.k >= hoje).map(d => ({ id: d.k, musculacao: d.forca ? d.musculacao : melhor.pl[sem.dias.indexOf(d)], cardio: d.fezCardio ? d.cardio : c[d.k] || '' })), sobra: melhor.sobra, sobraCardio };
}

// Mantém os dias de treino da agenda e empurra a fila de fichas até o fim da semana que vem.
export function seguirSequencia(sem, { agenda, hoje, fora = [] }) {
  const base = (agenda || []).map(a => normalAgenda(a.musculacao)), fila = sem.pend.concat(base.filter(Boolean)), r = [], fim = mais(sem.seg, 13);
  for (let k = hoje; k <= fim; k = mais(k, 1)) {
    const d = sem.dias.find(x => x.k === k), i = diaSemana(dia(k)); if ((d && d.forca) || fora.includes(k)) continue;
    r.push({ id: k, musculacao: base[i] ? fila.shift() || '' : '', cardio: d && d.fezCardio ? d.cardio : normalAgenda(((agenda || [])[i] || {}).cardio) });
  }
  return { mudancas: r, sobra: fila };
}
export const afastar = (de, ate, motivo) => { const r = []; for (let k = de; k <= ate && r.length < 90; k = mais(k, 1)) r.push({ id: k, musculacao: '', cardio: '', motivo }); return r; };
export const avisos = (dias, hoje, gruposDe) => dias.flatMap((d, i) => { const a = dias[i - 1], p = x => x.forca ? x.feito : x.musculacao; return d.k >= hoje && !d.forca && a && (a.forca || a.k >= hoje) && conflito(p(a), d.musculacao, gruposDe) ? [`${p(a)} e ${d.musculacao} em dias seguidos repetem grupos musculares.`] : []; });
