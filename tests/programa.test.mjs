import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/programa.js';
import * as L from '../src/lembretes.js';

const p = P.gerar({ objetivo: 'equilibrio', nivel: 'intermediario', semanas: 16, inicio: '2026-12-28' });
test('programa: blocos com reserva decrescente e semana leve no fim', () => {
  assert.equal(p.semanas.length, 18); assert.deepEqual(p.semanas.slice(0, 5).map(s => [s.tipo, s.rir]), [['volume', 3], ['volume', 2], ['volume', 2], ['volume', 1], ['leve', 4]]);
  assert.deepEqual(p.semanas.slice(5, 9).map(s => s.tipo), ['forca', 'forca', 'forca', 'leve']); assert.equal(p.semanas.at(-1).tipo, 'leve');
});
test('programa: semana da data, inserir, repetir e tirar', () => {
  assert.equal(P.semanaDe(p, '2026-12-27').antes, true); assert.equal(P.semanaDe(p, '2027-01-03').i, 0); assert.equal(P.semanaDe(p, '2027-01-04').i, 1);
  assert.equal(P.semanaDe(p, '2027-12-01').fim, true); assert.equal(P.semanaDe(null, '2026-12-27'), null);
  const q = P.inserirLeve(p, 1); assert.equal(P.semanaDe(q, '2027-01-05').tipo, 'leve'); assert.equal(q.semanas.length, 19); assert.equal(p.semanas.length, 18);
  assert.deepEqual(P.repetir(p, 2).semanas.slice(2, 4).map(s => s.n), [3, 3]); assert.equal(P.tirarSemana(p, 4).semanas[4].tipo, 'forca');
});
test('programa: metas e revisão', () => {
  const m = P.metas(p, { a: [[1, 100]] }, { a: 'Supino' }, '2026-12-28')[0]; assert.ok(m.meta > 105 && m.meta < 112, m.meta);
  assert.match(P.revisao({ hist: {}, aderencia: 40 }).txt[0], /40%/);
});
const l = [{ id: 'c', tipo: 'suplemento', titulo: 'Creatina; 5 g', hora: '08:00', dias: 'todos', ativo: true }, { id: 't', tipo: 'treino', titulo: 'Treino', hora: '18:00', dias: 'treino', ativo: true }, { id: 'x', tipo: 'outro', titulo: 'X', hora: '07:00', dias: [5], ativo: true }];
test('lembretes do dia e aviso', () => {
  const d = L.doDia(l, [{ id: 'c|2026-12-26' }], '2026-12-26', { musculacao: '', cardio: '' });
  assert.deepEqual(d.map(x => [x.id, x.feito]), [['x', false], ['c', true]]);
  assert.deepEqual(L.aAvisar(d, [], '07:30').map(x => x.id), ['x']); assert.equal(L.aAvisar(d, ['x'], '07:30').length, 0); assert.equal(L.aAvisar(d, [], '08:30').length, 0);
});
test('ics com alarme, dias e escape', () => {
  const t = L.ics(l, [{ musculacao: 'Lower A', cardio: '-' }, { musculacao: 'Descanso', cardio: '-' }], '2026-12-26');
  assert.equal(t.match(/BEGIN:VEVENT/g).length, 3); assert.match(t, /DTSTART:20261228T180000/); assert.match(t, /SUMMARY:Creatina\\; 5 g/); assert.match(t, /DTSTART:20261226T080000/); assert.match(t, /SUMMARY:Treino: Lower A/);
});
