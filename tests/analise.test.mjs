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
  assert.deepEqual(A.aderencia({ '2026-12-14': 2, '2026-12-22': 1 }, k => ag[(new Date(k + 'T12:00').getDay() + 6) % 7], '2026-12-26', 28), { plan: 2, feito: 1, pct: 50 });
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
test('TSV da aba PLANOS', () => {
  assert.equal(A.planoTsv({ itens: [{ nome: 'Supino', series: 3, repsMin: 4, repsMax: 6, rirMin: 2, rirMax: 2, descanso: 150, incr: 2.5 }] }), '1\tSupino\t3\t4\t6\t2\t2\t150\t2,5');
});
test('aba PLANOS: agenda, fichas e atualização com versão', () => {
  const r = A.daPlanilha('PLANOS,,,,,,,,\n"Edite; aqui",,,,,,,,\nAGENDA SEMANAL,,,,,,,,\nDia,Musculação,Cardio,Observação,,,,,\n' + ['Upper A,-,Noite', 'Descanso,HIIT,', ',,', ',,', ',,', ',,', ',,'].map((x, i) => `Dia ${i},${x},,,,,`).join('\n')
    + '\n,,,,,,,,\nUPPER A · força,,,,,,,,\n#,Exercício,Séries,,,,,,\n1,Supino Máquina,3,8,12,1,2,120,"2,5"\n2,,,,,,,,\nPERNA NOVA,,,,,,,,\n#,Exercício,,,,,,,\n1,Mesa Flexora,3,10,15,1,2,90,5\n');
  assert.deepEqual(r.agenda[0], { musculacao: 'Upper A', cardio: '-', obs: 'Noite' }); assert.equal(r.agenda[2].musculacao, 'Descanso');
  assert.deepEqual(r.planos.map(p => [p.nome, p.itens.length]), [['Upper A', 1], ['Perna Nova', 1]]); assert.equal(r.planos[0].itens[0].incr, 2.5);
  const a = A.unirFichas([], r.planos); assert.equal(A.unirFichas(a, r.planos)[0], a[0]);
  const b = A.unirFichas(a, [{ nome: 'upper a', itens: [] }]); assert.equal(b.length, 2); assert.equal(b[0].versoes[0].itens.length, 1);
});
test('séries da planilha completam as do aparelho sem apagar as que só existem aqui', () => {
  const s = A.daPlanilha('set_id,vigente,session_id,data,plano,ordem,exercise_id,exercicio,serie_n,kg,reps,rir,execucao,pr\nx,TRUE,S1,15/12/2026,A,1,E1,Supino,2,20,5,2,Inadequada,FALSE\ny,TRUE,S1,15/12/2026,A,1,E1,Supino,1,10,5,2,Boa,TRUE').sessoes;
  assert.deepEqual(s[0].sets.map(x => [x.n, x.pr, x.exec]), [[1, true, undefined], [2, false, 'Inadequada']]);
  const at = [{ id: 'S1', data: '2026-12-15', series: 2, vol: 80, sets: [{ exId: 'E1', n: 1, kg: 10, reps: 5, noLugarDe: 'Z' }, { exId: 'livre:x', n: 101, kg: 3, reps: 10 }] }];
  const m = A.unir('sessoes', at, s)[0]; assert.deepEqual([m.series, m.vol, m.sets[0].noLugarDe, m.sets[0].pr], [3, 180, 'Z', true]);
  assert.deepEqual(A.unir('sessoes', [m], s)[0], m);
});
test('dois cardios iguais no mesmo dia continuam dois', () => {
  const c = id => ({ id, data: 'd', tipo: 'Z', duracao: 30 }), um = A.unir('cardio', [c('a')], [c('C1'), c('C2')]);
  assert.equal(um.length, 2); assert.equal(A.unir('cardio', um, [c('C1'), c('C2')]).length, 2);
});
