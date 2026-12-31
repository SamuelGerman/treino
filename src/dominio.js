// Regras puras (sem DOM nem rede), cobertas por tests/dominio.test.mjs
export const num = v => { const s = String(v ?? '').trim().replace(',', '.'); return s === '' ? NaN : Number(s); };
export const fmt = n => String(Math.round(n * 100) / 100).replace('.', ',');
// Sons do timer, em segundos a partir de agora: contagem 3-2-1 e, no fim, um toque de duas notas.
// Na última fase o toque repete a cada 5 s, mais forte, até alguém tocar na tela.
export function sonsDoFim(resta, ultima) {
  const r = [3, 2, 1].map(s => ({ t: resta - s, f: 1050, dur: .12, vol: .35 }));
  for (let k = 0; k < (ultima ? 6 : 1); k++) for (let i = 0; i < (ultima ? 8 : 4); i++) r.push({ t: resta + k * 5 + i * .16 + (i > 3 ? .25 : 0), f: i % 2 ? 2093 : 1568, dur: .15, vol: Math.min(.8, .45 + k * .15) });
  return r.filter(x => x.t >= 0);
}
export const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
export const chaveDia = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const dia = k => new Date(k + 'T12:00:00');
export const somaDias = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
export const diaSemana = d => (d.getDay() + 6) % 7; // 0 = segunda

export const feitas = ex => ex.sets.filter(s => s.ok && !s.extra).length;
export const completo = ex => feitas(ex) >= ex.series;
export function totais(exs) {
  let series = 0, vol = 0;
  exs.forEach(e => e.sets.forEach(s => { if (s.ok) { series++; vol += (num(s.kg) || 0) * (num(s.reps) || 0); } }));
  return { series, vol };
}

export function validarSerie(s) {
  const kg = num(s.kg), reps = num(s.reps), rir = num(s.rir);
  if (!(kg >= 0)) return { erro: 'Informe a carga (0 para peso corporal).' };
  if (!(reps >= 1) || !Number.isInteger(reps)) return { erro: 'Informe as repetições.' };
  if (!(rir >= 0 && rir <= 10)) return { erro: 'Informe o RIR (0 a 10).' };
  return { kg, reps, rir };
}

// Junta o estado do servidor com o que só existe no aparelho: rascunhos, correções em aberto e itens na fila.
export function mesclarEstado(local, novo, fila) {
  if (!local || !novo || !local.sessaoId || novo.sessaoId !== local.sessaoId) return novo;
  const naFila = (tipo, ordem, n) => fila.some(i => i.tipo === tipo && i.body.sid === novo.sessaoId && i.body.ordem === ordem && (n === undefined || i.body.n === n));
  (novo.exercicios || []).forEach(ex => {
    const a = (local.exercicios || []).find(x => x.ordem === ex.ordem && x.exId === ex.exId);
    if (!a) return;
    if (naFila('exec', ex.ordem)) ex.exec = a.exec;
    ex.sets.forEach(s => {
      const o = a.sets.find(x => x.n === s.n);
      if (!o) return;
      if (o.editando || naFila('serie', ex.ordem, s.n)) { Object.assign(s, o); return; }
      if (o.sync === 'erro' && !o.ok) { // recusada: mantém o que foi digitado; "antes" é o valor que a planilha tem
        const antes = s.ok && { kg: s.kg, reps: s.reps, rir: s.rir, sync: '' };
        Object.assign(s, o); if (antes) { s.editando = true; s.antes = antes; }
        return;
      }
      if (s.ok) return;
      s.tocado = o.tocado;
      ['kg', 'reps', 'rir'].forEach(c => { if (String(o[c] ?? '') !== '') s[c] = o[c]; });
    });
  });
  return novo;
}

// Sessão iniciada sem internet: troca o id provisório pelo da planilha nos itens da fila.
// Devolve os itens cujo exercício não está mais na ficha.
export function religar(local, novo, fila, prov) {
  const orfaos = [];
  const resto = fila.filter(i => {
    if (i.body.sid !== prov) return true;
    i.body.sid = novo.sessaoId;
    if (i.body.ordem === undefined) return true;
    const a = local.exercicios.find(x => x.ordem === i.body.ordem), b = a && novo.exercicios.find(x => x.exId === a.exId);
    if (!b) { orfaos.push(i); return false; }
    i.body.ordem = b.ordem; return true;
  });
  if (local.sessaoId === prov) {
    local.sessaoId = novo.sessaoId;
    local.exercicios.forEach(a => { const b = novo.exercicios.find(x => x.exId === a.exId); if (b) a.ordem = b.ordem; });
  }
  return { fila: resto, orfaos };
}

// hist: [[quando, 1RM estimado], ...] do mais antigo ao mais novo
export function analisarForca(hist) {
  if (!hist || hist.length < 2) return null;
  const v = hist.map(x => Number(x[1])), melhor = Math.max(...v), semMelhora = v.length - 1 - v.indexOf(melhor);
  return { de: v[0], para: v[v.length - 1], melhor, semMelhora, pct: v[0] ? (v[v.length - 1] / v[0] - 1) * 100 : 0, estagnado: v.length >= 4 && semMelhora >= 3 };
}

// calendario: { 'AAAA-MM-DD': 1 cardio | 2 força | 3 os dois }
export function porSemana(cal, inicioSemana, n) {
  const chaves = Object.keys(cal).filter(k => cal[k]).sort(), r = [];
  for (let i = n - 1; i >= 0; i--) {
    const ini = somaDias(dia(inicioSemana), -7 * i);
    if (!chaves.length || chaveDia(somaDias(ini, 6)) < chaves[0]) continue; // antes do primeiro registro
    let forca = 0;
    for (let d = 0; d < 7; d++) if ((cal[chaveDia(somaDias(ini, d))] || 0) & 2) forca++;
    r.push({ ini: chaveDia(ini), forca });
  }
  return r;
}

export function insights(p, hist, nomes, sessoes) {
  const r = [];
  Object.entries(hist || {}).forEach(([id, h]) => {
    const a = analisarForca(h), nome = nomes[id];
    if (!a || !nome) return;
    if (a.estagnado) r.push({ tom: 'atencao', txt: `${nome}: ${a.semMelhora} sessões sem superar o melhor 1RM estimado (${fmt(a.melhor)} kg).` });
    else if (h.length >= 4 && a.semMelhora === 0 && a.pct > 0) r.push({ tom: 'bom', txt: `${nome}: melhor marca na última sessão, ${fmt(Math.round(a.pct * 10) / 10)}% acima do início do histórico.` });
  });
  const ult = sessoes[sessoes.length - 1], ant = ult && sessoes.slice(0, -1).reverse().find(s => s.plano === ult.plano);
  if (ant && ant.vol > 0) {
    const d = (ult.vol / ant.vol - 1) * 100;
    if (Math.abs(d) >= 5) r.push({ tom: d >= 30 ? 'atencao' : 'neutro', txt: `Volume de ${ult.plano} ${d > 0 ? 'subiu' : 'caiu'} ${fmt(Math.abs(Math.round(d)))}% em relação à sessão anterior${d >= 30 ? '. Aumento brusco: observe a recuperação.' : '.'}` });
  }
  if (p.metaCardio && p.cardioSemana >= p.metaCardio) r.push({ tom: 'bom', txt: 'Meta de cardio da semana cumprida.' });
  return r.sort((a, b) => (b.tom === 'atencao') - (a.tom === 'atencao')).slice(0, 5);
}

// Os nomes são a chave gravada em localStorage.badges: não renomear.
const streak = p => Math.max(p.sequencia, p.recorde);
export const CONQUISTAS = [
  ['🥇', 'Primeiro treino', p => p.sessoesTotal >= 1],
  ['🔟', '10 sessões', p => p.sessoesTotal >= 10],
  ['💪', '50 sessões', p => p.sessoesTotal >= 50],
  ['💯', '100 séries', p => p.seriesTotal >= 100],
  ['🏋️', '1 tonelada', p => p.volumeTotal >= 1000],
  ['🐘', '10 toneladas', p => p.volumeTotal >= 10000],
  ['🏆', 'Primeiro PR', p => p.prsTotal >= 1],
  ['👑', '5 PRs', p => p.prsTotal >= 5],
  ['🔥', 'Streak 3 dias', p => streak(p) >= 3],
  ['⚡', 'Streak 7 dias', p => streak(p) >= 7],
  ['🌋', 'Streak 30 dias', p => streak(p) >= 30],
  ['🎯', 'Semana perfeita', p => p.semanasMeta >= 1],
  ['📆', '4 semanas com meta', p => p.semanasMeta >= 4],
  ['🏃', 'Cardio 150 min', p => p.cardioMin >= 150],
  ['🚴', 'Cardio 600 min', p => p.cardioMin >= 600],
  ['⭐', 'Nível 5', p => p.nivel >= 5],
];

// Cinco opções em volta do valor provável. Só mudam de lugar quando a escolha chega à borda, para o dedo não errar.
export function janela(centro, sel, min, max = 999) {
  const c = Math.abs(sel - centro) >= 2 ? sel : centro, ini = Math.max(min, Math.min(Math.round(c) - 2, max - 4));
  return [0, 1, 2, 3, 4].map(i => ini + i).map(v => v === Math.round(sel) ? sel : v);
}
// Série de hoje contra a mesma série da última vez: a carga decide; com carga igual, as reps
export function compararSerie(hoje, antes) {
  if (!hoje || !antes) return null;
  const kg = Math.round((num(hoje.kg) - num(antes.kg)) * 100) / 100;
  return kg ? { kg } : { reps: num(hoje.reps) - num(antes.reps) };
}

// "Estou mais forte?" nas últimas semanas. Compara os melhores do começo e do fim do período, para um dia ruim não mudar a resposta.
// hist: [[data ou rótulo, 1RM estimado]]
export function evolucaoForca(hist, hoje, semanas = 8) {
  const l = (hist || []).map(([q, v]) => ({ k: /^\d{4}-\d\d-\d\d/.test(q) ? q.slice(0, 10) : '', v: Number(v) })).filter(x => x.v > 0), n = l.length;
  if (n < 3) return { estado: 'poucos', n };
  const datas = l.every(x => x.k), ini = chaveDia(somaDias(dia(hoje), -7 * semanas));
  if (datas && l[n - 1].k < ini) return { estado: 'antigo', n };
  const j = datas ? l.slice(Math.max(0, l.filter(x => x.k <= ini).length - 1)) : l, k = j.length >= 6 ? 3 : j.length >= 4 ? 2 : 1, melhor = x => Math.max(...x.map(y => y.v));
  const de = melhor(j.slice(0, k)), para = melhor(j.slice(-k)), a = analisarForca(hist);
  return { estado: a.estagnado ? 'parou' : para > de ? 'subiu' : para < de ? 'caiu' : 'igual', n, de, para, dif: para - de, pct: (para / de - 1) * 100, sem: a.semMelhora, semanas: datas ? Math.max(1, Math.round((dia(j[j.length - 1].k) - dia(j[0].k)) / 6048e5)) : 0 };
}
const ORDEM = ['subiu', 'parou', 'caiu', 'igual', 'poucos', 'antigo'];
export const respostaForca = (hist, hoje) => Object.entries(hist || {}).map(([id, h]) => ({ id, ...evolucaoForca(h, hoje) })).sort((a, b) => ORDEM.indexOf(a.estado) - ORDEM.indexOf(b.estado) || (b.pct || 0) - (a.pct || 0));

// Valores redondos para o eixo de um gráfico
export function marcas(mn, mx, n = 3) {
  const b = (mx - mn || 1) / n, p = 10 ** Math.floor(Math.log10(b)), passo = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= b * .999), r = [];
  for (let i = Math.ceil(mn / passo - 1e-9); i * passo <= mx + passo * 1e-6; i++) r.push(Math.round(i * passo * 1e6) / 1e6 || 0);
  return r;
}

// Sessão de hoje contra a última vez de cada exercício: maior carga e, com ela igual, o total de reps nessa carga
export function compararSessao(sets, anteriores) {
  const topo = l => { const kg = Math.max(...l.map(s => num(s.kg))); return { kg, reps: l.filter(s => num(s.kg) === kg).reduce((a, s) => a + num(s.reps), 0) }; };
  return [...new Set((sets || []).map(s => s.exId))].map(id => {
    const l = sets.filter(s => s.exId === id), ant = (anteriores || []).filter(s => !s.leve && (s.sets || []).some(x => x.exId === id)).pop(), hoje = topo(l), antes = ant ? topo(ant.sets.filter(x => x.exId === id)) : null, d = compararSerie(hoje, antes);
    return { id, nome: l[0].nome, hoje, antes, dif: d, estado: !d ? 'novo' : (d.kg || d.reps || 0) > 0 ? 'subiu' : (d.kg || d.reps || 0) < 0 ? 'caiu' : 'igual' };
  });
}
