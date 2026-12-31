// Liga as regras puras (coach.js e semana.js) ao estado do app.
import { S, cron } from './estado.js';
import { D, gravar } from './dados.js';
import { perfil } from './prefs.js';
import { infoEx } from './catalogo.js';
import { normalAgenda, prontidao } from './analise.js';
import { num, chaveDia, dia, somaDias, porSemana, feitas } from './dominio.js';
import { ESTRATEGIAS, lerFaixa, lerAnterior, decidir, precisaDeload } from './coach.js';
import { agendaDe, lerSemana } from './semana.js';
import { semanaDe } from './programa.js';

const painel = () => (S.estado && S.estado.painel) || {};
const agenda = () => (S.estado && S.estado.agenda) || [];
export const hojeK = () => painel().hoje || chaveDia(new Date());
export const maisDias = (k, n) => chaveDia(somaDias(dia(k), n));

// Plano de uma data, já com as mudanças do usuário
export function agendaEm(k) {
  const p = painel();
  if (k === p.hoje && !D.ajustes.some(x => x.id === k)) return { musculacao: normalAgenda(p.planoHoje), cardio: normalAgenda(p.cardioPlanoHoje), motivo: '', mudou: false };
  return agendaDe(agenda(), D.ajustes, k);
}
export function semanaAtual() {
  const p = painel(), hoje = hojeK(), cal = { ...p.calendario };
  cal[hoje] = (cal[hoje] || 0) | (p.musculacaoHoje ? 2 : 0) | (p.cardioHoje ? 1 : 0);
  return lerSemana({ agenda: agenda(), ajustes: D.ajustes, cal, sessoes: D.sessoes, hoje });
}
// Mudança igual à agenda da planilha não vira ajuste; dia de afastamento sem treino mantém o motivo.
export function mudarDias(l) {
  const novos = l.map(m => { const a = D.ajustes.find(x => x.id === m.id); return a && a.motivo && !m.motivo && !m.musculacao && !m.cardio ? a : m; });
  const igual = m => { const b = agendaDe(agenda(), [], m.id); return !m.motivo && !m.planos && b.musculacao === m.musculacao && b.cardio === m.cardio; };
  D.ajustes = D.ajustes.filter(x => !novos.some(n => n.id === x.id)).concat(novos.filter(m => !igual(m)));
  return gravar('ajustes');
}

// Fichas já abertas neste aparelho; senão, a última sessão registrada daquela ficha
export function ficha(plano) {
  if (S.modelos[plano]) return S.modelos[plano];
  const s = D.sessoes.filter(x => x.plano === plano && (x.sets || []).length).pop(), r = {};
  if (s) s.sets.filter(x => !x.noLugarDe).forEach(x => { (r[x.exId] ||= { exId: x.exId, nome: x.nome, series: 0 }).series++; });
  return s ? Object.values(r) : null;
}
export const grupo = e => (infoEx(e.exId, e.nome) || {}).grupo || '';
export const gruposDe = plano => [...new Set((ficha(plano) || []).map(grupo).filter(Boolean))];

// ===== coach =====
// Semana corrente do programa de periodização, ou null fora dele
export const semanaPrograma = () => { const s = semanaDe(perfil.programa, hojeK()); return s && !s.antes && !s.fim ? s : null; };
export const semanaLeve = () => { const s = semanaPrograma(); return s ? s.tipo === 'leve' : !!perfil.deloadAte && perfil.deloadAte >= hojeK(); };
// Escolha do exercício, depois o bloco do programa, depois o padrão
export const estrategiaDe = id => { const s = semanaPrograma(), e = (perfil.porEx || {})[id] || (s && s.tipo === 'forca' ? 'topset' : perfil.estrategia); return ESTRATEGIAS[e] ? e : 'dupla'; };
export function diasParado() {
  const h = hojeK(), u = Object.entries(painel().calendario || {}).filter(([k, f]) => f & 2 && k < h).map(x => x[0]).sort().pop();
  return u ? Math.round((dia(h) - dia(u)) / 864e5) : 0;
}
export const prontidaoHoje = () => { const r = D.recuperacao.find(x => x.data === hojeK()), p = r && prontidao(r); return p ? p.n : null; };
export const faixaDe = ex => { const i = infoEx(ex.exId, ex.nome); return lerFaixa(ex.prescricao) || (i ? { series: ex.series, repsMin: i.repsMin, repsMax: i.repsMax, rirMin: i.rirMin, rirMax: i.rirMax } : null); };
export const incrDe = ex => ex.incr || (infoEx(ex.exId, ex.nome) || {}).incr || 2.5;

// No programa a reserva cai ao longo do bloco; nunca exige mais folga do que a ficha
export function faixaHoje(ex) { const f = faixaDe(ex), s = semanaPrograma(); return f && s && s.tipo !== 'leve' ? { ...f, rirMin: Math.min(f.rirMin, s.rir) } : f; }

// Na sessão aberta vale o "Anterior" da planilha; na prévia ele é o da última abertura, então o registro do aparelho vem antes.
// Sessão de semana leve não serve de referência.
export function ultima(ex, aberta) {
  const l = D.sessoes.filter(s => s.id !== S.estado.sessaoId && (s.sets || []).some(x => x.exId === ex.exId)), u = l[l.length - 1], sets = s => s.sets.filter(x => x.exId === ex.exId);
  const cheia = l.filter(s => !s.leve).pop(), ant = lerAnterior(ex.anterior);
  if (u && u.leve && cheia) return sets(cheia);
  return aberta && S.cfg && ant.length ? ant : u ? sets(u) : ant;
}
export const sugestao = (ex, aberta) => decidir({ ult: ultima(ex, aberta), faixa: faixaHoje(ex), incr: incrDe(ex), estrategia: estrategiaDe(ex.exId), hist: ((S.estado.hist || {})[ex.exId]), parado: diasParado(), pront: prontidaoHoje(), deload: semanaLeve() });
export function deload() {
  const p = painel(), h = hojeK();
  const s = semanaPrograma();
  if (s && (s.tipo === 'leve' || perfil.programa.semanas.slice(Math.max(0, s.i - 4), s.i).some(x => x.tipo === 'leve') || perfil.programa.semanas.slice(s.i + 1, s.i + 2).some(x => x.tipo === 'leve'))) return { indicar: false, motivos: [] };
  // depois de uma semana leve, só volta a sugerir em quatro semanas
  if (perfil.deloadAte && maisDias(perfil.deloadAte, 28) >= h) return { indicar: false, motivos: [] };
  return precisaDeload({ hist: S.estado.hist, recuperacao: D.recuperacao, semanas: porSemana(p.calendario || {}, p.inicioSemana, 13), hoje: h });
}

// Séries a fazer hoje: a ficha inteira, a versão curta ou metade na semana leve
export const alvoSeries = ex => { const a = cron().alvo; return a && ex.ordem in a ? a[ex.ordem] : semanaLeve() ? Math.ceil(ex.series / 2) : ex.series; };
// Troca feita hoje neste exercício. A da planilha só vale depois que ela aceitou ou enquanto está na fila.
export function subDe(ex) {
  const s = (cron().subs || {})[ex.ordem]; if (!s || s.fim) return null;
  return s.local || ex.exId !== s.de.exId || S.fila.some(i => i.tipo === 'trocar' && i.body.ordem === ex.ordem) ? s : null;
}
const setsLocais = ex => ((cron().subs || {})[ex.ordem] || {}).sets || [];
export const todas = ex => ex.sets.concat(setsLocais(ex));
export const feitasHoje = ex => feitas(ex) + setsLocais(ex).filter(s => s.ok).length;
export const pronto = ex => feitasHoje(ex) >= alvoSeries(ex);
// Séries feitas no formato do histórico. As de troca local levam o exercício realmente feito, então não entram na progressão do prescrito.
export const registros = exs => exs.flatMap(x => { const s = (cron().subs || {})[x.ordem] || {}, g = v => ({ kg: num(v.kg) || 0, reps: num(v.reps) || 0, rir: num(v.rir) || 0, ...(x.exec && x.exec !== 'Boa' ? { exec: x.exec } : {}) }), troca = s.de && !s.local && x.exId !== s.de.exId ? { noLugarDe: s.de.nome } : {};
  return x.sets.filter(v => v.ok).map(v => ({ exId: x.exId, nome: x.nome, n: v.n, ...g(v), ...troca })).concat(setsLocais(x).filter(v => v.ok).map(v => ({ exId: s.exId, nome: s.nome, grupo: s.grupo, n: v.n, ...g(v), noLugarDe: s.de.nome }))); });
