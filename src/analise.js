// Cálculos puros sobre o histórico do aparelho, cobertos por tests/analise.test.mjs
import { num, fmt, chaveDia, dia, somaDias, diaSemana, analisarForca } from './dominio.js';

const media = v => v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN;
const dias = (a, b) => Math.round((dia(b) - dia(a)) / 864e5);
export const segunda = k => chaveDia(somaDias(dia(k), -diaSemana(dia(k))));
export const entre = (l, de, ate) => l.filter(x => x.data >= de && x.data <= ate);
export const normalAgenda = v => { v = String(v || '').trim(); return !v || v === '-' || /^descanso$/i.test(v) ? '' : v; };

// ===== corpo =====
export const serieMedida = (meds, k) => meds.filter(m => m[k] > 0).map(m => ({ data: m.data, v: m[k] }));
export function corpo(meds, hoje) {
  const p = serieMedida(meds, 'peso'), g = serieMedida(meds, 'gordura'), c = serieMedida(meds, 'cintura');
  const ult = l => l.length ? l[l.length - 1].v : NaN;
  const med7 = ref => media(entre(p, chaveDia(somaDias(dia(ref), -6)), ref).map(x => x.v));
  const agora = p.length ? med7(p[p.length - 1].data) : NaN;
  const antes = p.filter(x => x.data <= chaveDia(somaDias(dia(hoje), -25))).pop();
  // massa magra só com peso e gordura medidos no mesmo dia
  const magra = meds.filter(m => m.peso > 0 && m.gordura > 0).map(m => ({ data: m.data, v: m.peso * (1 - m.gordura / 100) }));
  return { peso: ult(p), media7: agora, varMes: antes ? agora - med7(antes.data) : NaN, gordura: ult(g), cintura: ult(c), magra };
}
const tendencia = l => l.length >= 2 && dias(l[0].data, l[l.length - 1].data) >= 14 ? l[l.length - 1].v - l[0].v : NaN;
export function recomposicao(meds, hist, aderenciaPct, hoje) {
  const m = entre(meds, chaveDia(somaDias(dia(hoje), -90)), hoje), f = Object.values(hist || {}).map(analisarForca).filter(Boolean).map(a => a.pct);
  const r = { peso: tendencia(serieMedida(m, 'peso')), cintura: tendencia(serieMedida(m, 'cintura')), magra: tendencia(corpo(m, hoje).magra), forca: media(f), aderencia: aderenciaPct };
  r.leitura = isNaN(r.cintura) || isNaN(r.forca) ? 'Faltam medidas: registre cintura e peso com pelo menos 14 dias de intervalo.'
    : r.cintura < 0 && r.forca > 0 ? 'Cintura caindo e força subindo: sinais compatíveis com recomposição.'
      : r.cintura > 0 && r.forca <= 0 ? 'Cintura subindo sem ganho de força: vale rever alimentação e recuperação.'
        : 'Sinais mistos: acompanhe por mais algumas semanas.';
  return r;
}

// ===== cardio =====
export const ritmo = (min, km) => { if (!(min > 0 && km > 0)) return ''; const s = Math.round(min * 60 / km); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' /km'; };
export const zonaFc = (fc, max) => { if (!(fc > 0 && max > 0)) return 0; const p = fc / max; return p < .5 ? 0 : Math.min(5, Math.floor((p - .4) * 10 + 1e-9)); };
const MET = { 'Bicicleta ergométrica': 6, Esteira: 6, 'Caminhada ao ar livre': 3.8, 'Corrida ao ar livre': 9, 'Elíptico': 5, Remo: 7, 'Pular corda': 10 };
export const calorias = (equip, min, peso) => min > 0 && peso > 0 ? Math.round((MET[equip] || 5) * peso * min / 60) : 0;
export const ehCorrida = c => /corrida/i.test(c.equip || '') || (c.equip === 'Esteira' && c.continua > 0);
export function corrida(cardio, meta) {
  const c = cardio.filter(x => ehCorrida(x) && x.distancia > 0), cont = c.filter(x => x.continua > 0), maior = Math.max(0, ...cont.map(x => x.continua));
  // passo de no máximo 10% (mínimo 200 m) sobre a maior distância contínua
  const proxima = Math.min(meta, Math.round((maior ? Math.max(maior * 1.1, maior + .2) : 1) * 10) / 10);
  const melhor = km => { const t = c.filter(x => x.distancia >= km).map(x => x.duracao / x.distancia * km); return t.length ? Math.min(...t) : NaN; };
  return { lista: c, cont, maior, proxima, m5: melhor(5), m10: melhor(10) };
}
export function treinoGuiado(tipo, o) {
  const f = [{ nome: 'Aquecimento', seg: 300 }], fim = { nome: 'Desaquecimento', seg: 180 };
  const alterna = (n, a, b, na, nb) => { for (let i = 1; i <= n; i++) { f.push({ nome: `${na} ${i}/${n}`, seg: a, forte: true }); if (i < n) f.push({ nome: `${nb} ${i}/${n}`, seg: b }); } };
  if (tipo === 'HIIT') alterna(o.rounds, o.trab, o.desc, 'Trabalho', 'Descanso');
  else if (tipo === 'Intervalado') alterna(6, 120, 120, 'Ritmo forte', 'Ritmo leve');
  else if (tipo === 'Caminhada e corrida') alterna(8, 60, 90, 'Correr', 'Caminhar');
  else if (tipo === 'Progressivo') ['leve', 'moderado', 'firme'].forEach((x, i) => f.push({ nome: 'Ritmo ' + x, seg: o.min * 20, forte: i === 2 }));
  else f.push({ nome: tipo === 'Zona 2' ? 'Zona 2: ritmo de conversa' : 'Corrida contínua', seg: o.min * 60, forte: true });
  return [...f, fim];
}

// ===== treino =====
export function volumeSemanal(sessoes, hoje, n) {
  if (!sessoes.length) return [];
  const pri = segunda(sessoes[0].data), r = [];
  for (let i = n - 1; i >= 0; i--) { const s = segunda(chaveDia(somaDias(dia(hoje), -7 * i))); if (s >= pri) r.push({ ini: s, vol: entre(sessoes, s, chaveDia(somaDias(dia(s), 6))).reduce((a, x) => a + (x.vol || 0), 0) }); }
  return r;
}
export function seriesPorGrupo(sessoes, grupoDe) {
  const r = {};
  sessoes.forEach(s => (s.sets || []).forEach(x => { const g = grupoDe(x) || 'Outros'; r[g] = (r[g] || 0) + 1; }));
  return Object.entries(r).sort((a, b) => b[1] - a[1]);
}
export function recordes(hist, nomes) {
  const r = [];
  Object.entries(hist || {}).forEach(([id, h]) => { let m = -1; h.forEach(([q, v], i) => { v = Number(v); if (i && v > m) r.push({ nome: nomes[id] || id, q, i, v, de: m }); m = Math.max(m, v); }); });
  return r.sort((a, b) => String(b.q).localeCompare(String(a.q)));
}
// Planejado x realizado, por semana: treino feito em outro dia da mesma semana conta. Descanso e afastamento não pesam.
// agendaDe(k) devolve o plano daquela data, já com as mudanças do usuário.
export function aderencia(cal, agendaDe, hoje, n) {
  const ks = Object.keys(cal || {}).filter(k => cal[k]).sort(), sem = {}; let plan = 0, feito = 0;
  for (let i = 1; ks.length && i <= n; i++) {
    const k = chaveDia(somaDias(dia(hoje), -i)); if (k < ks[0]) break;
    const a = agendaDe(k), s = sem[segunda(k)] ||= [0, 0, 0, 0], f = cal[k] || 0;
    if (normalAgenda(a.musculacao)) s[0]++; if (f & 2) s[1]++; if (normalAgenda(a.cardio)) s[2]++; if (f & 1) s[3]++;
  }
  Object.values(sem).forEach(([a, b, c, d]) => { plan += a + c; feito += Math.min(a, b) + Math.min(c, d); });
  return { plan, feito, pct: plan ? feito * 100 / plan : NaN };
}
export function resumoPeriodo(d, cal, de, ate) {
  let forca = 0; for (let x = dia(de); chaveDia(x) <= ate; x = somaDias(x, 1)) if ((cal[chaveDia(x)] || 0) & 2) forca++;
  const s = entre(d.sessoes, de, ate), c = entre(d.cardio, de, ate), tempos = s.map(x => x.min).filter(x => x > 0 && x < 240);
  return { forca, vol: s.reduce((a, x) => a + (x.vol || 0), 0), min: tempos.length ? Math.round(media(tempos)) : NaN, cardio: c.reduce((a, x) => a + (x.duracao || 0), 0), km: c.reduce((a, x) => a + (x.distancia || 0), 0) };
}
export function insightsExtra({ hist, nomes, sessoes, cal, hoje }) {
  const r = [];
  Object.entries(hist || {}).forEach(([id, h]) => { const v = h.slice(-4).map(x => Number(x[1])); if (nomes[id] && v.length === 4 && v[0] > v[1] && v[1] > v[2] && v[2] > v[3]) r.push({ tom: 'atencao', txt: `${nomes[id]}: queda nas últimas três sessões seguidas.` }); });
  const w = volumeSemanal(sessoes, hoje, 3).slice(0, -1); // só semanas completas
  if (w.length === 2 && w[0].vol > 0) { const p = Math.round((w[1].vol / w[0].vol - 1) * 100); if (Math.abs(p) >= 5) r.push({ tom: p >= 30 ? 'atencao' : 'neutro', txt: `Volume da última semana completa ${p > 0 ? 'subiu' : 'caiu'} ${Math.abs(p)}%${p >= 30 ? '. Aumento brusco: observe a recuperação.' : '.'}` }); }
  const ult = Object.keys(cal || {}).filter(k => cal[k] & 2 && k <= hoje).sort().pop();
  if (ult && dias(ult, hoje) >= 6) r.push({ tom: 'neutro', txt: `Último treino de força há ${dias(ult, hoje)} dias. Volte com cargas um pouco menores.` });
  return r;
}

// ===== recuperação =====
// Média de respostas subjetivas (1 a 5) e horas de sono: estimativa, não diagnóstico.
export function prontidao(c) {
  const v = [c.qualidade, 6 - c.fadiga, 6 - c.dor, c.motivacao, c.percepcao].filter(x => x >= 1 && x <= 5).map(x => (x - 1) / 4);
  if (c.horas > 0) v.push(Math.min(1, Math.max(0, (c.horas - 4) / 4)));
  if (v.length < 3) return null;
  const n = Math.round(media(v) * 100);
  return { n, txt: n >= 70 ? 'Bom dia para seguir o plano.' : n >= 45 ? 'Siga o plano, mas pare longe da falha.' : 'Considere reduzir carga ou volume hoje.' };
}

// ===== missões e desafios =====
export function missoes({ p, d, hoje, agendaHoje, metaProt }) {
  const f = normalAgenda(agendaHoje && agendaHoje.musculacao), c = normalAgenda(agendaHoje && agendaHoje.cardio);
  const nut = d.nutricao.filter(x => x.data === hoje).reduce((a, x) => a + (x.prot || 0), 0), ini = p.inicioSemana, mes = hoje.slice(0, 7);
  const sem = d.recuperacao.filter(x => x.data >= ini && x.data <= hoje).length, cont = Object.keys(p.calendario || {}).filter(k => k.startsWith(mes) && p.calendario[k] & 2).length;
  const provas = d.nutricao.filter(x => x.data.startsWith(mes)).reduce((a, x) => { a[x.data] = (a[x.data] || 0) + (x.prot || 0); return a; }, {});
  return {
    dia: [
      f || c ? { t: 'Cumprir o plano de hoje', a: (f && p.musculacaoHoje ? 1 : 0) + (c && p.cardioHoje ? 1 : 0), b: (f ? 1 : 0) + (c ? 1 : 0) } : { t: 'Respeitar o descanso planejado', a: 1, b: 1 },
      { t: 'Registrar como está a recuperação', a: d.recuperacao.some(x => x.data === hoje) ? 1 : 0, b: 1 },
      ...(metaProt > 0 ? [{ t: `Chegar a ${metaProt} g de proteína`, a: Math.round(nut), b: metaProt }] : []),
    ],
    semana: [{ t: 'Treinos de força da semana', a: p.sessoesSemana, b: p.metaSessoes }, { t: 'Minutos de cardio da semana', a: p.cardioSemana, b: p.metaCardio }, { t: 'Quatro registros de recuperação', a: sem, b: 4 }],
    mes: [{ t: 'Treinos de força no mês', a: cont, b: (p.metaSessoes || 4) * 4 }, ...(metaProt > 0 ? [{ t: 'Quinze dias com a meta de proteína', a: Object.values(provas).filter(x => x >= metaProt).length, b: 15 }] : [])],
  };
}

// ===== CSV =====
const campoCsv = v => { let s = typeof v === 'number' ? fmt(v) : String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t]/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const csv = (cols, linhas) => '\ufeff' + [cols.map(c => c[0]), ...linhas.map(l => cols.map(c => typeof c[1] === 'function' ? c[1](l) : l[c[1]]))].map(l => l.map(campoCsv).join(';')).join('\r\n');
export function lerCsv(t) {
  t = t.replace(/^\ufeff/, ''); const sep = t.split('\n')[0].includes(';') ? ';' : ',', r = [[]]; let c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (q) { if (x !== '"') c += x; else if (t[i + 1] === '"') { c += '"'; i++; } else q = false; }
    else if (x === '"') q = true;
    else if (x === sep) { r[r.length - 1].push(c); c = ''; }
    else if (x === '\n') { r[r.length - 1].push(c.replace(/\r$/, '')); c = ''; r.push([]); }
    else c += x;
  }
  r[r.length - 1].push(c); return r.filter(l => l.some(v => v !== ''));
}
const dataBr = s => { const m = /^(\d\d)\/(\d\d)\/(\d{4})/.exec(s); return m ? `${m[3]}-${m[2]}-${m[1]}` : /^\d{4}-\d\d-\d\d/.test(s) ? s.slice(0, 10) : ''; };
const n0 = v => num(v) || 0;
// Aba PLANOS: agenda da semana e um bloco por ficha. O título do bloco vem em maiúsculas; vale o nome que está na agenda.
function lerPlanos(ls) {
  const i = ls.findIndex(l => l[0] === 'Dia'), agenda = ls.slice(i + 1, i + 8).map(l => ({ musculacao: l[1].trim() || 'Descanso', cardio: (l[2] || '').trim() || '-', obs: (l[3] || '').trim() })), planos = [];
  if (i < 0 || agenda.length < 7) return {};
  ls.forEach((l, j) => {
    if (l[0] === '#') { const t = ls[j - 1][0].split('·')[0].trim(); planos.push({ nome: (agenda.find(a => a.musculacao.toLowerCase() === t.toLowerCase()) || {}).musculacao || t.toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase()), itens: [] }); }
    else if (planos.length && /^\d+$/.test(l[0]) && (l[1] || '').trim()) { const [series, repsMin, repsMax, rirMin, rirMax, descanso, incr] = l.slice(2).map(n0); planos[planos.length - 1].itens.push({ nome: l[1].trim(), series, repsMin, repsMax, rirMin, rirMax, descanso, incr }); }
  });
  return { planos: planos.filter(p => p.itens.length), agenda };
}
// Ficha de mesmo nome é atualizada e a anterior vira uma versão
export const unirFichas = (atuais, novas) => novas.reduce((r, n) => {
  const a = r.find(x => x.nome.toLowerCase() === n.nome.toLowerCase());
  if (!a) return r.concat({ id: 'ficha:' + n.nome, nome: n.nome, itens: n.itens, inicio: '', semanas: 8, versoes: [] });
  return JSON.stringify(a.itens) === JSON.stringify(n.itens) ? r : r.map(x => x === a ? { ...a, itens: n.itens, versoes: a.versoes.concat({ quando: Date.now(), itens: a.itens }).slice(-20) } : x);
}, atuais);
// Abas DB_* e PLANOS da planilha baixadas em CSV. Devolve { coleção: itens }.
export function daPlanilha(texto) {
  const [cab, ...ls] = lerCsv(texto); if (ls.some(l => l[0] === 'AGENDA SEMANAL')) return lerPlanos(ls);
  const lin = ls.map(l => Object.fromEntries(cab.map((c, i) => [c.trim(), l[i] ?? '']))).filter(l => !/^false|falso$/i.test(l.vigente || ''));
  if (cab.includes('set_id')) {
    const s = {};
    lin.sort((a, b) => n0(a.ordem) - n0(b.ordem) || n0(a.serie_n) - n0(b.serie_n)).forEach(l => { const data = dataBr(l.data); if (!data) return; const x = s[l.session_id] ||= { id: l.session_id, data, plano: l.plano, series: 0, vol: 0, sets: [] }; x.series++; x.vol += n0(l.kg) * n0(l.reps); x.sets.push({ exId: l.exercise_id, nome: l.exercicio, n: n0(l.serie_n), kg: n0(l.kg), reps: n0(l.reps), rir: n0(l.rir), ...(l.pr ? { pr: /^(true|verdadeiro)$/i.test(l.pr) } : {}), ...(l.execucao && l.execucao !== 'Boa' ? { exec: l.execucao } : {}) }); });
    return { sessoes: Object.values(s) };
  }
  if (cab.includes('cardio_id')) return { cardio: lin.map(l => ({ id: l.cardio_id, data: dataBr(l.data), tipo: l.tipo, equip: l.equipamento, duracao: n0(l.duracao_min), distancia: n0(l.distancia_km), fcMedia: n0(l.fc_media), fcMax: n0(l.fc_max), rpe: n0(l.rpe), kcal: n0(l.calorias), obs: l.observacao })).filter(x => x.data) };
  if (cab.includes('medida_id')) return { medidas: lin.map(l => ({ id: dataBr(l.data), data: dataBr(l.data), peso: n0(l.peso_kg), gordura: n0(l.gordura_pct), peito: n0(l.peito_cm), cintura: n0(l.cintura_cm), quadril: n0(l.quadril_cm), bracoD: n0(l.braco_d_cm), bracoE: n0(l.braco_e_cm), coxaD: n0(l.coxa_d_cm), coxaE: n0(l.coxa_e_cm), panturrilha: n0(l.panturrilha_cm), fcRepouso: n0(l.fc_repouso), obs: l.observacao })).filter(x => x.data) };
  if (cab.includes('session_id')) return { sessoes: lin.map(l => ({ id: l.session_id, data: dataBr(l.data), plano: l.plano, series: n0(l.series_concluidas), vol: n0(l.volume_kg), min: n0(l.duracao_min), obs: l.observacao })).filter(x => x.data) };
  return {};
}
const vazio = v => !v || (Array.isArray(v) && !v.length);
// Séries da mesma sessão vindas dos dois lados: completa as iguais e mantém as que só existem em um
function unirSets(a, b) {
  const igual = (x, y) => x.exId === y.exId && x.n === y.n, sets = b.map(y => ({ ...a.find(x => igual(x, y)), ...y })).concat(a.filter(x => !b.some(y => igual(x, y))));
  return { sets, series: sets.length, vol: sets.reduce((t, x) => t + x.kg * x.reps, 0) };
}
// Une sem duplicar: mesmo id, ou mesmo cardio (data, tipo e duração). Cada registro atual casa com um novo só.
export function unir(col, atuais, novos) {
  const r = atuais.map(x => ({ ...x })), casados = new Set();
  novos.forEach(n => {
    let i = r.findIndex(x => x.id === n.id);
    if (i < 0 && col === 'cardio') i = r.findIndex((x, j) => j < atuais.length && !casados.has(j) && !novos.some(y => y.id === x.id) && x.data === n.data && x.tipo === n.tipo && x.duracao === n.duracao);
    casados.add(i);
    if (i >= 0 && col === 'sessoes' && (n.sets || []).length && (r[i].sets || []).length) Object.assign(r[i], unirSets(r[i].sets, n.sets));
    if (i < 0) r.push(n); else if (col !== 'ajustes') Object.entries(n).forEach(([k, v]) => { if (!vazio(v) && vazio(r[i][k])) r[i][k] = v; });
  });
  return r.sort((a, b) => String(a.data || '').localeCompare(String(b.data || '')));
}
// Linhas prontas para colar no bloco do plano em PLANOS
export const planoTsv = pl => pl.itens.map((x, i) => [i + 1, x.nome, x.series, x.repsMin, x.repsMax, x.rirMin, x.rirMax, x.descanso, x.incr].map(v => typeof v === 'number' ? fmt(v) : v).join('\t')).join('\n');
