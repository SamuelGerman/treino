import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/coach.js';
import * as W from '../src/semana.js';

const faixa = C.lerFaixa('3 × 6–10 · RIR 1–2 · Descanso 120 s');
const s = (kg, reps, rir) => ({ kg, reps, rir }), tres = (...a) => [s(...a), s(...a), s(...a)];
const d = (ult, o) => C.decidir({ ult, faixa, incr: 2, ...o });

test('lê os textos da planilha', () => {
  assert.deepEqual(faixa, { series: 3, repsMin: 6, repsMax: 10, rirMin: 1, rirMax: 2 });
  assert.deepEqual(C.lerAnterior('Anterior: 20 kg · 10/10/9 · RIR 2/2/1').map(x => [x.kg, x.reps, x.rir]), [[20, 10, 2], [20, 10, 2], [20, 9, 1]]);
  assert.deepEqual(C.lerAnterior('Anterior: 20x12 · 42,5x12 · RIR 2/0').map(x => [x.kg, x.reps, x.rir]), [[20, 12, 2], [42.5, 12, 0]]);
  assert.deepEqual(C.lerAnterior('Primeira vez'), []); assert.equal(C.lerFaixa(''), null);
});
test('dupla progressão', () => {
  assert.deepEqual([d(tres(20, 10, 2)).acao, d(tres(20, 10, 2)).kg], ['subir', 22]);
  assert.deepEqual([d(tres(20, 8, 2)).acao, d(tres(20, 8, 2)).reps], ['manter', 9]);
  assert.equal(d(tres(20, 10, 0)).acao, 'manter'); assert.equal(d(tres(20, 4, 0)).acao, 'reduzir');
  assert.match(d([s(60, 10, 2), s(80, 10, 2), s(80, 10, 2)]).motivo, /80 kg em todas/);
});
test('uma série só, por troca no meio, não sobe a carga', () => { assert.equal(d([s(20, 10, 2)]).acao, 'manter'); });
test('outras estratégias', () => {
  assert.equal(d(tres(100, 8, 4), { estrategia: 'rir', incr: 2.5 }).kg, 105);
  assert.equal(d(tres(100, 5, 0), { estrategia: 'rir', incr: 2.5 }).kg, 97.5);
  assert.equal(d(tres(20, 6, 1), { estrategia: 'linear' }).kg, 22);
  const t = d(tres(100, 6, 2), { estrategia: 'topset', incr: 5 }); assert.deepEqual(t.series.map(x => x.kg), [105, 95, 95]);
  assert.equal(d(tres(60, 10, 2), { estrategia: 'ondulatoria' }).acao, 'pesada'); assert.equal(d(tres(70, 6, 2), { estrategia: 'ondulatoria' }).acao, 'leve');
});
test('retorno, prontidão e deload prevalecem', () => {
  assert.equal(d(tres(100, 10, 2), { parado: 12 }).kg, 90); assert.equal(d(tres(100, 10, 2), { parado: 30 }).kg, 80);
  assert.equal(d(tres(20, 10, 2), { pront: 30 }).acao, 'manter'); assert.equal(d(tres(100, 10, 2), { deload: true }).metade, true);
  assert.equal(d([], { hist: [[1, 60]] }).kg, 50); assert.equal(d([]), null);
});
test('ajuste entre séries', () => {
  assert.equal(C.entreSeries(s('100', '4', '0'), faixa, 2.5).kg, 95); assert.equal(C.entreSeries(s('20', '10', '4'), faixa, 2).kg, 22); assert.equal(C.entreSeries(s('20', '8', '2'), faixa, 2), null);
});
test('deload exige dois sinais', () => {
  const h = { a: [50, 60, 59, 58, 57], b: [50, 60, 59, 58, 57], c: [50, 51, 52, 53] }; Object.keys(h).forEach(k => { h[k] = h[k].map((v, i) => [i, v]); });
  const base = { hist: h, recuperacao: [], semanas: [], hoje: '2026-12-26' };
  assert.equal(C.precisaDeload(base).indicar, false);
  assert.equal(C.precisaDeload({ ...base, semanas: Array(9).fill({ forca: 4 }) }).indicar, true);
});
test('versão curta cobre grupos diferentes primeiro e cabe no tempo', () => {
  const g = { 1: 'Peito', 2: 'Peito', 3: 'Costas' }, exs = [1, 2, 3].map(ordem => ({ ordem, series: 3, descanso: 75, feitas: 0 }));
  assert.deepEqual(C.versaoCurta(exs, 10, e => g[e.ordem]), { 1: 3, 2: 0, 3: 2 });
});

// semana real: Lower A seg, Upper A ter, Lower B qui, Upper B sex; hoje é sábado 26/12
const agenda = [['Lower A', '-'], ['Upper A', 'Zona 2'], ['Descanso', '-'], ['Lower B', '-'], ['Upper B', 'Zona 2'], ['Descanso', 'HIIT'], ['Descanso', 'Zona 2 60']].map(([musculacao, cardio]) => ({ musculacao, cardio }));
const G = p => /Lower/.test(p) ? ['Quadríceps', 'Posteriores'] : /Upper/.test(p) ? ['Peito', 'Costas'] : [];
const ler = (hoje, cal, sessoes = [], ajustes = []) => W.lerSemana({ agenda, ajustes, cal, sessoes, hoje });
const todos = x => x.dias.map(y => y.k), mapa = r => Object.fromEntries(r.mudancas.filter(x => x.musculacao).map(x => [x.id.slice(8), x.musculacao]));

test('perdeu quinta: sexta em diante recebe os dois treinos', () => {
  const x = ler('2026-12-25', { '2026-12-21': 2, '2026-12-22': 3 });
  assert.deepEqual([x.aberto, x.pend], [['Lower B'], ['Lower B', 'Upper B']]);
  const r = W.encaixar(x, { hoje: '2026-12-25', livres: todos(x), gruposDe: G });
  assert.equal(r.sobra.length, 0); assert.deepEqual(Object.values(mapa(r)).sort(), ['Lower B', 'Upper B']);
});
test('só resta um dia: sobra é informada', () => {
  const x = ler('2026-12-25', { '2026-12-21': 2, '2026-12-22': 2 }), r = W.encaixar(x, { hoje: '2026-12-25', livres: ['2026-12-27'], gruposDe: G });
  assert.equal(r.sobra.length, 1); assert.deepEqual(Object.keys(mapa(r)), ['27']);
});
test('não repete grupo em dias seguidos se houver alternativa', () => {
  const x = ler('2026-12-23', { '2026-12-22': 2 }, [{ data: '2026-12-22', plano: 'Upper A' }]);
  assert.deepEqual(x.pend, ['Lower A', 'Lower B', 'Upper B']);
  const v = W.encaixar(x, { hoje: '2026-12-23', livres: todos(x), gruposDe: G }), o = x.dias.map(q => q.k === '2026-12-22' ? 'Upper A' : (v.mudancas.find(m => m.id === q.k) || {}).musculacao || '');
  assert.equal(v.sobra.length, 0); assert.ok(o.every((p, i) => !i || !W.conflito(o[i - 1], p, G)), o.join());
});
test('treino feito em outro dia, dispensa e troca manual', () => {
  assert.deepEqual(ler('2026-12-26', { '2026-12-21': 2, '2026-12-22': 2, '2026-12-25': 2, '2026-12-26': 2 }, [{ data: '2026-12-26', plano: 'Lower B' }]).pend, []);
  assert.deepEqual(ler('2026-12-26', { '2026-12-21': 2, '2026-12-22': 2, '2026-12-25': 2 }, [], [{ id: 'pular:2026-12-21', planos: ['Lower B'] }]).aberto, []);
  assert.deepEqual(ler('2026-12-26', { '2026-12-21': 2, '2026-12-22': 2, '2026-12-25': 2 }, [], [{ id: '2026-12-27', musculacao: 'Lower B', cardio: '' }]).aberto, []);
});
test('sequência empurra a fila e respeita dias de treino', () => {
  const x = ler('2026-12-25', { '2026-12-21': 2, '2026-12-22': 2 }), m = mapa(W.seguirSequencia(x, { agenda, hoje: '2026-12-25' }));
  assert.deepEqual(m, { 25: 'Lower B', 28: 'Upper B', 29: 'Lower A', 31: 'Upper A', '01': 'Lower B' });
});
test('afastamento e avisos', () => {
  assert.equal(W.afastar('2026-12-26', '2026-12-28', 'Viagem').length, 3);
  assert.equal(W.agendaDe(agenda, W.afastar('2026-12-28', '2026-12-28', 'Viagem'), '2026-12-28').musculacao, '');
  assert.equal(W.avisos([{ k: 'a', musculacao: 'Upper A' }, { k: 'b', musculacao: 'Upper B' }], 'a', G).length, 1);
});

test('reps e RIR previstos', () => {
  const faixa = { repsMin: 4, repsMax: 6, rirMin: 2, rirMax: 2 }, alvo = { kg: 38, reps: 5 };
  assert.deepEqual(C.previsto({ alvo, faixa }), { reps: 5, rir: 2 });
  assert.deepEqual(C.previsto({ alvo, faixa, i: 1, ultima: { reps: '6', rir: '1' } }), { reps: 6, rir: 1 });
  assert.deepEqual(C.previsto({ alvo: { ...alvo, series: [{ reps: 4 }, { reps: 8 }] }, faixa, i: 1, ultima: { reps: 4, rir: 2 } }), { reps: 8, rir: 2 });
  assert.deepEqual(C.previsto({ alvo: null, faixa }), { reps: 4, rir: 2 });
  assert.deepEqual(C.previsto({ alvo: null, faixa: null }), { reps: 8, rir: 2 });
});
test('aquecimento só nos pesados, sempre abaixo da carga do dia', () => {
  assert.deepEqual(C.aquecimento({ kg: 100, incr: 5, repsMin: 4, descanso: 180, equip: 'Barra' }), [{ kg: 50, reps: 8 }, { kg: 70, reps: 4 }, { kg: 85, reps: 2 }]);
  assert.deepEqual(C.aquecimento({ kg: 30, incr: 5, repsMin: 4, descanso: 180, equip: 'Barra' }), [{ kg: 20, reps: 8 }, { kg: 25, reps: 2 }]);
  assert.deepEqual(C.aquecimento({ kg: 20, incr: 5, repsMin: 4, descanso: 180, equip: 'Barra' }), []);
  assert.deepEqual(C.aquecimento({ kg: 7, incr: 1, repsMin: 12, descanso: 60, equip: 'Polia' }), []);
  assert.deepEqual(C.aquecimento({ kg: NaN, incr: 5, repsMin: 4, descanso: 180 }), []);
});
