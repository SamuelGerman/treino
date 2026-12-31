import { S, ui, ls, api, salvar as salvarEstado, aplicar, setSync, enfileirar, atualizar, invalidar, exDe, cron, salvarCron, iniciarOffline, uid } from './estado.js';
import { D, abrir, guardar, remover } from './dados.js';
import { prefs, perfil, salvarPrefs, salvarPerfil, aplicarTema, un, paraKg, deKg } from './prefs.js';
import { $, esc, toast, vibrar, confirmar, confete, sub } from './ui.js';
import { num, fmt, plural, validarSerie, CONQUISTAS, compararSessao } from './dominio.js';
import { comecar, parar, tick, ligarNotificacao } from './timer.js';
import { digitar } from './rascunho.js';
import { telaInicio, docaInicio, amanha } from './telas/inicio.js';
import { telaTreino, docaTreino, FOLHAS, foco, bib, emOrdem, minutos, passoKg, coachAgora, valores, textoSerie } from './telas/treino.js';
import { telaEvolucao, filtro } from './telas/evolucao.js';
import { telaCardio, form, hoje, calculo, acoes as acCardio } from './telas/cardio.js';
import { telaPerfil, med, MED } from './telas/perfil.js';
import { mudarEstrategia, ver, acoes as acCoach } from './telas/coach.js';
import { livre, mudarDia, aoDesfazer, acoes as acSemana } from './telas/semana.js';
import { t as troca, trocar, destrocar, obsTrocas } from './telas/troca.js';
import { acoes as acPrograma } from './telas/programa.js';
import { mudarForm, mudarDiaForm, marcar, avisar, acoes as acLembretes } from './telas/lembretes.js';
import { alvoSeries, pronto, semanaLeve, grupo, todas, feitasHoje, registros } from './plano.js';
import { versaoCurta } from './coach.js';
import { fc, carregarFotos, novaFoto, acoes as acCorpo } from './telas/corpo.js';
import { acoes as acSaude } from './telas/saude.js';
import { importar, acoes as acAjustes } from './telas/ajustes.js';
import { responder, estadoLocal, mudarAgenda } from './local.js';
import { editarPlano, adicionarEx, acoes as acPlano } from './telas/planejador.js';

// séries de um exercício trocado ficam no cron, não no estado da planilha
const salvar = () => { salvarEstado(); salvarCron(); };
const TELAS = { inicio: telaInicio, treino: telaTreino, evolucao: telaEvolucao, cardio: telaCardio, perfil: telaPerfil };
const abertos = {};
let aba = 'inicio', sidFoco = null, folha = null;
const DOCAS = { inicio: docaInicio, treino: docaTreino };

// Folha por cima da tela. Não é <dialog> modal: o aviso de fim do descanso precisa aparecer na frente dela.
let voltar = null;
function desenharFolha() {
  const f = $('#folha'), html = folha && aba === 'treino' && S.estado && S.estado.sessaoAtiva && S.estado.exercicios.length ? FOLHAS[folha]() : '', antes = !f.hidden;
  if (!html) folha = null; else voltar = folha;
  $('#folha-corpo').innerHTML = html; f.hidden = $('#veu').hidden = !html;
  ['#topo', '#tela', '#doca', '#abas'].forEach(s => { $(s).inert = !!html; });
  if (html && !antes) { f.scrollTop = 0; f.focus(); }
  if (!html && antes) { const b = $(`[data-k="f-${voltar}"]`); if (b) b.focus({ preventScroll: true }); }
}
function desenharTopo(sessao) {
  const c = sessao && cron();
  $('#titulo').innerHTML = sessao ? `${esc(S.estado.plano)}<span>, ${c.desde ? 'em pausa' : `<i id="clk">${minutos()}</i> min`}</span>` : 'Training OS';
  $('#pausa').hidden = !sessao; $('#pausa').textContent = c && c.desde ? 'Retomar' : 'Pausar'; $('#topo').classList.toggle('sessao', !!sessao);
}

function render() {
  if (!S.cfg) { S.estado = estadoLocal(); ui.sync(); }
  document.querySelectorAll('#abas button').forEach(b => b === $(`#abas [data-aba="${aba}"]`) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const sid = S.estado && S.estado.sessaoAtiva ? S.estado.sessaoId : null;
  if (sid !== sidFoco) { sidFoco = sid; foco.ord = foco.n = foco.ult = null; }
  const k = document.activeElement && document.activeElement.dataset.k;
  $('#tela').innerHTML = S.estado || aba === 'perfil' ? TELAS[aba]() : '<div class="esq alto"></div><div class="esq"></div><div class="esq"></div><p class="mut centro">Na primeira vez é preciso internet.</p>';
  const doca = S.estado && DOCAS[aba] ? DOCAS[aba]() : ''; $('#doca').innerHTML = doca; $('#doca').hidden = !doca;
  desenharTopo(aba === 'treino' && sid); desenharFolha();
  document.querySelectorAll('details[data-d]').forEach(d => { d.open = !!abertos[d.dataset.d]; });
  if (k) { const el = $(`[data-k="${k}"]`); if (el) el.focus(); }
  const sel = $('.sub [aria-pressed=true]'); if (sel) sel.parentNode.scrollLeft = sel.offsetLeft - sel.parentNode.clientWidth / 2 + sel.offsetWidth / 2;
  if (aba === 'perfil' && sub.perfil === 'corpo') carregarFotos();
  verificar();
}
new ResizeObserver(() => document.documentElement.style.setProperty('--rodape', $('#rodape').offsetHeight + 'px')).observe($('#rodape'));
function ir(a) { aba = a; render(); scrollTo(0, 0); }
Object.assign(ui, {
  render, toast, local: responder,
  sync() {
    const e = $('#sync'); if (!S.cfg) { e.className = 'ok'; e.textContent = 'No aparelho'; return; }
    e.className = S.sync;
    e.textContent = { ok: 'Sincronizado', pend: S.fila.length + ' na fila', err: 'Erro ao sincronizar', off: 'Offline' }[S.sync];
  }
});
document.addEventListener('toggle', e => { if (e.target.dataset && e.target.dataset.d) abertos[e.target.dataset.d] = e.target.open; }, true);

// ===== conquistas e resumo da sessão =====
function verificar() {
  const e = S.estado, p = e && e.painel; if (!p) return;
  const ids = CONQUISTAS.filter(c => c[2](p)).map(c => c[1]), antes = ls.get('badges', null);
  if (!antes) ls.set('badges', ids);
  else {
    const novas = ids.filter(x => !antes.includes(x));
    if (novas.length) { ls.set('badges', antes.concat(novas)); toast('Nova conquista: ' + novas[0] + (novas.length > 1 ? ` e mais ${novas.length - 1}` : ''), 5000); confete(40); vibrar([80, 60, 80, 60, 200]); }
  }
  const snap = ls.get('snap', null);
  if (e.sessaoAtiva) {
    const sets = registros(e.exercicios), t = { series: sets.length, vol: sets.reduce((a, x) => a + x.kg * x.reps, 0) };
    ls.set('snap', { sid: e.sessaoId, plano: e.plano, inicio: e.inicio, series: t.series, vol: t.vol, xp: p.xp, prs: p.prsTotal, nivel: p.nivel, prsNomes: e.prsSessao || [], fim: 0, data: p.hoje, min: minutos() || 1, obs: [cron().obs, obsTrocas()].filter(Boolean).join(' '), leve: semanaLeve(),
      sets });
  } else if (snap && !snap.mostrado) {
    ls.set('snap', { ...snap, mostrado: true });
    if (snap.series > 0) resumo(snap, p);
  }
}
function resumo(s, p) {
  const dur = s.min || (s.inicio ? Math.max(1, Math.round((Date.now() - s.inicio) / 60000)) : 0), prs = Math.max(0, p.prsTotal - s.prs);
  if (S.cfg) guardar('sessoes', { id: s.sid, data: s.data || p.hoje, plano: s.plano, series: s.series, vol: s.vol, min: dur, sets: s.sets || [], obs: s.obs || '', ...(s.leve ? { leve: true } : {}) });
  const d = document.createElement('dialog'); d.className = 'modal resumo';
  const l = s.leve ? [] : compararSessao(s.sets, D.sessoes.filter(x => x.id !== s.sid)), com = l.filter(x => x.antes), sobe = com.filter(x => x.estado === 'subiu').length;
  const dif = x => x.estado === 'novo' ? 'primeira vez' : x.estado === 'igual' ? 'igual' : `${x.estado === 'subiu' ? '+' : '−'}${x.dif.kg ? fmt(deKg(Math.abs(x.dif.kg))) + ' ' + un() : plural(Math.abs(x.dif.reps), 'rep', 'reps')}`;
  d.innerHTML = `<form method="dialog"><h2>${s.leve ? 'Semana leve cumprida' : !com.length ? 'Treino registrado' : sobe ? `Você subiu em ${sobe} de ${plural(com.length, 'exercício', 'exercícios')}` : 'Treino feito, sem subir carga ou reps'}</h2><p class="mut">${esc(s.plano)}${com.length ? ', comparado com a última vez de cada exercício' : ''}</p>
    ${l.length ? `<ul class="lista">${l.map(x => `<li><span>${esc(x.nome)}<br><small class="mut">${x.antes && x.dif.kg ? fmt(deKg(x.antes.kg)) + ' para ' : ''}${fmt(deKg(x.hoje.kg))} ${un()}</small></span><b class="${x.estado === 'subiu' ? 'bom' : ''}">${dif(x)}</b></li>`).join('')}</ul>` : ''}
    ${p.nivel > s.nivel ? `<p class="alvo">Você subiu para o nível ${p.nivel}: ${esc(p.titulo)}</p>` : ''}
    <div class="numeros"><div><b class="num">${s.series}</b><span>séries</span></div><div><b class="num">${fmt(s.vol / 1000)} t</b><span>volume</span></div><div><b class="num">+${Math.max(0, p.xp - s.xp)}</b><span>XP</span></div><div><b class="num">${dur || '–'}</b><span>minutos</span></div></div>
    ${prs ? `<p><b>${plural(prs, 'novo recorde', 'novos recordes')}</b>${s.prsNomes.length ? ': ' + esc(s.prsNomes.join(', ')) : ''}</p>` : ''}
    <p>${esc(p.mensagem)}</p><p>Sequência de ${plural(p.sequencia, 'dia', 'dias')}. Amanhã: ${esc(amanha(p))}.</p><div class="pe"><button class="bt pri">Fechar</button></div></form>`;
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal(); confete(prs ? 60 : 35, d); vibrar([100, 60, 100, 60, 300]);
}

// ===== tela ligada durante o treino =====
let wake = null;
async function manterTela() {
  try {
    if (!(S.estado && S.estado.sessaoAtiva)) { if (wake) await wake.release(); return; }
    if ('wakeLock' in navigator && document.visibilityState === 'visible' && !wake) {
      wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; });
    }
  } catch { wake = null; }
}

const serieDe = b => { const ex = exDe(Number(b.dataset.o)); return [ex, ex && todas(ex).find(x => x.n === Number(b.dataset.n))]; };
function mostrarPlano(ex, s) { const p = $('.agora .plan'); if (p) p.textContent = textoSerie(ex, s); }
function focar(ord, n = null) { foco.ord = ord; foco.n = n; render(); }
function cancelarEdicao(s) { if (s.antes) Object.assign(s, s.antes); s.ok = true; delete s.editando; delete s.antes; }

const ACOES = {
  ...acCardio, ...acCorpo, ...acSaude, ...acAjustes, ...acPlano, ...acCoach, ...acSemana, ...acPrograma, ...acLembretes,
  ir(b) { if (b.dataset.sub) sub[b.dataset.aba] = b.dataset.sub; ir(b.dataset.aba); },
  'ver-forca'(b) { sub.evolucao = 'resumo'; abertos['forca-' + b.dataset.id] = abertos['forca-resto'] = true; ir('evolucao'); atualizar(); const el = $(`[data-forca="${CSS.escape(b.dataset.id)}"]`); if (el) el.scrollIntoView({ block: 'center' }); },
  sub(b) { sub[b.dataset.a] = b.dataset.v; scrollTo(0, 0); if (b.dataset.a === 'evolucao') atualizar(); },
  async atualizar() { toast(await atualizar() ? 'Atualizado' : 'Não consegui sincronizar agora.'); render(); },
  async carregar(b) {
    document.querySelectorAll('[data-acao="carregar"]').forEach(x => { x.disabled = true; }); b.classList.add('carregando');
    invalidar();
    const plano = b.dataset.plano; let r = null;
    try { r = await api({ action: 'carregar', plano }, 60000); } catch { /* sem conexão: tratado abaixo */ }
    if (r && r.ok) { invalidar(); aplicar(r.estado); S.cron = {}; cron(); salvarCron(); setSync(S.fila.length ? 'pend' : 'ok'); }
    else if (r) { toast(r.erro || 'Não carregou', 5000); return render(); }
    else if (S.modelos[plano]) { iniciarOffline(plano); toast('Treino iniciado sem internet. Ele sobe para a planilha quando a conexão voltar.', 5000); }
    else { toast('Sem conexão. Esta ficha ainda não foi aberta neste aparelho.', 4000); return render(); }
    manterTela(); ir('treino');
  },
  focar(b) { focar(Number(b.dataset.o)); scrollTo(0, 0); },
  'focar-serie': b => focar(Number(b.dataset.o), Number(b.dataset.n)),
  editar(b) {
    const [ex, s] = serieDe(b); if (!s) return;
    todas(ex).filter(x => x.editando).forEach(cancelarEdicao);
    s.antes = { kg: s.kg, reps: s.reps, rir: s.rir, sync: s.sync }; s.ok = false; s.editando = true;
    salvar(); focar(ex.ordem, s.n);
  },
  'cancelar-edicao'(b) { const [ex, s] = serieDe(b); if (!s) return; cancelarEdicao(s); salvar(); focar(ex.ordem); },
  passo(b) {
    const [ex, s] = serieDe(b); if (!s) return;
    const d = Number(b.dataset.d), v = deKg(num(s.kg));
    const ant = todas(ex).filter(x => x.ok && !x.sub === !s.sub).pop();
    // campo vazio: o primeiro toque traz o valor da série anterior
    const x = Math.min(9999, Math.max(0, Math.round((isNaN(v) ? (ant ? deKg(num(ant.kg)) : 0) : v + d) * 100) / 100));
    s.kg = fmt(paraKg(x)); s.tocado = true; salvar(); vibrar(10);
    $('#i-kg').value = fmt(x); mostrarPlano(ex, s); return false;
  },
  valor(b) {
    const [, s] = serieDe(b); if (!s) return;
    const teclado = b.matches(':focus-visible'); s[b.dataset.f] = b.dataset.v; salvar(); vibrar(10); render();
    if (teclado) $('#i-' + b.dataset.f).focus(); return false;
  },
  ok(b) {
    const [ex, s] = serieDe(b); if (!s || s.ok) return;
    const { kg, reps, rir } = valores(ex, s), v = validarSerie({ kg, reps, rir }); if (v.erro) return toast(v.erro);
    const correcao = s.editando; Object.assign(s, { reps, rir }); s.ok = true; s.sync = 'fila'; delete s.editando; delete s.antes; delete s.msg;
    const prox = todas(ex).find(x => x.n === s.n + 1); if (prox && !prox.ok && !prox.tocado) prox.kg = s.kg;
    if (s.sub) { delete s.sync; salvar(); } else enfileirar('serie', { action: 'serie', sid: S.estado.sessaoId, ordem: ex.ordem, n: s.n, ...v, exec: ex.exec });
    foco.ult = { o: ex.ordem, n: s.n, t: correcao ? 0 : Date.now() };
    vibrar(40); if (document.activeElement && document.activeElement.matches('input')) document.activeElement.blur();
    focar(ex.ordem); toast(correcao ? 'Série corrigida' : pronto(ex) ? 'Exercício completo' : 'Série registrada', 2000);
    if (prefs.descansoAuto && !correcao && S.estado.exercicios.some(e => !pronto(e))) ACOES.descanso(b);
  },
  'testar-aviso'() { comecar([{ nome: 'Teste', seg: 4 }]); },
  descanso(b) { const ex = exDe(Number(b.dataset.o)); comecar([{ nome: ex ? ex.nome : 'Descanso', rotulo: 'Descanso', seg: Number(prefs.descanso) || (ex && ex.descanso) || 90 }]); },
  ajuste(b) {
    const ex = exDe(Number(b.dataset.o)); if (!ex) return;
    todas(ex).forEach(s => { if (!s.ok && !s.editando) { s.kg = fmt(paraKg(Math.max(0, deKg(num(s.kg) || 0) + Number(b.dataset.s) * passoKg(ex)))); s.tocado = true; } });
    salvar(); render();
  },
  'coach-usar'(b) {
    const ex = exDe(Number(b.dataset.o)), c = ex && coachAgora(ex); if (!c) return;
    c.alvo.forEach(([s, kg]) => { s.kg = fmt(kg); s.tocado = true; }); salvar();
  },
  trocar(b) { const o = trocar(exDe(Number(b.dataset.o)), b.dataset.nome); if (o === false) return; folha = null; if (o) { foco.ord = o; foco.n = null; } },
  folha(b) { folha = b.dataset.v; },
  'fechar-folha'() { folha = null; },
  destrocar: b => destrocar(exDe(Number(b.dataset.o))),
  curta(b) {
    const c = cron(), min = Number(b.dataset.min);
    if (min) c.alvo = versaoCurta(emOrdem().map(e => ({ ordem: e.ordem, exId: e.exId, nome: e.nome, series: e.series, descanso: e.descanso, feitas: feitasHoje(e) })), min, grupo); else delete c.alvo;
    foco.ord = foco.n = null; salvarCron(); scrollTo(0, 0);
  },
  exec(b) {
    const ex = exDe(Number(b.dataset.o)); if (!ex) return;
    ex.exec = ex.exec === 'Boa' ? 'Inadequada' : 'Boa';
    enfileirar('exec', { action: 'execucao', sid: S.estado.sessaoId, ordem: ex.ordem, exec: ex.exec }); render();
  },
  async encerrar() {
    const exs = S.estado.exercicios, falta = exs.reduce((a, e) => a + Math.max(0, alvoSeries(e) - feitasHoje(e)), 0);
    const texto = (falta ? (falta === 1 ? 'Falta 1 série. ' : `Faltam ${falta} séries. `) : '') + (S.fila.length ? `${plural(S.fila.length, 'item na fila será enviado', 'itens na fila serão enviados')} antes.` : 'O resumo aparece em seguida.');
    if (!await confirmar('Encerrar a sessão?', texto, 'Encerrar')) return;
    exs.forEach(e => todas(e).filter(s => s.editando).forEach(cancelarEdicao));
    parar(); enfileirar('encerrar', { action: 'encerrar', sid: S.estado.sessaoId, obs: [cron().obs, obsTrocas()].filter(Boolean).join(' ') }); render();
  },
  mes(b) { filtro.mes += Number(b.dataset.d); render(); },
  pausar() {
    const c = cron(); if (c.desde) { c.pausado = (c.pausado || 0) + Date.now() - c.desde; c.desde = 0; } else { c.desde = Date.now(); parar(); }
    salvarCron(); scrollTo(0, 0);
  },
  reordenar(b) {
    const o = emOrdem().map(e => e.ordem), v = Number(b.dataset.o), i = o.indexOf(v); o.splice(i, 1); o.splice(i + Number(b.dataset.d), 0, v);
    cron().ordem = o; foco.ord = v; salvarCron();
  },
  'salvar-cardio'() { if (acCardio['salvar-cardio']()) ir('inicio'); return false; },
  'salvar-med'() {
    const d = {}; MED.forEach(([k]) => { const n = num(med.v[k]); if (!isNaN(n)) d[k] = n; });
    if (!Object.keys(d).length) return toast('Preencha pelo menos uma medida.');
    d.obs = med.v.obs || ''; d.data = hoje(); med.v = {}; ls.set('medForm', med.v);
    const data = d.data || new Date().toLocaleDateString('sv');
    guardar('medidas', { ...D.medidas.find(x => x.id === data), ...d, id: data, data });
    enfileirar('medidas', { action: 'medidas', cid: uid(), dados: d }); toast('Medidas registradas');
  },
  reenviar(b) { const [f] = S.falhas.splice(Number(b.dataset.i), 1); if (f) enfileirar(f.tipo, f.body); render(); },
  async descartar(b) {
    const f = S.falhas[Number(b.dataset.i)];
    if (f && await confirmar('Descartar registro?', 'Ele não foi salvo na planilha.', 'Descartar')) { S.falhas = S.falhas.filter(x => x !== f); salvar(); render(); }
  },
  async 'salvar-cfg'(b) {
    const nova = { url: $('#c-url').value.trim(), token: $('#c-tok').value.trim() };
    if (!S.cfg && S.estado.sessaoAtiva) return toast('Encerre a sessão antes de conectar a planilha.', 4000);
    b.disabled = true;
    try {
      const r = await api({ action: 'ping' }, 20000, nova);
      if (r.ok) { conectar(nova); toast('Conectado'); await atualizar(); return ir('inicio'); }
      toast('Recusado: ' + (r.erro || 'token inválido'), 4000);
    } catch { toast('Não consegui conectar. Confira a URL.', 4000); }
    b.disabled = false;
  },
  async 'voltar-planilha'() {
    if (S.estado.sessaoAtiva) return toast('Encerre a sessão antes de trocar.', 4000);
    if (await confirmar('Voltar a usar a planilha?', 'Os treinos feitos só no aparelho não serão enviados.', 'Voltar')) { conectar(ls.get('cfgPlanilha', null)); ls.set('cfgPlanilha', null); atualizar(); }
  },
  async 'limpar-cache'() {
    const n = S.fila.length + S.falhas.length;
    if (!await confirmar('Limpar dados locais?', n ? `${plural(n, 'registro ainda não enviado será perdido', 'registros ainda não enviados serão perdidos')}.` : 'A planilha não é alterada; os dados são baixados de novo.', 'Limpar')) return;
    invalidar(); S.fila = []; S.falhas = []; S.estado = null; salvar(); render(); atualizar();
  }
};

function conectar(cfg) { if (!S.cfg) S.estado = null; S.cfg = cfg; ls.set('cfg', cfg); }

// ações que encerram o assunto da folha aberta
const FECHA = new Set(['descanso', 'curta', 'encerrar', 'pausar']);
const SEM_RENDER = new Set(['ver-forca', 'ok', 'editar', 'focar', 'focar-serie', 'cancelar-edicao', 'ir', 'carregar', 'salvar-cfg', 'descanso', 'testar-aviso', 'csv', 'lembretes', 'pl-copiar']);
document.addEventListener('click', e => {
  const n = e.target.closest('#abas button'); if (n) { ir(n.dataset.aba); if (aba === 'evolucao') atualizar(); return; }
  const b = e.target.closest('[data-acao]'); if (!b) return;
  if (folha && FECHA.has(b.dataset.acao)) { folha = null; desenharFolha(); }
  // toda ação redesenha a tela ao terminar, menos as que devolvem false
  Promise.resolve(ACOES[b.dataset.acao](b)).then(r => { if (r !== false && !SEM_RENDER.has(b.dataset.acao)) render(); });
});
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.mf) { med.v[d.mf] = t.value; ls.set('medForm', med.v); }
  else if (d.cf) {
    form.v[d.cf] = t.value; ls.set('cardioForm', form.v);
    if (t.type === 'radio') { render(); $('[data-cf="tipo"]:checked').focus(); }
    else if ($('#c-calc')) $('#c-calc').textContent = calculo();
  } else if (d.r) digitar(d.r, t.value);
  else if (d.perfil) { perfil[d.perfil] = t.value; salvarPerfil(); }
  else if (d.tr) troca[d.tr] = t.value;
  else if (d.nota) salvarNota(d.nota, t.value);
  else if ('notaSessao' in d) { cron().obs = t.value; salvarCron(); }
  else if (d.f) { const [ex, s] = serieDe(t); if (s) { const v = num(t.value); s[d.f] = d.f === 'kg' && un() === 'lb' && !isNaN(v) ? fmt(paraKg(v)) : t.value || (d.f === 'kg' ? '' : ' '); if (d.f === 'kg') s.tocado = true; salvar(); mostrarPlano(ex, s); } } // o espaço marca campo apagado, para não gravar o previsto no lugar
});
const salvarNota = (id, txt) => txt.trim() ? guardar('notas', { id, txt }) : remover('notas', id);
document.addEventListener('focusin', e => { if (e.target.matches('#doca input')) e.target.select(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && folha) { folha = null; return desenharFolha(); } if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('label.bt')) { e.preventDefault(); $('input', e.target).click(); } });
async function mudarPref(t) {
  const k = t.dataset.pref; prefs[k] = t.type === 'checkbox' ? t.checked : t.value;
  if ((k === 'notificar' || k === 'avisar') && t.checked) {
    prefs[k] = await ligarNotificacao();
  }
  salvarPrefs();
}
document.addEventListener('change', async e => {
  const t = e.target, d = t.dataset, id = t.id, texto = t.tagName !== 'SELECT' && !['checkbox', 'file', 'date'].includes(t.type);
  if (id === 'f-tipo') filtro.tipo = t.value;
  else if (id === 'f-rel') filtro.rel = t.value;
  else if (id === 'bib-grupo') bib.grupo = t.value;
  else if (id === 'pl-add') { if (t.value) adicionarEx(t.value); }
  else if (id === 'co-plano') ver.plano = t.value;
  else if (d.lb) mudarForm(t);
  else if (d.lbdia) mudarDiaForm(Number(d.lbdia), t.checked);
  else if (d.marca) await marcar(d.marca, t.checked);
  else if (d.est) mudarEstrategia(d.est, t.value);
  else if (d.aj) await mudarDia(d.aj, d.campo, t.value);
  else if (d.agd) mudarAgenda(Number(d.agd), d.campo, t.value);
  else if (d.livre) livre[d.livre] = t.checked;
  else if (d.fc) fc[d.fc] = t.value;
  else if (d.pl) editarPlano(t);
  else if (d.pref) await mudarPref(t);
  else if (id === 'foto-nova') { if (t.files[0]) await novaFoto(t.files[0]); }
  else if (id === 'importar') { await importar([...t.files]); ls.set('badges', null); } // o que veio pronto não é conquista nova
  else if (!d.cf && !d.perfil) return;
  // redesenhar após um campo de texto trocaria o botão no meio do toque
  if (texto) return;
  // adia para o foco já ter ido ao próximo campo, e não o perde
  setTimeout(() => { const f = document.activeElement && document.activeElement.id; render(); if (f) { const el = document.getElementById(f); if (el) el.focus(); } });
});

addEventListener('online', () => { setSync(S.fila.length ? 'pend' : 'ok'); atualizar(); });
addEventListener('offline', () => setSync('off'));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { manterTela(); tick(); atualizar(); avisar(); } });
setInterval(() => {
  const el = $('#clk'); if (el && S.estado && S.estado.sessaoAtiva) el.textContent = minutos();
  manterTela(); avisar();
}, 30000);
setInterval(() => { if (document.visibilityState === 'visible' && !S.fila.length && aba === 'evolucao') atualizar(); }, 120000);

// Link de configuração: #url=...&token=...
async function lerHash() {
  const p = new URLSearchParams(location.hash.slice(1)), nova = { url: p.get('url'), token: p.get('token') };
  if (!nova.url || !nova.token) return;
  history.replaceState(null, '', location.pathname);
  if (!S.cfg && S.estado.sessaoAtiva) return toast('Encerre a sessão antes de conectar a planilha.', 5000);
  const mudou = S.cfg ? S.cfg.url !== nova.url || S.cfg.token !== nova.token : D.sessoes.length || D.planos.length;
  if (mudou && !await confirmar(S.cfg ? 'Trocar a planilha conectada?' : 'Conectar a uma planilha?', 'Este link envia seus registros para outro endereço: ' + nova.url, 'Trocar')) return;
  conectar(nova); aba = 'inicio'; render(); atualizar();
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
aoDesfazer(render); aplicarTema(); matchMedia('(prefers-color-scheme: light)').addEventListener('change', aplicarTema); await abrir();
if (S.estado && S.estado.sessaoAtiva) aba = 'treino';
setSync(navigator.onLine ? (S.fila.length ? 'pend' : 'ok') : 'off');
render(); manterTela(); atualizar(); lerHash(); avisar();
