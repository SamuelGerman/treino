// Integração da fila com um Apps Script simulado
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = {};
globalThis.localStorage = { getItem: k => k in mem ? mem[k] : null, setItem: (k, v) => { mem[k] = String(v); } };
globalThis.document = { activeElement: null };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
mem.cfg = JSON.stringify({ url: 'http://x/exec', token: 't' });

const ex = (ordem, exId) => ({ ordem, exId, nome: exId, series: 2, exec: 'Boa', sets: [1, 2].map(n => ({ n, kg: 20, reps: '', rir: '', ok: false })) });
const srv = { rede: true, recebido: [], falhar: {}, estado: { sessaoAtiva: false, sessaoId: null, exercicios: [] } };
globalThis.fetch = async (u, o) => {
  const b = JSON.parse(o.body); if (!srv.rede) throw new TypeError('rede');
  let r;
  if (srv.falhar[b.action]) r = { ok: false, erro: srv.falhar[b.action] };
  else {
    if (b.action !== 'estado') srv.recebido.push(b);
    if (b.action === 'carregar') srv.estado = { sessaoAtiva: true, sessaoId: 'S9', plano: b.plano, exercicios: [ex(1, 'b'), ex(2, 'a')] };
    if (b.action === 'serie') Object.assign(srv.estado.exercicios.find(e => e.ordem === b.ordem).sets.find(s => s.n === b.n), { ok: true, kg: b.kg, reps: b.reps, rir: b.rir });
    r = { ok: true, estado: srv.estado };
  }
  const txt = JSON.stringify(r); await new Promise(f => setTimeout(f, 5));
  if (b.action === 'carregar' && srv.cairDepois) { srv.cairDepois = false; throw new TypeError('caiu'); }
  return { json: async () => JSON.parse(txt) };
};
const E = await import('../src/estado.js'), { S } = E;
const espera = async () => { for (let i = 0; i < 60; i++) await new Promise(f => setTimeout(f, 5)); };
const marcar = (ordem, n) => { const s = E.exDe(ordem).sets.find(x => x.n === n); Object.assign(s, { ok: true, kg: '30', reps: '8', rir: '2', sync: 'fila' }); E.enfileirar('serie', { action: 'serie', sid: S.estado.sessaoId, ordem, n, kg: 30, reps: 8, rir: 2 }); };

test('sessão iniciada offline sobe com id e ordem da planilha', async () => {
  S.estado = srv.estado; S.modelos.A = [ex(1, 'a'), ex(2, 'b'), ex(3, 'sumiu')];
  srv.rede = false; E.iniciarOffline('A'); marcar(1, 1); marcar(3, 1); await espera();
  assert.equal(S.fila.length, 3); assert.equal(JSON.parse(mem.fila).length, 3);
  srv.rede = true; srv.cairDepois = true; // planilha abre a sessão, mas a resposta se perde
  await E.drenar(); assert.equal(S.fila.length, 3);
  srv.falhar.carregar = 'Já existe uma sessão ativa.'; await E.drenar();
  assert.equal(S.fila.length, 0); assert.equal(S.estado.sessaoId, 'S9');
  const s = srv.recebido.filter(b => b.action === 'serie'); assert.deepEqual(s.map(x => [x.sid, x.ordem]), [['S9', 2]]);
  assert.equal(E.exDe(2).sets[0].ok, true); assert.equal(S.falhas.length, 1);
  srv.falhar = {}; S.falhas = [];
});
test('série registrada durante a atualização não some nem fica parada', async () => {
  const p = E.atualizar(); marcar(1, 1); await p; await espera();
  assert.equal(E.exDe(1).sets[0].ok, true); assert.equal(S.fila.length, 0); assert.equal(S.sync, 'ok');
});
test('cardio recusado fica guardado', async () => {
  srv.falhar.cardio = 'x'; E.enfileirar('cardio', { action: 'cardio', dados: { duracao: 30 } }); await espera();
  assert.equal(S.falhas.length, 1); assert.equal(JSON.parse(mem.falhas)[0].body.dados.duracao, 30); srv.falhar = {};
});
test('token inválido mantém a fila', async () => {
  srv.falhar.serie = 'nao_autorizado'; marcar(1, 2); await espera();
  assert.equal(S.fila.length, 1); assert.equal(S.sync, 'err');
});
