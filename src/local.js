// Faz no aparelho o que o Apps Script fazia, com o mesmo contrato de src/estado.js. Vale quando não há planilha conectada (S.cfg nulo).
// A sessão aberta fica em S.estado (localStorage); ao encerrar, vira um item de D.sessoes (IndexedDB).
import { S, uid, cron } from './estado.js';
import { D, guardar } from './dados.js';
import { perfil, salvarPerfil } from './prefs.js';
import { EXERCICIOS, infoEx } from './catalogo.js';
import { decidir } from './coach.js';
import { registros, sugestao, semanaLeve } from './plano.js';
import { minutos } from './telas/treino.js';
import { forca, painel, recordesHoje, lerCardio } from './motor.js';
import { num, fmt, chaveDia } from './dominio.js';

const VAZIA = Array.from({ length: 7 }, () => ({ musculacao: 'Descanso', cardio: '-' }));
export const agendaLocal = () => perfil.agenda || VAZIA;
export const idDe = nome => (infoEx('', nome) || { id: 'livre:' + nome.trim().toLowerCase() }).id;
const itensDe = p => p.itens.filter(x => x.series >= 1);
export const fichas = () => D.planos.filter(p => itensDe(p).length);

function anterior(exId) {
  const s = D.sessoes.filter(x => (x.sets || []).some(y => y.exId === exId)).pop(); if (!s) return '';
  const l = s.sets.filter(y => y.exId === exId), rir = ' · RIR ' + l.map(x => fmt(x.rir)).join('/');
  return 'Anterior: ' + (l.every(x => x.kg === l[0].kg) ? `${fmt(l[0].kg)} kg · ${l.map(x => x.reps).join('/')}` : l.map(x => `${fmt(x.kg)}x${x.reps}`).join(' · ')) + rir;
}
// Item da ficha -> exercício no formato da sessão, com uma série extra no fim
export function montar(x, ordem) {
  const exId = idDe(x.nome), faixa = (a, b) => a === b ? a : a + '–' + b;
  return { ordem, exId, nome: x.nome, titulo: x.nome, prescricao: `${x.series} × ${faixa(x.repsMin, x.repsMax)} · RIR ${faixa(x.rirMin, x.rirMax)} · Descanso ${x.descanso} s`, anterior: anterior(exId), meta: '', series: x.series, descanso: x.descanso, incr: x.incr, exec: 'Boa',
    sets: Array.from({ length: x.series + 1 }, (_, i) => ({ n: i + 1, kg: '', reps: '', rir: '', ok: false, extra: i === x.series })) };
}
// Carga inicial: a que o Coach sugere
export function preencher(ex) {
  const d = sugestao(ex, true);
  if (d) ex.sets.forEach((s, i) => { if (!s.extra) s.kg = d.series && d.series[i] ? d.series[i].kg : d.kg; });
  return ex;
}

function aumentos() {
  const r = {};
  fichas().flatMap(itensDe).forEach(x => {
    const id = idDe(x.nome), s = !(id in r) && D.sessoes.filter(y => !y.leve && (y.sets || []).some(z => z.exId === id)).pop(); if (!s) return;
    const l = s.sets.filter(z => z.exId === id), d = decidir({ ult: l, faixa: x, incr: x.incr || undefined });
    r[id] = d && d.acao === 'subir' && { exercicio: x.nome, de: Math.max(...l.map(z => z.kg)), para: d.kg };
  });
  return Object.values(r).filter(Boolean).slice(0, 6);
}

// Tudo é recalculado a partir dos registros, então apagar ou importar algo acerta os totais sozinho.
// shortcut: refaz a conta a cada redesenho da tela; se passar de alguns milhares de sessões, guardar em memória.
export function calcular() {
  // a sessão aberta só entra nos totais depois de fechar; ao encerrar ela é gravada um instante antes
  const sessoes = D.sessoes.filter(s => !(S.estado && S.estado.sessaoAtiva && s.id === S.estado.sessaoId)), f = forca(sessoes);
  return { f, p: painel({ sessoes, cardio: D.cardio, agenda: agendaLocal(), metaSessoes: num(perfil.metaSessoes) || 0, metaCardio: num(perfil.metaCardio) || 0, prs: f.prs, hoje: chaveDia(new Date()) }) };
}
export function estadoLocal() {
  const e = S.estado || {}, { f, p } = calcular(), aberta = !!e.sessaoAtiva;
  p.aumentos = aumentos();
  S.modelos = Object.fromEntries(fichas().map(x => [x.nome, itensDe(x).map((y, i) => montar(y, i + 1))]));
  D.sessoes.forEach(s => (s.sets || []).forEach(x => { S.nomes[x.exId] = x.nome; }));
  return { hoje: p.hoje, sessaoAtiva: aberta, sessaoId: aberta ? e.sessaoId : null, plano: e.plano, inicio: e.inicio, exercicios: aberta ? e.exercicios : [],
    prsSessao: aberta ? recordesHoje(registros(e.exercicios), f.max) : [], planos: fichas().map(x => x.nome), catalogo: EXERCICIOS.map(x => x.nome),
    agenda: agendaLocal(), cardioHoje: lerCardio(p.cardioPlanoHoje), hist: f.hist, painel: p };
}

const ACOES = {
  carregar({ plano }) {
    if (S.estado.sessaoAtiva) return 'Já existe uma sessão ativa.';
    const p = fichas().find(x => x.nome === plano); if (!p) return 'Crie a ficha ' + plano + ' no Planejador.';
    const exercicios = itensDe(p).map((x, i) => preencher(montar(x, i + 1)));
    S.estado = { ...S.estado, sessaoAtiva: true, sessaoId: uid(), plano, inicio: Date.now(), exercicios };
  },
  // a tela já marcou a série; aqui só entra outra série extra quando a última foi usada
  serie({ ordem }) {
    const ex = S.estado.exercicios.find(x => x.ordem === ordem), u = ex && ex.sets[ex.sets.length - 1];
    if (u && u.ok) ex.sets.push({ n: u.n + 1, kg: u.kg, reps: '', rir: '', ok: false, extra: true });
  },
  async encerrar({ sid, obs }) {
    const e = S.estado; if (!e.sessaoAtiva || e.sessaoId !== sid) return 'Sessão não encontrada.';
    const sets = registros(e.exercicios);
    if (sets.length) {
      const ok = await guardar('sessoes', { id: sid, data: chaveDia(new Date(e.inicio || cron().inicio || Date.now())), plano: e.plano, series: sets.length, vol: sets.reduce((a, x) => a + x.kg * x.reps, 0), min: minutos() || 1, sets, obs: obs || '', ...(semanaLeve() ? { leve: true } : {}) });
      if (!ok) { D.sessoes = D.sessoes.filter(x => x.id !== sid); return 'sem espaço no aparelho. A sessão continua aberta'; }
    }
    S.estado = { ...e, sessaoAtiva: false };
  },
};
export async function responder({ action, ...b }) {
  S.estado = estadoLocal();
  const erro = ACOES[action] && await ACOES[action](b);
  return erro ? { ok: false, erro } : { ok: true, estado: estadoLocal() };
}

// Troca feita na hora: sem séries, o exercício muda no lugar; com séries, elas ficam e o resto vira um exercício novo logo abaixo.
// Devolve a ordem do exercício que recebeu as séries restantes.
export function trocarLocal(ex, nome, n) {
  const l = S.estado.exercicios, i = infoEx('', nome), faixa = i || infoEx(ex.exId, ex.nome) || { repsMin: 8, repsMax: 12, rirMin: 1, rirMax: 2 }, ficam = ex.sets.filter(s => s.ok || s.editando), c = cron();
  const item = series => ({ nome: i ? i.nome : nome, series, repsMin: faixa.repsMin, repsMax: faixa.repsMax, rirMin: faixa.rirMin, rirMax: faixa.rirMax, descanso: i ? i.descanso : ex.descanso, incr: i ? i.incr : ex.incr });
  if (!ficam.length) { Object.assign(ex, preencher(montar(item(ex.series), ex.ordem))); return ex.ordem; }
  const ordem = Math.max(...l.map(x => x.ordem)) + 1, prescritas = ficam.filter(s => !s.extra).length;
  l.splice(l.indexOf(ex) + 1, 0, preencher(montar(item(semanaLeve() && !c.alvo ? 2 * n : n), ordem)));
  if (c.ordem) c.ordem.splice(c.ordem.indexOf(ex.ordem) + 1, 0, ordem);
  if (c.alvo) { c.alvo[ex.ordem] = prescritas; c.alvo[ordem] = n; }
  ex.sets = ficam; ex.series = prescritas;
  return ordem;
}

// Nome de ficha é a chave usada na agenda: renomear ou excluir acompanha lá
export function renomearNaAgenda(de, para) {
  if (perfil.agenda) { perfil.agenda = perfil.agenda.map(a => a.musculacao === de ? { ...a, musculacao: para } : a); salvarPerfil(); }
}
export function mudarAgenda(i, campo, v) {
  perfil.agenda = agendaLocal().map((a, j) => j === i ? { ...a, [campo]: v.trim() || (campo === 'cardio' ? '-' : 'Descanso') } : a); salvarPerfil();
}
