// Sessão completa sem planilha: mesmo contrato do Apps Script, com IndexedDB simulado
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = {}, kv = {}; let cheio = false;
globalThis.localStorage = { getItem: k => k in mem ? mem[k] : null, setItem: (k, v) => { mem[k] = String(v); } };
const no = () => ({ classList: { add() {}, remove() {} }, append() {} });
globalThis.document = { activeElement: null, addEventListener() {}, querySelector: no, createElement: no };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true });
const pedido = v => { const r = {}; queueMicrotask(() => r.onsuccess && r.onsuccess()); r.result = v; return r; };
globalThis.indexedDB = { open: () => pedido({ transaction() {
  const tx = {}; setTimeout(() => cheio ? tx.onabort && tx.onabort() : tx.oncomplete && tx.oncomplete());
  return { objectStore: () => ({ transaction: tx, get: k => pedido(kv[k]), put: (v, k) => { if (!cheio) kv[k] = structuredClone(v); }, delete: k => delete kv[k] }) };
} }) };
globalThis.fetch = () => { throw new Error('não deveria usar a rede'); };

const E = await import('../src/estado.js'), { S, ui } = E, { D, abrir } = await import('../src/dados.js');
const L = await import('../src/local.js'), { cron } = E, { trocar } = await import('../src/telas/troca.js'), T = await import('../src/telas/troca.js');
ui.local = L.responder; await abrir();
const espera = () => new Promise(f => setTimeout(f, 60));
const item = (nome, series) => ({ nome, series, repsMin: 8, repsMax: 12, rirMin: 1, rirMax: 2, descanso: 60, incr: 2.5 });
const marcar = async (ordem, n, kg, reps = 12) => { Object.assign(E.exDe(ordem).sets.find(x => x.n === n), { kg: String(kg), reps: String(reps), rir: '2', ok: true }); E.enfileirar('serie', { action: 'serie', sid: S.estado.sessaoId, ordem, n }); await espera(); };
const abrirSessao = async () => { const r = await E.api({ action: 'carregar', plano: 'A' }); assert.equal(r.ok, true, r.erro); E.aplicar(r.estado); S.cron = {}; cron(); };
const encerrar = async () => { E.enfileirar('encerrar', { action: 'encerrar', sid: S.estado.sessaoId, obs: 'ok' }); await espera(); };

test('começa do zero, sem URL nem token', async () => {
  assert.equal(await E.atualizar(), true); assert.equal(S.estado.painel.xp, 0); assert.equal(S.estado.agenda.length, 7); assert.deepEqual(S.estado.planos, []);
  assert.equal((await E.api({ action: 'carregar', plano: 'A' })).ok, false);
});
test('séries além da ficha e recorde entram no histórico', async () => {
  D.planos = [{ id: 'p', nome: 'A', itens: [item('Remada Curvada', 2), item('Rosca Scott', 1)], versoes: [] }];
  await abrirSessao(); assert.equal(S.estado.exercicios[0].exId, 'EX029');
  await marcar(1, 1, 40); await marcar(1, 2, 45); assert.deepEqual(S.estado.prsSessao, ['Remada Curvada']);
  await marcar(1, 3, 45, 10); await marcar(1, 4, 45, 9); assert.equal(E.exDe(1).sets.length, 5);
  E.enfileirar('encerrar', { action: 'encerrar', sid: S.estado.sessaoId }); await Promise.resolve();
  assert.equal(L.estadoLocal().painel.seriesTotal, 0, 'a tela redesenhada durante a gravação ainda não soma a sessão'); await espera();
  assert.equal(S.estado.sessaoAtiva, false); assert.equal(kv.sessoes[0].series, 4); assert.equal(kv.sessoes[0].vol, 480 + 540 + 450 + 405);
  assert.equal(S.estado.painel.xp, 4 * 10 + 100 + 50); assert.equal(S.estado.hist.EX029.length, 1);
});
test('próxima sessão traz a última carga', async () => {
  D.sessoes[0].sets = D.sessoes[0].sets.slice(0, 2).map(x => ({ ...x, kg: 40 }));
  await abrirSessao(); assert.equal(E.exDe(1).sets[0].kg, 42.5); assert.match(E.exDe(1).anterior, /^Anterior: 40 kg · 12\/12 · RIR 2\/2$/);
});
test('troca no meio da sessão vira exercício normal', async () => {
  await marcar(1, 1, 40); T.t.nome = 'Remada Baixa Na Polia';
  const o = trocar(E.exDe(1)); assert.equal(o, 3); assert.deepEqual(S.estado.exercicios.map(e => [e.exId, e.series]), [['EX029', 1], ['EX021', 1], ['EX024', 1]]);
  await marcar(3, 1, 30); T.t.nome = ''; T.t.outro = 'Rosca 21';
  assert.equal(trocar(E.exDe(2)), 2); assert.equal(E.exDe(2).exId, 'livre:rosca 21'); await marcar(2, 1, 10);
  cheio = true; await encerrar(); assert.equal(S.estado.sessaoAtiva, true, 'sem gravar, a sessão não fecha'); assert.equal(D.sessoes.length, 1);
  cheio = false; await encerrar(); assert.equal(S.estado.sessaoAtiva, false);
  assert.deepEqual(kv.sessoes[1].sets.map(x => [x.exId, x.noLugarDe]), [['EX029', undefined], ['EX021', 'Remada Curvada'], ['livre:rosca 21', 'Rosca Scott']]);
  assert.ok(S.estado.hist.EX021);
});
test('renomear a ficha acompanha na agenda', () => {
  L.mudarAgenda(0, 'musculacao', 'A'); L.renomearNaAgenda('A', 'B'); assert.equal(L.agendaLocal()[0].musculacao, 'B');
  L.mudarAgenda(0, 'cardio', ' '); assert.equal(L.agendaLocal()[0].cardio, '-');
});
