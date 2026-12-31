// node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { num, mesclarEstado, validarSerie, analisarForca, porSemana, insights, janela, compararSerie, evolucaoForca, respostaForca, marcas, compararSessao } from '../src/dominio.js';

const est = (set, extra) => ({ sessaoId: 's1', exercicios: [{ ordem: 1, exId: 'a', exec: 'Boa', sets: [{ n: 1, kg: 20, reps: '', rir: '', ok: false, ...set }], ...extra }] });
const serie = r => r.exercicios[0].sets[0];
const item = { tipo: 'serie', body: { sid: 's1', ordem: 1, n: 1 } };

test('num aceita vírgula e recusa vazio', () => {
  assert.equal(num('22,5'), 22.5);
  assert.ok(isNaN(num('')) && isNaN(num(undefined)) && isNaN(num('abc')));
});
test('série na fila não é desmarcada pelo servidor', () => {
  const s = serie(mesclarEstado(est({ kg: '30', reps: '8', rir: '2', ok: true, sync: 'fila' }), est(), [item]));
  assert.deepEqual([s.ok, s.kg, s.sync], [true, '30', 'fila']);
});
test('rascunho sobrevive; série confirmada usa o servidor', () => {
  assert.equal(serie(mesclarEstado(est({ reps: '8' }), est(), [])).reps, '8');
  assert.equal(serie(mesclarEstado(est({ kg: '30' }), est({ ok: true, kg: 25 }), [])).kg, 25);
});
test('correção em aberto não é desfeita', () => {
  const s = serie(mesclarEstado(est({ kg: '35', editando: true }), est({ ok: true, kg: 30 }), []));
  assert.deepEqual([s.ok, s.kg], [false, '35']);
});
test('correção recusada mantém o digitado e permite voltar ao valor da planilha', () => {
  const s = serie(mesclarEstado(est({ kg: '35', sync: 'erro', msg: 'x' }), est({ ok: true, kg: 30, reps: 8, rir: 2 }), []));
  assert.deepEqual([s.ok, s.kg, s.editando, s.antes.kg], [false, '35', true, 30]);
});
test('outra sessão ou exercício trocado descarta rascunhos', () => {
  assert.equal(serie(mesclarEstado({ ...est({ kg: '99' }), sessaoId: 's0' }, est(), [])).kg, 20);
  assert.equal(serie(mesclarEstado(est({ kg: '99' }), est({}, { exId: 'b' }), [])).kg, 20);
});
test('validarSerie', () => {
  assert.deepEqual(validarSerie({ kg: '0', reps: '8', rir: '2' }), { kg: 0, reps: 8, rir: 2 });
  for (const s of [{ kg: '', reps: 8, rir: 2 }, { kg: 1, reps: 8.5, rir: 2 }, { kg: 1, reps: 8, rir: 11 }]) assert.ok(validarSerie(s).erro);
});
test('estagnação exige 3 sessões sem superar o melhor', () => {
  const h = (...v) => v.map((x, i) => [i, x]);
  assert.equal(analisarForca(h(50, 60, 60, 59, 60)).estagnado, true);
  assert.equal(analisarForca(h(50, 55, 60, 59, 58)).estagnado, false);
  assert.equal(analisarForca(h(50)), null);
});
test('porSemana conta só força e corta semanas sem histórico', () => {
  assert.deepEqual(porSemana({ '2026-12-14': 2, '2026-12-15': 1, '2026-12-22': 3 }, '2026-12-21', 13), [{ ini: '2026-12-14', forca: 1 }, { ini: '2026-12-21', forca: 1 }]);
});
test('insight de volume compara a mesma ficha', () => {
  const r = insights({}, {}, {}, [{ plano: 'A', vol: 1000 }, { plano: 'B', vol: 10 }, { plano: 'A', vol: 1100 }]);
  assert.match(r[0].txt, /Volume de A subiu 10%/);
});

test('sons do fim: contagem, repetição e volume crescente', async () => {
  const { sonsDoFim } = await import('../src/dominio.js');
  const l = sonsDoFim(60, true), toque = l.filter(x => x.t >= 60);
  assert.deepEqual(l.slice(0, 3).map(x => x.t), [57, 58, 59]); assert.equal(toque.length, 48); assert.equal(toque[8].t, 65);
  assert.ok(toque.at(-1).vol > toque[0].vol && toque.every(x => x.vol <= .8));
  assert.equal(sonsDoFim(2, false).length, 6); assert.ok(sonsDoFim(-12, true).every(x => x.t >= 0 && x.t < 15));
});

test('opções de reps e RIR cercam o provável e acompanham a escolha na borda', () => {
  assert.deepEqual(janela(5, 5, 1), [3, 4, 5, 6, 7]);
  assert.deepEqual(janela(5, 6, 1), [3, 4, 5, 6, 7]); // vizinho não muda nada de lugar
  assert.deepEqual(janela(5, 7, 1), [5, 6, 7, 8, 9]);
  assert.deepEqual(janela(1, 1, 1), [1, 2, 3, 4, 5]);
  assert.deepEqual(janela(2, 10, 0, 10), [6, 7, 8, 9, 10]);
  assert.deepEqual(janela(2, 1.5, 0, 10), [0, 1, 1.5, 3, 4]); // RIR quebrado continua visível
  assert.deepEqual(janela(2, NaN, 0, 10), [0, 1, 2, 3, 4]);
});
test('comparação com a última vez', () => {
  assert.deepEqual(compararSerie({ kg: '38', reps: 4 }, { kg: 36, reps: 6 }), { kg: 2 });
  assert.deepEqual(compararSerie({ kg: '7,5', reps: 9 }, { kg: 7.5, reps: 10 }), { reps: -1 });
  assert.equal(compararSerie({ kg: 10, reps: 5 }, undefined), null);
});

test('estou mais forte: compara começo e fim do período', () => {
  const h = v => v.map((x, i) => [`2026-0${1 + Math.floor(i / 4)}-${String(1 + (i % 4) * 7).padStart(2, '0')}`, x]);
  assert.equal(evolucaoForca(h([40, 42]), '2026-01-09').estado, 'poucos');
  const s = evolucaoForca(h([40, 41, 42, 43, 44, 45, 46, 44]), '2026-02-23'); // o último dia foi pior, a resposta continua
  assert.equal(s.estado, 'subiu'); assert.equal(s.de, 42); assert.equal(s.para, 46); assert.equal(s.semanas, 7);
  assert.equal(evolucaoForca(h([40, 50, 45, 45, 45]), '2026-02-02').estado, 'parou');
  assert.equal(evolucaoForca(h([50, 48, 46]), '2026-01-16').estado, 'caiu');
  assert.equal(evolucaoForca(h([40, 41, 42]), '2026-09-01').estado, 'antigo');
  assert.equal(evolucaoForca([['s1', 40], ['s2', 41], ['s3', 42]], '2026-01-16').semanas, 0); // sem datas
  assert.deepEqual(respostaForca({ a: h([50, 48, 46]), b: h([40, 41, 42]), c: [] }, '2026-01-16').map(x => x.id), ['b', 'a', 'c']);
});

test('eixo com valores redondos', () => {
  assert.deepEqual(marcas(0, 4), [0, 2, 4]); assert.deepEqual(marcas(0, 12000), [0, 5000, 10000]);
  assert.deepEqual(marcas(38.4, 46.9), [40, 45]); assert.deepEqual(marcas(5.02, 5.58), [5.2, 5.4]);
  assert.ok(marcas(3, 3).length); // série constante
});

test('resumo compara cada exercício com a última vez, sem usar semana leve', () => {
  const s = (exId, kg, ...reps) => reps.map(r => ({ exId, nome: exId, kg, reps: r })), ant = [{ sets: [...s('a', 36, 6, 5, 5), ...s('b', 60, 8, 8), ...s('c', 20, 10)] }, { leve: true, sets: s('a', 30, 6) }];
  const r = compararSessao([...s('a', 38, 5, 4), ...s('b', 60, 9, 8), ...s('c', 20, 10), ...s('d', 10, 10)], ant);
  assert.deepEqual(r.map(x => x.estado), ['subiu', 'subiu', 'igual', 'novo']);
  assert.deepEqual(r[0].dif, { kg: 2 }); assert.deepEqual(r[1].dif, { reps: 1 });
  assert.equal(compararSessao(s('a', 34, 9), ant)[0].estado, 'caiu');
  assert.deepEqual(compararSessao([], ant), []);
});
