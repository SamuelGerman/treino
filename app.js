'use strict';
// ===== util =====
const $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
function toast(m, ms) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, ms || 2500); }
const num = v => { const n = Number(String(v).replace(',', '.')); return String(v).trim() === '' || isNaN(n) ? NaN : n; };
const fmt = n => String(Math.round(n * 100) / 100).replace('.', ',');
const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ===== configuração (URL + token) =====
let cfg = ls.get('cfg', null);
(function lerHash() {
  if (!location.hash) return;
  const p = new URLSearchParams(location.hash.slice(1));
  if (p.get('url') && p.get('token')) { cfg = { url: p.get('url'), token: p.get('token') }; ls.set('cfg', cfg); history.replaceState(null, '', location.pathname); }
})();

// ===== estado =====
let estado = ls.get('estado', null);
let fila = ls.get('fila', []);
let aba = 'treino';
const abertos = {};
document.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.ord) abertos[d.dataset.ord] = d.open; }, true);
let enviando = false;
let sincStatus = 'off';
const salvarLocal = () => { ls.set('estado', estado); ls.set('fila', fila); };

function setSync(s) {
  sincStatus = s;
  const e = $('#sync');
  e.className = s === 'ok' ? '' : s;
  e.textContent = s === 'ok' ? '● sincronizado' : s === 'pend' ? '● ' + fila.length + ' na fila' : s === 'err' ? '● erro' : '● offline';
}

// ===== rede =====
async function api(corpo, ms) {
  if (!cfg) throw new Error('sem_config');
  const ctl = new AbortController(); const h = setTimeout(() => ctl.abort(), ms || 30000);
  try {
    const r = await fetch(cfg.url, { method: 'POST', body: JSON.stringify(Object.assign({ token: cfg.token }, corpo)), signal: ctl.signal, redirect: 'follow' });
    const j = await r.json();
    return j;
  } finally { clearTimeout(h); }
}

async function drenar() {
  if (enviando || !cfg) return;
  enviando = true;
  try {
    while (fila.length) {
      const it = fila[0];
      let r;
      try { r = await api(it.body); }
      catch (e) { setSync(navigator.onLine ? 'err' : 'off'); return; }
      if (r.ok) {
        fila.shift();
        if (it.tipo === 'serie') marcarSerie(it.ref, { sync: 'ok' });
        if (r.estado && it.tipo !== 'serie') aplicarEstadoServidor(r.estado);
      } else if (r.erro === 'nao_autorizado') { setSync('err'); toast('Token inválido. Refaça a configuração.'); return; }
      else {
        fila.shift();
        if (it.tipo === 'serie') marcarSerie(it.ref, { sync: 'erro', msg: r.erro });
        toast('Não salvou: ' + r.erro, 5000);
      }
      salvarLocal(); if (!(document.activeElement && document.activeElement.tagName === 'INPUT')) render();
    }
    salvarLocal();
    await atualizar(true);
  } finally { enviando = false; if (!fila.length && sincStatus !== 'err' && sincStatus !== 'off') setSync('ok'); }
}

function aplicarEstadoServidor(e) {
  estado = e; salvarLocal();
}

async function atualizar(silencioso) {
  if (!cfg) return;
  if (fila.length) { return drenar(); }
  try {
    const r = await api({ action: 'estado' }, 25000);
    if (!r.ok) { if (r.erro === 'nao_autorizado') { setSync('err'); toast('Token inválido.'); } return; }
    const novo = r.estado;
    // preserva rascunhos locais (valores digitados e ainda não confirmados)
    if (estado && estado.sessaoId && novo.sessaoId === estado.sessaoId) {
      novo.exercicios.forEach(ex => {
        const antigo = estado.exercicios.find(x => x.ordem === ex.ordem && x.exId === ex.exId);
        if (!antigo) return;
        ex.sets.forEach(s => {
          const o = antigo.sets.find(x => x.n === s.n);
          if (o && !s.ok) { s.tocado = o.tocado; if (String(o.kg) !== '') s.kg = o.kg; s.reps = o.reps !== '' ? o.reps : s.reps; s.rir = o.rir !== '' ? o.rir : s.rir; }
        });
      });
    }
    estado = novo; salvarLocal(); setSync('ok'); if (!silencioso) toast('Atualizado');
    if (!(document.activeElement && document.activeElement.tagName === 'INPUT')) render();
  } catch (e) { setSync(navigator.onLine ? 'err' : 'off'); }
}

function enfileirar(item) { fila.push(item); salvarLocal(); setSync('pend'); drenar(); }

// ===== helpers do treino =====
function exDe(ordem) { return estado && estado.exercicios.find(e => e.ordem === ordem); }
function marcarSerie(ref, patch) {
  const ex = exDe(ref.ordem); if (!ex) return; const s = ex.sets.find(x => x.n === ref.n); if (!s) return;
  Object.assign(s, patch); salvarLocal();
  if (document.activeElement && document.activeElement.tagName === 'INPUT') {
    const bt = document.querySelector('[data-acao="ok"][data-o="' + ref.ordem + '"][data-n="' + ref.n + '"]');
    if (bt) bt.className = 'okb ' + (patch.sync === 'erro' ? 'erro' : 'on');
  } else render();
}
function feitas(ex) { return ex.sets.filter(s => s.ok && !s.extra).length; }

// ===== telas =====
function render() {
  document.querySelectorAll('#abas button').forEach(b => b.classList.toggle('on', b.dataset.aba === aba));
  const t = $('#tela');
  const foco = document.activeElement && document.activeElement.dataset ? { k: document.activeElement.dataset.k } : null;
  if (!cfg) { t.innerHTML = telaConfig(); return; }
  if (aba === 'treino') t.innerHTML = telaTreino();
  else if (aba === 'painel') t.innerHTML = telaPainel();
  else if (aba === 'cardio') t.innerHTML = telaCardio();
  else if (aba === 'medidas') t.innerHTML = telaMedidas();
  else t.innerHTML = telaConfig();
  if (foco && foco.k) { const el = $('[data-k="' + foco.k + '"]'); if (el) el.focus(); }
}

function telaConfig() {
  return `<div class="card"><h2>Conexão com a planilha</h2>
  <div class="mut">Cole a URL do app da planilha e o token (ou abra o link de configuração que o Claude enviou).</div>
  <label class="f">URL do Apps Script (termina em /exec)</label><input class="t" id="c-url" value="${esc(cfg ? cfg.url : '')}" autocapitalize="off" autocomplete="off">
  <label class="f">Token</label><input class="t" id="c-tok" value="${esc(cfg ? cfg.token : '')}" autocapitalize="off" autocomplete="off">
  <button class="grande" data-acao="salvar-cfg">Salvar e testar</button>
  ${cfg ? '<button class="grande sec" data-acao="limpar-cache">Limpar dados locais</button>' : ''}</div>
  <div class="card mut">Fila pendente: ${fila.length} item(ns). Os dados ficam salvos no aparelho e sobem sozinhos quando a conexão voltar.</div>`;
}

function telaTreino() {
  if (!estado) return `<div class="card"><h2>Carregando…</h2><div class="mut">Abra com internet na primeira vez.</div></div>`;
  if (!estado.sessaoAtiva) {
    const hoje = estado.painel && estado.painel.planoHoje;
    const planos = estado.planos || [];
    return `<div class="card"><h2>Hoje: ${esc(hoje || 'sem musculação')}</h2>
      <div class="mut">${esc(estado.painel ? estado.painel.cardioPlanoHoje : '')}</div>
      ${hoje ? `<button class="grande" data-acao="carregar" data-plano="${esc(hoje)}">▶ Começar ${esc(hoje)}</button>` : ''}
    </div>
    <div class="card"><h2>Outro treino</h2><div class="acoes">${planos.map(p => `<button data-acao="carregar" data-plano="${esc(p)}">${esc(p)}</button>`).join('')}</div></div>
    ${estado.painel ? `<div class="card"><div class="streak"><span class="fogo">🔥</span><div><b>${estado.painel.sequencia}</b> dias<div class="mut">${esc(estado.painel.mensagem)}</div></div></div></div>` : ''}`;
  }
  const exs = estado.exercicios;
  const prox = exs.find(e => feitas(e) < e.series);
  const tot = exs.reduce((a, e) => a + e.series, 0), fe = exs.reduce((a, e) => a + Math.min(feitas(e), e.series), 0);
  let h = `<div class="card"><h2>${esc(estado.plano)} <span class="pill">${fe}/${tot} séries</span></h2><div class="barra"><i style="width:${tot ? fe * 100 / tot : 0}%"></i></div></div>`;
  exs.forEach(ex => {
    const f = feitas(ex), aberto = prox && prox.ordem === ex.ordem;
    h += `<details class="card exe" data-ord="${ex.ordem}" ${(abertos[ex.ordem] !== undefined ? abertos[ex.ordem] : aberto) ? 'open' : ''}>
      <summary><div><div class="nome">${esc(ex.titulo || ex.nome)}</div><div class="mut">${esc(ex.prescricao)}</div></div><span class="badge ${f >= ex.series ? 'feito' : ''}">${f}/${ex.series}</span></summary>
      <div class="corpo"><div class="mut">${esc(ex.anterior)}</div><div style="font-weight:600;margin:2px 0 8px">${esc(ex.meta)}</div>
      <div class="linha cab"><span></span><span>Kg</span><span>Reps</span><span>RIR</span><span>OK</span></div>`;
    ex.sets.forEach(s => {
      const k = ex.ordem + '-' + s.n;
      h += `<div class="linha"><span class="n">${s.extra ? '+' : s.n}</span>
        <input data-k="kg${k}" data-f="kg" data-o="${ex.ordem}" data-n="${s.n}" inputmode="decimal" value="${esc(s.kg)}" placeholder="kg">
        <input data-k="re${k}" data-f="reps" data-o="${ex.ordem}" data-n="${s.n}" inputmode="numeric" pattern="[0-9]*" value="${esc(s.reps)}" placeholder="reps">
        <input data-k="ri${k}" data-f="rir" data-o="${ex.ordem}" data-n="${s.n}" inputmode="numeric" pattern="[0-9]*" value="${esc(s.rir)}" placeholder="rir">
        <button class="okb ${s.sync === 'erro' ? 'erro' : s.ok ? (s.sync === 'fila' ? 'fila' : 'on') : ''}" data-acao="ok" data-o="${ex.ordem}" data-n="${s.n}">${s.ok ? '✓' : ''}</button></div>`;
    });
    h += `<div class="acoes"><button class="rest" data-acao="descanso" data-o="${ex.ordem}">⏱ Descanso ${mmss(ex.descanso)}</button>
      <button data-acao="exec" data-o="${ex.ordem}">Execução: ${esc(ex.exec)}</button></div>
      <div class="acoes"><select data-acao-sel="trocar" data-o="${ex.ordem}"><option value="">Trocar exercício…</option>${(estado.catalogo || []).map(n => `<option>${esc(n)}</option>`).join('')}</select></div>
      </div></details>`;
  });
  h += `<button class="grande ok" data-acao="encerrar">Encerrar sessão</button>`;
  return h;
}

function telaPainel() {
  const p = estado && estado.painel;
  if (!p) return `<div class="card">Sem dados ainda.</div>`;
  const pct = Math.max(0, Math.min(100, (p.xp - p.xpInicioNivel) * 100 / Math.max(1, p.xpProximoNivel - p.xpInicioNivel)));
  const ini = new Date(p.inicioSemana + 'T12:00:00');
  const dias = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const cal = p.calendario || {};
  const key = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  let semana = '';
  for (let i = 0; i < 7; i++) {
    const d = new Date(ini); d.setDate(d.getDate() + i); const k = key(d); const f = cal[k] || 0;
    const ag = estado.agenda && estado.agenda[i];
    const futuro = k > p.hoje;
    const emoji = f === 3 ? '✅🏃' : f === 2 ? '✅' : f === 1 ? '🏃' : (ag && /Descanso/.test(ag.musculacao) && !ag.cardio ? '😴' : futuro || k === p.hoje ? '⏳' : '·');
    semana += `<div class="${k === p.hoje ? 'hoje' : ''}"><div>${dias[i]}</div><div class="e">${emoji}</div><div class="mut">${esc(ag ? (ag.musculacao !== 'Descanso' ? ag.musculacao : (ag.cardio || '')) : '')}</div></div>`;
  }
  // calendário: 13 semanas terminando na semana atual (coluna = semana, linha = seg..dom)
  let calH = '';
  const fimSem = new Date(ini); fimSem.setDate(fimSem.getDate() + 6);
  const inicioCal = new Date(fimSem); inicioCal.setDate(inicioCal.getDate() - 13 * 7 + 1);
  for (let i = 0; i < 91; i++) {
    const d = new Date(inicioCal); d.setDate(d.getDate() + i); const k = key(d); const f = cal[k] || 0;
    calH += `<i class="${f ? 'c' + f : ''} ${k > p.hoje ? 'fut' : ''}" title="${k}"></i>`;
  }
  const meta = (a, b) => `<div class="barra"><i style="width:${Math.min(100, b ? a * 100 / b : 0)}%"></i></div>`;
  return `<div class="card"><div class="streak"><span class="fogo">${p.sequenciaViva ? '🔥' : '🧊'}</span><div><b>${p.sequencia}</b> dia${p.sequencia === 1 ? '' : 's'} seguidos<div class="mut">Recorde ${p.recorde} · semanas com meta: ${p.semanasMeta}</div></div></div>
    <div style="margin-top:8px">${esc(p.mensagem)}</div></div>
  <div class="card"><h2>Semana</h2><div class="semana">${semana}</div></div>
  <div class="card"><h2>Metas da semana</h2>
    <div>Treinos de força <b>${p.sessoesSemana}/${p.metaSessoes}</b></div>${meta(p.sessoesSemana, p.metaSessoes)}
    <div>Cardio (min) <b>${p.cardioSemana}/${p.metaCardio}</b></div>${meta(p.cardioSemana, p.metaCardio)}</div>
  <div class="card"><h2>Nível ${p.nivel} · ${esc(p.titulo)}</h2><div class="barra"><i style="width:${pct}%"></i></div><div class="mut">${p.xp} XP · próximo nível em ${p.xpProximoNivel}</div></div>
  <div class="card"><h2>Total</h2><div class="row2"><div><b>${p.sessoesTotal}</b><div class="mut">sessões</div></div><div><b>${p.seriesTotal}</b><div class="mut">séries</div></div>
    <div><b>${fmt(p.volumeTotal / 1000)} t</b><div class="mut">volume levantado</div></div><div><b>${p.prsTotal}</b><div class="mut">recordes (PR)</div></div></div></div>
  <div class="card"><h2>Próximos aumentos de carga</h2><div class="lista">${(p.aumentos && p.aumentos.length) ? p.aumentos.map(a => `<div><span>${esc(a.exercicio)}</span><b>${fmt(a.de)} → ${fmt(a.para)} kg</b></div>`).join('') : '<div class="mut">Nenhum por enquanto.</div>'}</div></div>
  <div class="card"><h2>Consistência (13 semanas)</h2><div class="cal">${calH}</div><div class="mut" style="margin-top:6px">🟩 força · 🟦 cardio · 🟧 os dois</div></div>
  <button class="grande sec" data-acao="atualizar">Atualizar</button>`;
}

let cardioForm = ls.get('cardioForm', { tipo: '', equip: 'Bicicleta ergométrica', duracao: '', fcMedia: '', rpe: '', obs: '', rounds: 8, trab: 30, desc: 90 });
function telaCardio() {
  const pad = estado && estado.cardioHoje ? estado.cardioHoje : {};
  const f = cardioForm; if (!f.tipo) { f.tipo = pad.tipo || 'Zona 2'; if (!f.duracao && pad.duracao) f.duracao = pad.duracao; }
  const eq = ['Bicicleta ergométrica', 'Esteira', 'Caminhada ao ar livre', 'Corrida ao ar livre', 'Elíptico', 'Remo', 'Outro'];
  return `<div class="card"><h2>Registrar cardio</h2><div class="mut">Hoje: ${esc(pad.texto || '—')}</div>
    <label class="f">Tipo</label><select class="t" data-cf="tipo">${['Zona 2', 'HIIT', 'Outro'].map(x => `<option ${f.tipo === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
    <label class="f">Equipamento</label><select class="t" data-cf="equip">${eq.map(x => `<option ${f.equip === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
    <div class="row2"><div><label class="f">Duração (min)</label><input class="t" inputmode="numeric" data-cf="duracao" value="${esc(f.duracao)}"></div>
    <div><label class="f">FC média</label><input class="t" inputmode="numeric" data-cf="fcMedia" value="${esc(f.fcMedia)}"></div></div>
    <div class="row2"><div><label class="f">RPE (1–10)</label><input class="t" inputmode="numeric" data-cf="rpe" value="${esc(f.rpe)}"></div>
    <div><label class="f">Observação</label><input class="t" data-cf="obs" value="${esc(f.obs)}"></div></div>
    ${f.tipo === 'HIIT' ? `<label class="f">Intervalos (rodadas × trabalho s / descanso s)</label><div class="row2" style="grid-template-columns:1fr 1fr 1fr">
      <input class="t" inputmode="numeric" data-cf="rounds" value="${esc(f.rounds)}"><input class="t" inputmode="numeric" data-cf="trab" value="${esc(f.trab)}"><input class="t" inputmode="numeric" data-cf="desc" value="${esc(f.desc)}"></div>` : ''}
    ${f.tipo === 'HIIT' ? '<button class="grande sec" data-acao="hiit">▶ HIIT guiado (aquecimento + intervalos)</button>' : ''}
    <button class="grande" data-acao="salvar-cardio">Salvar cardio</button></div>`;
}

let medForm = ls.get('medForm', {});
const MED = [['peso', 'Peso (kg)'], ['gordura', '% gordura'], ['peito', 'Peito (cm)'], ['cintura', 'Cintura (cm)'], ['quadril', 'Quadril (cm)'], ['bracoD', 'Braço D (cm)'], ['bracoE', 'Braço E (cm)'], ['coxaD', 'Coxa D (cm)'], ['coxaE', 'Coxa E (cm)'], ['panturrilha', 'Panturrilha (cm)'], ['fcRepouso', 'FC repouso']];
function telaMedidas() {
  return `<div class="card"><h2>Medidas corporais</h2><div class="mut">Preencha só o que medir hoje.</div><div class="row2">${MED.map(m => `<div><label class="f">${m[1]}</label><input class="t" inputmode="decimal" data-mf="${m[0]}" value="${esc(medForm[m[0]] || '')}"></div>`).join('')}</div>
  <label class="f">Observação</label><input class="t" data-mf="obs" value="${esc(medForm.obs || '')}"><button class="grande" data-acao="salvar-med">Salvar medidas</button></div>`;
}

// ===== timer de descanso (inicia só quando o usuário toca) =====
let timer = null;
function iniciarTimer(seg, nome) {
  pararTimer(true);
  timer = { fim: Date.now() + seg * 1000, total: seg, nome, avisado: false };
  $('#t-nome').textContent = nome; $('#timer').hidden = false; $('#timer').classList.remove('fim');
  tick(); timer.h = setInterval(tick, 250);
  try { audioCtx(); } catch (e) {}
}
function iniciarHiit(rounds, trab, desc) {
  const fases = [{ nome: 'Aquecimento', seg: 300 }];
  for (let i = 1; i <= rounds; i++) { fases.push({ nome: '🔥 TRABALHO ' + i + '/' + rounds, seg: trab }); if (i < rounds) fases.push({ nome: '😮‍💨 Descanso ' + i + '/' + rounds, seg: desc }); }
  fases.push({ nome: 'Desaquecimento', seg: 180 });
  pararTimer(true); timer = { fases, idx: 0 }; fase(0);
  timer.h = setInterval(tick, 250); try { audioCtx(); } catch (e) {}
}
function fase(i) {
  const f = timer.fases[i]; timer.idx = i; timer.fim = Date.now() + f.seg * 1000; timer.total = f.seg; timer.avisado = false;
  $('#t-nome').textContent = f.nome; $('#timer').hidden = false; $('#timer').classList.remove('fim');
}
function pararTimer(mudo) { if (timer) { clearInterval(timer.h); timer = null; } $('#timer').hidden = true; $('#timer').classList.remove('fim'); }
function tick() {
  if (!timer) return;
  const resta = (timer.fim - Date.now()) / 1000;
  if (resta > 0) { $('#t-tempo').textContent = mmss(Math.ceil(resta)); $('#t-barra i').style.width = Math.max(0, resta * 100 / timer.total) + '%'; return; }
  if (timer.fases && timer.idx < timer.fases.length - 1) { beepCurto(); fase(timer.idx + 1); return tick(); }
  $('#t-tempo').textContent = '0:00'; $('#t-barra i').style.width = '0%'; $('#timer').classList.add('fim');
  if (!timer.avisado) { timer.avisado = true; alarme(); setTimeout(() => pararTimer(), 15000); }
}
function beepCurto() { try { if (navigator.vibrate) navigator.vibrate([250, 100, 250]); const c = audioCtx(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 1100; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(0.25, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.3); o.start(); o.stop(c.currentTime + 0.32); } catch (e) {} }
let _ac;
function audioCtx() { if (!_ac) _ac = new (window.AudioContext || window.webkitAudioContext)(); if (_ac.state === 'suspended') _ac.resume(); return _ac; }
function alarme() {
  try { if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 600]); } catch (e) {}
  try {
    const c = audioCtx();
    [0, 0.25, 0.5].forEach(t => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(0.25, c.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t + 0.2); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.22); });
  } catch (e) {}
}

// ===== tela sempre ligada durante o treino =====
let wake = null;
async function manterTela() {
  try {
    if (estado && estado.sessaoAtiva && 'wakeLock' in navigator && document.visibilityState === 'visible' && !wake) {
      wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; });
    }
  } catch (e) { wake = null; }
}

// ===== ações =====
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.mf) { medForm[t.dataset.mf] = t.value; ls.set('medForm', medForm); return; }
  if (t.dataset.f) {
    const ex = exDe(Number(t.dataset.o)); const s = ex && ex.sets.find(x => x.n === Number(t.dataset.n));
    if (s) { s[t.dataset.f] = t.value; if (t.dataset.f === 'kg') s.tocado = true; salvarLocal(); }
  } else if (t.dataset.cf) { cardioForm[t.dataset.cf] = t.value; ls.set('cardioForm', cardioForm); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.cf === 'tipo') { render(); }
  if (t.dataset.acaoSel === 'trocar' && t.value) {
    const ex = exDe(Number(t.dataset.o)); if (!ex) return;
    if (feitas(ex) || ex.sets.some(s => s.ok)) { toast('Já há séries registradas neste exercício.'); t.value = ''; return; }
    enfileirar({ id: uid(), tipo: 'trocar', body: { action: 'trocar', sid: estado.sessaoId, ordem: ex.ordem, nome: t.value } });
    toast('Trocando…');
  }
});
document.addEventListener('click', async e => {
  const ab = e.target.closest('#abas button'); if (ab) { aba = ab.dataset.aba; render(); if (aba === 'painel') atualizar(true); return; }
  const b = e.target.closest('[data-acao]'); if (!b) return;
  const a = b.dataset.acao;
  if (a === 'salvar-cfg') {
    const url = $('#c-url').value.trim(), token = $('#c-tok').value.trim();
    cfg = { url, token }; ls.set('cfg', cfg);
    try { const r = await api({ action: 'ping' }, 20000); if (r.ok) { toast('Conectado ✓'); aba = 'treino'; await atualizar(true); } else toast('Recusado: ' + (r.erro || '?'), 4000); }
    catch (er) { toast('Não consegui conectar. Confira a URL.', 4000); }
    render();
  } else if (a === 'limpar-cache') {
    if (fila.length && !confirm('Há ' + fila.length + ' item(ns) não enviados. Apagar mesmo assim?')) return;
    fila = []; estado = null; salvarLocal(); render(); atualizar();
  } else if (a === 'atualizar') { atualizar(); }
  else if (a === 'carregar') {
    b.disabled = true; b.textContent = 'Carregando…';
    try {
      const r = await api({ action: 'carregar', plano: b.dataset.plano }, 60000);
      if (r.ok) { aplicarEstadoServidor(r.estado); aba = 'treino'; setSync('ok'); manterTela(); } else toast(r.erro || 'Não carregou', 5000);
    } catch (er) { toast('Sem conexão. Para começar o treino é preciso internet.', 4000); }
    render();
  } else if (a === 'ok') {
    const ex = exDe(Number(b.dataset.o)); const s = ex && ex.sets.find(x => x.n === Number(b.dataset.n)); if (!s) return;
    if (s.ok) { // desmarcar = apenas liberar edição local; correção é reenviada ao marcar de novo
      s.ok = false; s.sync = ''; salvarLocal(); render(); return;
    }
    const kg = num(s.kg), reps = num(s.reps), rir = num(s.rir);
    if (isNaN(kg) || kg < 0) return toast('Informe a carga (0 para peso corporal).');
    if (isNaN(reps) || reps < 1 || Math.floor(reps) !== reps) return toast('Informe as repetições.');
    if (isNaN(rir) || rir < 0 || rir > 10) return toast('Informe o RIR (0 a 10).');
    s.ok = true; s.sync = 'fila'; salvarLocal();
    // pré-preenche a próxima série com a mesma carga
    const prox = ex.sets.find(x => x.n === s.n + 1); if (prox && !prox.ok && !prox.tocado) prox.kg = s.kg;
    enfileirar({ id: uid(), tipo: 'serie', ref: { ordem: ex.ordem, n: s.n }, body: { action: 'serie', sid: estado.sessaoId, ordem: ex.ordem, n: s.n, kg, reps, rir, exec: ex.exec } });
    if (navigator.vibrate) navigator.vibrate(40);
    render();
    toast('Série salva. Toque em ⏱ quando for descansar.', 2200);
  } else if (a === 'descanso') {
    const ex = exDe(Number(b.dataset.o)); iniciarTimer(ex ? ex.descanso : 90, ex ? ex.nome : 'Descanso');
  } else if (a === 'exec') {
    const ex = exDe(Number(b.dataset.o)); ex.exec = ex.exec === 'Boa' ? 'Inadequada' : 'Boa'; salvarLocal(); render();
    enfileirar({ id: uid(), tipo: 'exec', body: { action: 'execucao', sid: estado.sessaoId, ordem: ex.ordem, exec: ex.exec } });
  } else if (a === 'encerrar') {
    const pend = fila.length;
    if (!confirm('Encerrar a sessão' + (pend ? ' (há ' + pend + ' item(ns) na fila, serão enviados antes)' : '') + '?')) return;
    pararTimer(); enfileirar({ id: uid(), tipo: 'encerrar', body: { action: 'encerrar', sid: estado.sessaoId } });
    toast('Encerrando…');
  } else if (a === 'hiit') {
    const f = cardioForm; iniciarHiit(Math.min(12, Math.max(1, num(f.rounds) || 8)), num(f.trab) || 30, num(f.desc) || 90);
  } else if (a === 'salvar-med') {
    const d = {}; MED.forEach(m => { const n = num(medForm[m[0]] || ''); if (!isNaN(n)) d[m[0]] = n; });
    if (!Object.keys(d).length) return toast('Preencha pelo menos uma medida.');
    d.obs = medForm.obs || ''; d.data = estado ? estado.hoje : undefined;
    enfileirar({ id: uid(), tipo: 'medidas', body: { action: 'medidas', cid: uid(), dados: d } });
    medForm = {}; ls.set('medForm', medForm); toast('Medidas enviadas ✓'); render();
  } else if (a === 'salvar-cardio') {
    const f = cardioForm; const dur = num(f.duracao);
    if (isNaN(dur) || dur <= 0) return toast('Informe a duração em minutos.');
    const dados = { data: estado ? estado.hoje : undefined, tipo: f.tipo, equip: f.equip, duracao: dur, obs: f.obs };
    if (!isNaN(num(f.fcMedia))) dados.fcMedia = num(f.fcMedia);
    if (!isNaN(num(f.rpe))) dados.rpe = num(f.rpe);
    if (f.tipo === 'HIIT') { const n = Math.min(12, Math.max(0, num(f.rounds) || 0)); dados.intervalos = []; for (let i = 0; i < n; i++) dados.intervalos.push({ trabalho: num(f.trab) || 30, descanso: i === n - 1 ? '' : (num(f.desc) || 90) }); }
    enfileirar({ id: uid(), tipo: 'cardio', body: { action: 'cardio', cid: uid(), dados } });
    cardioForm = Object.assign({}, cardioForm, { duracao: '', fcMedia: '', rpe: '', obs: '' }); ls.set('cardioForm', cardioForm);
    toast('Cardio enviado ✓'); aba = 'painel'; render();
  }
});
$('#t-parar').addEventListener('click', () => { if (timer && timer.fases && timer.idx < timer.fases.length - 1) { fase(timer.idx + 1); tick(); } else pararTimer(); });
document.querySelectorAll('.t-btns [data-t]').forEach(b => b.addEventListener('click', () => { if (timer) { timer.fim += Number(b.dataset.t) * 1000; timer.total += Math.max(0, Number(b.dataset.t)); timer.avisado = false; $('#timer').classList.remove('fim'); tick(); } }));

window.addEventListener('online', () => { setSync(fila.length ? 'pend' : 'ok'); drenar(); atualizar(true); });
window.addEventListener('offline', () => setSync('off'));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { manterTela(); tick(); drenar(); if (!fila.length) atualizar(true); } });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
setSync(navigator.onLine ? (fila.length ? 'pend' : 'ok') : 'off');
if (!cfg) aba = 'config';
render(); manterTela();
if (cfg) { fila.length ? drenar() : atualizar(true); }
setInterval(() => { if (document.visibilityState === 'visible' && cfg && !fila.length && aba === 'painel') atualizar(true); }, 120000);
