// Cálculos que eram da planilha (abas CALC_PAINEL e CONFIG), com as mesmas regras. Cobertos por tests/motor.test.mjs
import { chaveDia, dia, somaDias, diaSemana } from './dominio.js';
import { segunda, normalAgenda } from './analise.js';

const XP = { serie: 10, sessao: 100, cardioMin: 2, recorde: 50, nivel: 400 }, FOLGA = 2; // dias de folga que não quebram a sequência
const TITULOS = ['Iniciante', 'Aprendiz', 'Constante', 'Focado', 'Forte', 'Atleta', 'Veterano', 'Elite', 'Mestre', 'Lenda'];
const e1rm = x => x.kg * (1 + x.reps / 30), soma = (l, f) => l.reduce((a, x) => a + (f(x) || 0), 0);
const dias = (a, b) => Math.round((dia(b) - dia(a)) / 864e5);

// Recorde: 1RM estimado acima de todos os anteriores do exercício; a primeira série só serve de base.
// Séries importadas trazem o próprio "pr", porque a planilha comparava pela hora do registro.
export function forca(sessoes) {
  const max = {}, hist = {}; let prs = 0;
  sessoes.forEach(s => {
    const melhor = {};
    (s.sets || []).forEach(x => {
      const e = e1rm(x), m = max[x.exId];
      if (x.pr ?? (m !== undefined && e > m + 1e-9)) prs++;
      max[x.exId] = Math.max(m ?? 0, e); melhor[x.exId] = Math.max(melhor[x.exId] || 0, e);
    });
    Object.entries(melhor).forEach(([id, v]) => { if (v > 0) (hist[id] ||= []).push([s.data, Math.round(v * 100) / 100]); });
  });
  return { max, hist, prs };
}
// Nomes dos exercícios com recorde na sessão aberta
export function recordesHoje(sets, max) {
  const m = { ...max }, r = new Set();
  sets.forEach(x => { const e = e1rm(x); if (m[x.exId] !== undefined && e > m[x.exId] + 1e-9) r.add(x.nome); m[x.exId] = Math.max(m[x.exId] ?? 0, e); });
  return [...r];
}

export function sequencia(datas, hoje) {
  const d = [...new Set(datas)].sort().reverse(), blocos = [];
  d.forEach((k, i) => { if (i && dias(k, d[i - 1]) <= FOLGA + 1) blocos[blocos.length - 1]++; else blocos.push(1); });
  const viva = d.length > 0 && dias(d[0], hoje) - 1 <= FOLGA;
  return { viva, atual: viva ? blocos[0] : 0, recorde: Math.max(0, ...blocos) };
}

export function painel({ sessoes, cardio, agenda, metaSessoes, metaCardio, prs, hoje }) {
  const seg = segunda(hoje), cal = {}, naSemana = (l, ini) => { const fim = chaveDia(somaDias(dia(ini), 7)); return l.filter(x => x.data >= ini && x.data < fim); };
  sessoes.forEach(s => { cal[s.data] = (cal[s.data] || 0) | 2; }); cardio.forEach(c => { cal[c.data] = (cal[c.data] || 0) | 1; });
  const seriesTotal = soma(sessoes, s => s.series), volumeTotal = soma(sessoes, s => s.vol), cardioMin = soma(cardio, c => c.duracao);
  const xp = Math.round(seriesTotal * XP.serie + sessoes.length * XP.sessao + cardioMin * XP.cardioMin + prs * XP.recorde), nivel = Math.floor(Math.sqrt(xp / XP.nivel)) + 1;
  const seq = sequencia(Object.keys(cal), hoje), a = agenda[diaSemana(dia(hoje))] || {}, sessoesSemana = naSemana(sessoes, seg).length, cumpriu = metaSessoes > 0 && sessoesSemana >= metaSessoes;
  let semanasMeta = cumpriu ? 1 : 0;
  if (metaSessoes > 0) for (let s = somaDias(dia(seg), -7); naSemana(sessoes, chaveDia(s)).length >= metaSessoes; s = somaDias(s, -7)) semanasMeta++;
  const hojeF = cal[hoje] || 0, musc = normalAgenda(a.musculacao), card = normalAgenda(a.cardio), acao = seq.atual ? 'Mantenha a sequência' : 'Recomece sua sequência';
  return {
    hoje, inicioSemana: seg, planoHoje: a.musculacao || '', cardioPlanoHoje: a.cardio || '', musculacaoHoje: !!(hojeF & 2), cardioHoje: !!(hojeF & 1),
    sequencia: seq.atual, sequenciaViva: seq.viva, recorde: seq.recorde, semanasMeta, sessoesSemana, metaSessoes, cardioSemana: soma(naSemana(cardio, seg), c => c.duracao), metaCardio,
    nivel, titulo: TITULOS[Math.min(nivel, 10) - 1], xp, xpInicioNivel: XP.nivel * (nivel - 1) ** 2, xpProximoNivel: XP.nivel * nivel ** 2,
    sessoesTotal: sessoes.length, seriesTotal, volumeTotal, prsTotal: prs, cardioMin, calendario: cal,
    mensagem: (!sessoes.length && !cardio.length ? 'Comece hoje: inicie um treino e registre sua primeira série.'
      : hojeF ? 'Hoje está feito! Descanse e volte amanhã.'
        : musc ? `Hoje é dia de ${musc}. ${acao}: treine hoje.`
          : card ? `Hoje tem ${card}. ${acao}: mexa-se hoje.` : 'Dia de descanso. Recupere: sua sequência está segura.') + (cumpriu ? ' Meta da semana batida!' : '')
  };
}

// "Zona 2 60-90 min" -> { tipo, duracao, texto }
export function lerCardio(t) {
  const texto = normalAgenda(t), m = /(\d+)(?:\s*-\s*\d+)?\s*min/i.exec(texto);
  return { texto, tipo: !texto || /zona 2/i.test(texto) ? 'Zona 2' : /hiit/i.test(texto) ? 'HIIT' : 'Outro', duracao: m ? Number(m[1]) : '' };
}
