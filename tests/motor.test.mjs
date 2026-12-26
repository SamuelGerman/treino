import test from 'node:test';
import assert from 'node:assert/strict';
import { forca, painel, recordesHoje, sequencia, lerCardio } from '../src/motor.js';

const x = (exId, kg, reps, extra) => ({ exId, nome: exId, kg, reps, rir: 1, ...extra });
const s = (data, sets) => ({ id: data, data, plano: 'A', sets, series: sets.length, vol: sets.reduce((a, y) => a + y.kg * y.reps, 0) });
const AG = Array.from({ length: 7 }, (_, i) => ({ musculacao: i ? 'Descanso' : 'A', cardio: i === 5 ? 'HIIT' : '-' }));

test('recorde: a primeira série é base, empate não conta e o pr importado prevalece', () => {
  const f = forca([s('2026-12-01', [x('a', 20, 10), x('a', 20, 10), x('a', 22, 10)]), s('2026-12-03', [x('a', 30, 10, { pr: false }), x('b', 0, 10), x('b', 0, 12)])]);
  assert.equal(f.prs, 1); assert.deepEqual(f.hist, { a: [['2026-12-01', 29.33], ['2026-12-03', 40]] });
  assert.deepEqual(recordesHoje([x('a', 30, 10), x('b', 5, 5), x('c', 9, 9)], f.max), ['b']);
});
test('sequência: dois dias de folga não quebram, três quebram', () => {
  assert.deepEqual(sequencia(['2026-12-01', '2026-12-04', '2026-12-05', '2026-12-09'], '2026-12-12'), { viva: true, atual: 1, recorde: 3 });
  assert.equal(sequencia(['2026-12-09'], '2026-12-13').atual, 0); assert.deepEqual(sequencia([], '2026-12-13'), { viva: false, atual: 0, recorde: 0 });
});
test('painel: XP, nível, semana e metas', () => {
  const ses = ['2026-12-14', '2026-12-16', '2026-12-21', '2026-12-26'].map(d => s(d, [x('a', 10, 10)]));
  const p = painel({ sessoes: ses, cardio: [{ data: '2026-12-22', duracao: 30 }], agenda: AG, metaSessoes: 2, metaCardio: 150, prs: 1, hoje: '2026-12-26' });
  assert.equal(p.xp, 4 * 10 + 4 * 100 + 60 + 50); assert.deepEqual([p.nivel, p.titulo, p.xpInicioNivel, p.xpProximoNivel], [2, 'Aprendiz', 400, 1600]);
  assert.deepEqual([p.inicioSemana, p.sessoesSemana, p.cardioSemana, p.semanasMeta], ['2026-12-21', 2, 30, 2]);
  assert.deepEqual([p.volumeTotal, p.musculacaoHoje, p.cardioHoje, p.cardioPlanoHoje], [400, true, false, 'HIIT']); assert.match(p.mensagem, /feito.*Meta/);
});
test('painel vazio e meta zerada não travam', () => {
  const p = painel({ sessoes: [], cardio: [], agenda: AG, metaSessoes: 0, metaCardio: 0, prs: 0, hoje: '2026-12-26' });
  assert.deepEqual([p.xp, p.nivel, p.titulo, p.semanasMeta, p.sequencia], [0, 1, 'Iniciante', 0, 0]);
});
test('cardio da agenda', () => {
  assert.deepEqual(lerCardio('Zona 2 60-90 min'), { texto: 'Zona 2 60-90 min', tipo: 'Zona 2', duracao: 60 });
  assert.equal(lerCardio('HIIT').tipo, 'HIIT'); assert.equal(lerCardio('-').texto, '');
});
