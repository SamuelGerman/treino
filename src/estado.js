// Estado, armazenamento local e fila de sincronização.
// Contrato com o Apps Script (POST JSON com token): ping, estado, carregar, serie, trocar, execucao, encerrar, medidas, cardio.
// Chaves de localStorage anteriores à v4 (não renomear): cfg, estado, fila, badges, snap, cardioForm, medForm.
import { mesclarEstado, religar } from './dominio.js';

export const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
};
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const S = {
  cfg: ls.get('cfg', null),
  estado: ls.get('estado', null),
  fila: ls.get('fila', []),
  falhas: ls.get('falhas', []),       // cardio/medidas recusados pelo servidor
  modelos: ls.get('modelos', {}),     // plano -> exercícios, para iniciar sem internet
  cron: ls.get('cron', {}),           // sessão atual: início local, pausas e ordem dos exercícios
  nomes: ls.get('nomes', {}),         // exId -> nome, aprendido das sessões carregadas
  sync: 'off'
};

// app.js preenche; evita dependência circular com a interface
// local: responde no lugar do Apps Script quando não há planilha conectada (src/local.js)
export const ui = { render() {}, sync() {}, toast() {}, local: null };
const digitando = () => { const e = document.activeElement; return e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) && !/^(radio|checkbox|file)$/.test(e.type); };
const renderSeLivre = () => { if (!digitando()) ui.render(); };

export function salvar() {
  const ok = [ls.set('estado', S.estado), ls.set('fila', S.fila), ls.set('falhas', S.falhas)].every(Boolean);
  if (!ok) ui.toast('Armazenamento do aparelho cheio: não feche o app antes de sincronizar.', 6000);
}
export function setSync(s) { S.sync = s; ui.sync(); }
const falhaDeRede = () => setSync(navigator.onLine ? 'err' : 'off');

export async function api(corpo, ms, cfg = S.cfg) {
  if (!cfg) { if (ui.local) return ui.local(corpo); throw new Error('sem_config'); }
  const ctl = new AbortController(), h = setTimeout(() => ctl.abort(), ms || 30000);
  try {
    const r = await fetch(cfg.url, { method: 'POST', body: JSON.stringify({ token: cfg.token, ...corpo }), signal: ctl.signal, redirect: 'follow' });
    return await r.json();
  } finally { clearTimeout(h); }
}

export function aplicar(novo) {
  S.estado = mesclarEstado(S.estado, novo, S.fila);
  (novo.exercicios || []).forEach(e => { if (e.exId != null) S.nomes[e.exId] = e.nome; });
  ls.set('nomes', S.nomes);
  if (S.cfg && novo.sessaoAtiva && novo.plano && novo.exercicios.length) {
    // exercício trocado só hoje não muda a ficha guardada
    const subs = S.cron.sid === novo.sessaoId && S.cron.subs || {}, antes = S.modelos[novo.plano] || [];
    S.modelos[novo.plano] = novo.exercicios.map(e => subs[e.ordem] && !subs[e.ordem].local && antes.find(x => x.ordem === e.ordem) || ({ ...e, sets: e.sets.map(s => ({ n: s.n, extra: s.extra, kg: s.kg, reps: '', rir: '', ok: false })) }));
    ls.set('modelos', S.modelos);
  }
  salvar();
}

export const exDe = ordem => S.estado && (S.estado.exercicios || []).find(e => e.ordem === ordem);
function marcarSerie(it, patch) {
  if (!S.estado || S.estado.sessaoId !== it.body.sid) return;
  const ex = exDe(it.body.ordem), s = ex && ex.sets.find(x => x.n === it.body.n);
  if (s && !s.editando) Object.assign(s, patch);
}

export function cron() {
  const sid = S.estado && S.estado.sessaoId;
  if (S.cron.sid !== sid) S.cron = { sid, pausado: 0, desde: 0 };
  return S.cron;
}
export const salvarCron = () => ls.set('cron', S.cron);

export function iniciarOffline(plano) {
  const sid = 'local-' + uid();
  S.estado = { ...S.estado, sessaoAtiva: true, sessaoId: sid, plano, inicio: Date.now(), prsSessao: [], exercicios: structuredClone(S.modelos[plano]) };
  S.cron = { sid, inicio: Date.now(), pausado: 0, desde: 0 }; salvarCron();
  invalidar(); S.fila.push({ id: uid(), tipo: 'carregar', prov: sid, body: { action: 'carregar', plano } }); salvar(); setSync('pend');
}
// Abre na planilha a sessão que começou sem internet. false = tentar de novo depois.
async function abrirProvisoria(it, r) {
  if (!r.ok) { // pode já ter sido aberta por uma tentativa que caiu no meio
    const e = await api({ action: 'estado' });
    if (!(e.ok && e.estado.sessaoAtiva && e.estado.plano === it.body.plano)) { setSync('err'); ui.toast('A planilha não abriu a sessão: ' + (r.erro || 'erro') + '. Os registros continuam na fila.', 6000); return false; }
    r = e;
  }
  const x = religar(S.estado, r.estado, S.fila.filter(i => i !== it), it.prov);
  S.fila = x.fila;
  x.orfaos.forEach(o => S.falhas.push({ ...o, erro: 'O exercício não está mais na ficha' }));
  if (S.cron.sid === it.prov) { S.cron.sid = r.estado.sessaoId; delete S.cron.ordem; salvarCron(); }
  aplicar(r.estado); return true;
}

let versao = 0; // muda a cada ação do usuário; respostas de "estado" pedidas antes disso são descartadas
export function invalidar() { versao++; }

async function puxar() {
  const v = versao;
  let r;
  try { r = await api({ action: 'estado' }, 25000); } catch { falhaDeRede(); return false; }
  if (!r.ok) { setSync('err'); if (r.erro === 'nao_autorizado') ui.toast('Token inválido. Refaça a conexão em Perfil.'); return false; }
  if (v !== versao) return true;
  aplicar(r.estado); setSync('ok'); renderSeLivre();
  return true;
}

let enviando = false;
export async function drenar() {
  if (enviando) return;
  enviando = true;
  try {
    do {
      while (S.fila.length) {
        const it = S.fila[0];
        let r;
        try { r = await api(it.body); } catch { falhaDeRede(); return; }
        if (r.erro === 'nao_autorizado') { setSync('err'); ui.toast('Token inválido. Refaça a conexão em Perfil.'); return; }
        if (S.fila[0] !== it) continue; // fila limpa pelo usuário durante o envio
        if (it.tipo === 'carregar') {
          try { if (!await abrirProvisoria(it, r)) return; } catch { falhaDeRede(); return; }
          setSync(S.fila.length ? 'pend' : 'ok'); renderSeLivre(); continue;
        }
        S.fila.shift();
        if (r.ok) {
          if (it.tipo === 'serie') marcarSerie(it, { sync: 'ok' });
          else if (r.estado) aplicar(r.estado);
        } else {
          if (it.tipo === 'serie') marcarSerie(it, { ok: false, sync: 'erro', msg: r.erro });
          else if (it.tipo === 'cardio' || it.tipo === 'medidas') S.falhas.push({ ...it, erro: r.erro });
          ui.toast('Não salvou: ' + (r.erro || 'erro desconhecido'), 5000);
        }
        salvar(); setSync(S.fila.length ? 'pend' : 'ok'); renderSeLivre();
      }
      if (!await puxar()) return;
    } while (S.fila.length);
  } finally { enviando = false; }
}

export function enfileirar(tipo, body) {
  invalidar(); S.fila.push({ id: uid(), tipo, body }); salvar(); setSync('pend'); drenar();
}
export async function atualizar() {
  if (S.fila.length) { await drenar(); return !S.fila.length; }
  return puxar();
}
