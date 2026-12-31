// Regras de progressão. Tudo determinístico e coberto por tests/coach.test.mjs.
// A regra "dupla" é a mesma que a planilha aplica; as outras são opção do usuário.
import { num, fmt, dia, analisarForca } from './dominio.js';
import { prontidao, normalAgenda } from './analise.js';

export const ESTRATEGIAS = {
  dupla: ['Dupla progressão', 'Suba as repetições até o topo da faixa em todas as séries; só então suba a carga. É a regra que a planilha usava.'],
  rir: ['Autorregulação por RIR', 'A carga acompanha o esforço: sobra de repetições aumenta, esforço acima da meta reduz.'],
  linear: ['Linear', 'Sobe a carga sempre que todas as séries atingem o mínimo da faixa. Rende mais em exercícios novos.'],
  topset: ['Série pesada e redução', 'Uma série no mínimo da faixa e as demais 10% mais leves, no topo da faixa.'],
  ondulatoria: ['Ondulatória', 'Alterna sessão pesada, no mínimo da faixa, e leve, no topo. Útil para sair de estagnação.'],
};

// "3 × 6–10 · RIR 1–2 · Descanso 120 s"
export function lerFaixa(t) {
  const m = /(\d+)\s*[×x]\s*(\d+)(?:\s*(?:–|-|a)\s*(\d+))?/.exec(t || ''), r = /RIR\s*(\d+)(?:\s*(?:–|-|a)\s*(\d+))?/i.exec(t || '');
  if (!m) return null;
  return { series: +m[1], repsMin: +m[2], repsMax: +(m[3] || m[2]), rirMin: r ? +r[1] : 1, rirMax: r ? +(r[2] || r[1]) : 2 };
}
// "Anterior: 20 kg · 10/10/10 · RIR 2/2/2" ou "Anterior: 20x12 · 40x12 · RIR 2/0"
export function lerAnterior(t) {
  t = String(t || ''); const rir = ((/RIR\s*([\d/,.]+)/i.exec(t) || [])[1] || '').split('/').map(num), corpo = t.replace(/RIR.*$/i, '');
  const igual = /([\d.,]+)\s*kg\s*[·×x]\s*([\d/, ]+)/i.exec(corpo);
  const s = igual ? igual[2].split(/[/,]/).map(r => ({ kg: num(igual[1]), reps: num(r) })) : [...corpo.matchAll(/([\d.,]+)\s*[x×]\s*(\d+)/g)].map(m => ({ kg: num(m[1]), reps: num(m[2]) }));
  return s.map((x, i) => ({ ...x, rir: rir[i] ?? NaN })).filter(x => x.kg >= 0 && x.reps > 0);
}

const degraus = (kg, pct, incr) => Math.max(1, Math.round(kg * pct / incr)) * incr;
const baixar = (kg, pct, incr) => Math.max(0, Math.round((kg - degraus(kg, pct, incr)) * 100) / 100);
const media = v => v.reduce((a, b) => a + b, 0) / v.length;
const e1rm = s => s.kg * (1 + s.reps / 30); // mesma fórmula da planilha

// ult: séries da última sessão. Devolve { acao, kg, reps, motivo, series? }
export function decidir({ ult, faixa, incr = 2.5, estrategia = 'dupla', hist, parado = 0, pront = null, deload = false }) {
  if (!faixa) return null;
  const s = (ult || []).filter(x => x.kg >= 0 && x.reps > 0), { repsMin: a, repsMax: b, rirMin, rirMax } = faixa;
  if (!s.length) {
    const rm = hist && hist.length ? Number(hist[hist.length - 1][1]) : 0;
    return rm > 0 ? { acao: 'estimar', kg: Math.round(rm / (1 + a / 30) / incr) * incr, reps: a, motivo: 'Estimativa pelo seu 1RM. Ajuste pela primeira série.' } : null;
  }
  const kg = Math.max(...s.map(x => x.kg)), top = s.filter(x => x.kg === kg), rirs = s.map(x => x.rir).filter(x => x >= 0), rir = rirs.length ? media(rirs) : rirMin;
  const menor = Math.min(...top.map(x => x.reps)), rirOk = !rirs.length || Math.min(...rirs) >= rirMin, iguais = top.length === s.length;
  // situações que valem para qualquer estratégia
  if (deload) return { acao: 'deload', kg: baixar(kg, .1, incr), reps: a, metade: true, motivo: 'Carga 10% menor e metade das séries, longe da falha.' };
  if (parado >= 21) return { acao: 'reduzir', kg: baixar(kg, .2, incr), reps: a, motivo: `${parado} dias sem treinar força: recomece cerca de 20% mais leve.` };
  if (parado >= 10) return { acao: 'reduzir', kg: baixar(kg, .1, incr), reps: a, motivo: `${parado} dias sem treinar força: volte cerca de 10% mais leve.` };

  const r = porEstrategia();
  if (pront !== null && pront < 45 && (r.acao === 'subir' || r.kg > kg)) return { acao: 'manter', kg, reps: a, motivo: `Prontidão baixa hoje (${pront}). Guarde o aumento para a próxima sessão.` };
  return r;

  function porEstrategia() {
    if (s.some(x => x.exec && x.exec !== 'Boa')) return { acao: 'manter', kg, reps: a, motivo: 'Execução marcada como inadequada. Corrija a técnica antes de progredir.' };
    if (estrategia === 'ondulatoria') {
      const rm = Math.max(...s.map(e1rm)), pesada = media(s.map(x => x.reps)) > (a + b) / 2, reps = pesada ? a : b;
      return { acao: pesada ? 'pesada' : 'leve', kg: Math.round(rm / (1 + reps / 30) / incr) * incr, reps, motivo: pesada ? 'A última foi leve: hoje é dia pesado.' : 'A última foi pesada: hoje é dia leve, com mais repetições.' };
    }
    if (estrategia === 'rir') {
      if (menor >= a && rir >= rirMax + 1) { const d = degraus(kg, .03 * (rir - rirMax), incr); return { acao: 'subir', kg: kg + d, reps: a, motivo: `RIR médio ${fmt(rir)}, acima da meta: sobrou esforço.` }; }
      if (menor < a || rir < rirMin) return { acao: 'reduzir', kg: baixar(kg, .03, incr), reps: a, motivo: menor < a ? `Fez ${menor} reps, abaixo do mínimo de ${a}.` : `RIR médio ${fmt(rir)}, abaixo da meta de ${rirMin}.` };
      return menor >= b ? { acao: 'subir', kg: kg + incr, reps: a, motivo: 'Topo da faixa com o esforço na meta.' } : { acao: 'manter', kg, reps: Math.min(b, menor + 1), motivo: 'Esforço dentro da meta. Busque mais uma repetição.' };
    }
    const alvo = estrategia === 'linear' ? a : b;
    if (estrategia === 'topset') {
      const p = s.find(x => x.kg === kg), sobe = p.reps >= a && !(p.rir < rirMin), k = sobe ? kg + incr : kg, leve = baixar(k, .1, incr);
      return { acao: sobe ? 'subir' : 'manter', kg: k, reps: a, series: Array.from({ length: faixa.series }, (_, i) => i ? { kg: leve, reps: b } : { kg: k, reps: a }), motivo: `${sobe ? 'Série pesada cumprida: suba.' : 'Repita a série pesada.'} Depois, ${fmt(leve)} kg por ${b} reps.` };
    }
    if (!iguais) return { acao: 'manter', kg, reps: Math.min(b, menor), motivo: `As séries usaram cargas diferentes. Use ${fmt(kg)} kg em todas para medir a evolução.` };
    if (menor >= alvo && rirOk && s.length < faixa.series / 2) return { acao: 'manter', kg, reps: alvo, motivo: `Só ${s.length} de ${faixa.series} séries na última vez. Repita a carga para confirmar.` };
    if (menor >= alvo && rirOk) return { acao: 'subir', kg: kg + incr, reps: a, motivo: estrategia === 'linear' ? `Todas as séries com ${a} reps ou mais.` : `Todas as séries no topo da faixa (${b} reps) com RIR na meta.` };
    if (menor < a && !rirOk) return { acao: 'reduzir', kg: baixar(kg, .05, incr), reps: a, motivo: `Ficou em ${menor} reps, abaixo da faixa, e perto da falha.` };
    if (!rirOk) return { acao: 'manter', kg, reps: Math.min(b, menor), motivo: 'Esforço acima da meta. Repita a carga com mais reserva.' };
    return { acao: 'manter', kg, reps: Math.min(b, menor + 1), motivo: `Repita a carga e busque ${Math.min(b, menor + 1)} reps em todas.` };
  }
}

// Ajuste dentro da sessão, a partir da última série feita
export function entreSeries(s, faixa, incr) {
  const kg = num(s.kg), reps = num(s.reps), rir = num(s.rir);
  if (!faixa || !(kg > 0) || !(rir >= 0)) return null;
  if (reps < faixa.repsMin && rir <= faixa.rirMin) return { kg: baixar(kg, .05, incr), motivo: `${reps} reps ficou abaixo da faixa. Reduza a próxima.` };
  if (reps >= faixa.repsMax && rir >= faixa.rirMax + 2) return { kg: kg + incr, motivo: `Sobrou esforço (RIR ${fmt(rir)}). Pode subir a próxima.` };
  if (rir < faixa.rirMin && reps <= faixa.repsMin) return { kg: baixar(kg, .03, incr), motivo: `RIR ${fmt(rir)}, abaixo da meta de ${faixa.rirMin}. Alivie a próxima.` };
  return null;
}

// Só recomenda semana leve com dois sinais diferentes
export function precisaDeload({ hist, recuperacao, semanas, hoje }) {
  const motivos = [], an = Object.values(hist || {}).filter(h => h.length >= 4).map(analisarForca), ruins = an.filter(a => a.estagnado).length;
  if (an.length >= 3 && ruins / an.length >= .4) motivos.push(`${ruins} de ${an.length} exercícios sem evoluir há 3 sessões ou mais`);
  const p = recuperacao.filter(x => (dia(hoje) - dia(x.data)) / 864e5 <= 10).map(prontidao).filter(Boolean).slice(-5).map(x => x.n);
  if (p.length >= 3 && media(p) < 45) motivos.push(`prontidão média de ${Math.round(media(p))} nos últimos registros`);
  let seguidas = 0; for (let i = semanas.length - 2; i >= 0 && semanas[i].forca >= 3; i--) seguidas++;
  if (seguidas >= 7) motivos.push(`${seguidas} semanas seguidas com 3 treinos ou mais`);
  return { indicar: motivos.length >= 2, motivos };
}

// Séries diretas por grupo numa semana da agenda. fichas: { plano: [{ exId, nome, series }] }
export function volumePlanejado(agenda, fichas, grupoDe) {
  const r = {}, faltam = [];
  (agenda || []).forEach(a => {
    const p = normalAgenda(a.musculacao); if (!p) return;
    if (!fichas[p]) { if (!faltam.includes(p)) faltam.push(p); return; }
    fichas[p].forEach(e => { const g = grupoDe(e); if (g) r[g] = (r[g] || 0) + e.series; });
  });
  return { grupos: Object.entries(r).sort((x, y) => y[1] - x[1]).map(([g, n]) => ({ g, n, nota: n < 6 ? 'baixo' : n > 20 ? 'alto' : '' })), faltam };
}

// Quantas séries fazer por exercício em `min` minutos: um exercício por grupo primeiro, depois o resto.
export function versaoCurta(exs, min, grupoDe) {
  const r = {}, vistos = new Set(); let seg = min * 60;
  exs.forEach(e => { r[e.ordem] = e.feitas; if (e.feitas) vistos.add(grupoDe(e)); });
  const por = (e, ate) => { const c = (e.descanso || 90) + 45; while (r[e.ordem] < Math.min(ate, e.series) && seg >= c) { r[e.ordem]++; seg -= c; } };
  exs.filter(e => { const g = grupoDe(e) || e.ordem; return !vistos.has(g) && vistos.add(g); }).forEach(e => por(e, 2));
  exs.filter(e => r[e.ordem]).forEach(e => por(e, e.series));
  exs.forEach(e => por(e, e.series));
  return r;
}

// Reps e RIR que a tela já traz preenchidos: a última série feita hoje; antes dela, o alvo do Coach; sem nada, a faixa da ficha
export function previsto({ alvo, faixa, i = 0, ultima }) {
  const s = alvo && alvo.series && alvo.series[i];
  return { reps: s ? s.reps : ultima ? num(ultima.reps) : alvo ? alvo.reps : faixa ? faixa.repsMin : 8, rir: ultima ? num(ultima.rir) : faixa ? faixa.rirMin : 2 };
}

// Séries leves antes da carga do dia. Só em exercício pesado: poucas reps e descanso longo.
export function aquecimento({ kg, incr, repsMin, descanso, equip }) {
  if (!(kg > 0) || repsMin > 8 || descanso < 120) return [];
  const min = equip === 'Barra' ? 20 : incr, l = [];
  for (const [pct, reps] of [[.5, 8], [.7, 4], [.85, 2]]) {
    const k = Math.max(min, Math.round(kg * pct / incr) * incr);
    if (k < kg && !l.some(x => x.kg >= k)) l.push({ kg: Math.round(k * 100) / 100, reps });
  }
  return l;
}
