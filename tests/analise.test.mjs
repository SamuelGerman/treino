import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/analise.js';

test('corpo: média de 7 dias, variação e massa magra', () => {
  const c = A.corpo([{ data: '2026-11-20', peso: 84 }, { data: '2026-12-20', peso: 81 }, { data: '2026-12-24', peso: 80, gordura: 20 }], '2026-12-26');
  assert.equal(c.media7, 80.5); assert.equal(c.varMes, -3.5); assert.equal(c.magra[0].v, 64);
  assert.ok(isNaN(A.corpo([], '2026-12-26').peso));
});
test('recomposição não conclui com uma medição', () => {
  assert.match(A.recomposicao([{ data: '2026-12-20', cintura: 90 }], {}, 80, '2026-12-26').leitura, /Faltam medidas/);
  const r = A.recomposicao([{ data: '2026-11-20', cintura: 92 }, { data: '2026-12-20', cintura: 90 }], { a: [[1, 50], [2, 55]] }, 80, '2026-12-26');
  assert.match(r.leitura, /recomposição/);
});
test('ritmo, zona e calorias', () => {
  assert.equal(A.ritmo(30, 5), '6:00 /km'); assert.equal(A.ritmo(30, 0), '');
  assert.deepEqual([95, 114, 133, 152, 171, 190, 80].map(f => A.zonaFc(f, 190)), [1, 2, 3, 4, 5, 5, 0]);
  assert.equal(A.calorias('Esteira', 60, NaN), 0);
});
test('corrida cresce no máximo 10% e respeita a meta', () => {
  const x = (d, c, t) => ({ data: '2026-12-0' + d, equip: 'Corrida ao ar livre', distancia: c, continua: c, duracao: t });
  assert.equal(A.corrida([], 5).proxima, 1);
  assert.equal(A.corrida([x(1, 3, 20)], 5).proxima, 3.3);
  const r = A.corrida([x(1, 4.9, 30), x(2, 5, 30)], 5); assert.equal(r.proxima, 5); assert.equal(r.m5, 30); assert.ok(isNaN(r.m10));
});
test('treino guiado', () => {
  const h = A.treinoGuiado('HIIT', { rounds: 3, trab: 30, desc: 90 });
  assert.equal(h.length, 7); assert.equal(h.reduce((a, x) => a + x.seg, 0), 300 + 90 + 180 + 180);
  assert.equal(A.treinoGuiado('Zona 2', { min: 40 })[1].seg, 2400);
});
test('aderência: descanso planejado não conta contra', () => {
  const ag = Array(7).fill({ musculacao: 'Descanso', cardio: '-' }).map((x, i) => i === 0 ? { musculacao: 'A', cardio: '-' } : x);
  assert.deepEqual(A.aderencia({ '2026-12-14': 2, '2026-12-22': 1 }, ag, '2026-12-26', 28), { plan: 2, feito: 1, pct: 50 });
});
test('insights extras: queda recorrente e salto de volume', () => {
  const t = A.insightsExtra({ hist: { a: [[1, 60], [2, 58], [3, 57], [4, 55]] }, nomes: { a: 'Supino' }, sessoes: [{ data: '2026-12-08', vol: 1000 }, { data: '2026-12-15', vol: 1500 }], cal: { '2026-12-15': 2 }, hoje: '2026-12-26' }).map(x => x.txt).join('|');
  assert.match(t, /queda/); assert.match(t, /subiu 50%.*brusco/); assert.match(t, /há 11 dias/);
});
test('prontidão', () => {
  assert.equal(A.prontidao({ qualidade: 5, fadiga: 1, dor: 1, motivacao: 5, percepcao: 5, horas: 8 }).n, 100);
  assert.equal(A.prontidao({ qualidade: 5 }), null);
});
test('missões em dia de descanso já nascem cumpridas', () => {
  const m = A.missoes({ p: { inicioSemana: '2026-12-21', calendario: {} }, d: { nutricao: [], recuperacao: [] }, hoje: '2026-12-23', agendaHoje: { musculacao: 'Descanso', cardio: '-' }, metaProt: 0 });
  assert.equal(m.dia[0].a, 1); assert.equal(m.dia.length, 2);
});
test('CSV: ida, volta e fórmula neutralizada', () => {
  const t = A.csv([['a', 'a'], ['b', 'b']], [{ a: 'x;"y"', b: 2.5 }, { a: '=1+1', b: -3 }]);
  assert.deepEqual(A.lerCsv(t), [['a', 'b'], ['x;"y"', '2,5'], ["'=1+1", '-3']]);
});
test('importa abas da planilha e une sem duplicar', () => {
  const s = A.daPlanilha('set_id,vigente,session_id,data,plano,exercise_id,exercicio,serie_n,kg,reps,rir\r\nx,TRUE,S1,15/12/2026,Upper A,EX007,Supino,1,"18,5",6,2\r\ny,FALSE,S1,15/12/2026,Upper A,EX007,Supino,1,99,6,2').sessoes;
  assert.deepEqual([s.length, s[0].data, s[0].vol, s[0].series], [1, '2026-12-15', 111, 1]);
  const m = A.unir('sessoes', [{ id: 'S1', data: '2026-12-15', min: 60, vol: 111, sets: [] }], s); assert.equal(m.length, 1); assert.equal(m[0].min, 60); assert.equal(m[0].sets.length, 1);
  assert.equal(A.unir('cardio', [{ id: 'a', data: 'd', tipo: 'Z', duracao: 30 }], [{ id: 'C1', data: 'd', tipo: 'Z', duracao: 30, rpe: 5 }]).length, 1);
  assert.deepEqual(A.daPlanilha('a,b\n1,2'), {});
});
test('ics semanal e TSV da aba PLANOS', () => {
  const t = A.ics([{ musculacao: 'Lower A', cardio: '-' }, { musculacao: 'Descanso', cardio: '-' }], '18:30', '2026-12-26');
  assert.match(t, /DTSTART:20261228T183000/); assert.equal(t.match(/BEGIN:VEVENT/g).length, 1);
  assert.equal(A.planoTsv({ itens: [{ nome: 'Supino', series: 3, repsMin: 4, repsMax: 6, rirMin: 2, rirMax: 2, descanso: 150, incr: 2.5 }] }), '1\tSupino\t3\t4\t6\t2\t2\t150\t2,5');
});
