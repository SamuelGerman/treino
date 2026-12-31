import { S, cron } from '../estado.js';
import { D } from '../dados.js';
import { esc, icone, vazio, grafico, sub, subabas, seletor, anilhas } from '../ui.js';
import { un, deKg, prefs } from '../prefs.js';
import { EXERCICIOS, GRUPOS, infoEx } from '../catalogo.js';
import { telaPlanejador } from './planejador.js';
import { telaCoach, ACAO, alvoTexto } from './coach.js';
import { telaSemana } from './semana.js';
import { telaPrograma } from './programa.js';
import { formTroca, faixaTroca } from './troca.js';
import { entreSeries, previsto, aquecimento } from '../coach.js';
import { agendaEm, hojeK, sugestao, faixaHoje, incrDe, alvoSeries, pronto, semanaLeve, subDe, todas, feitasHoje, ultima } from '../plano.js';
import { num, fmt, mmss, analisarForca, janela, compararSerie, plural, dia } from '../dominio.js';

// Exercício e série em foco; null = próximo pendente. ult: última série registrada nesta tela { o, n, t }
export const foco = { ord: null, n: null, ult: null };
// Ordem escolhida pelo usuário nesta sessão; a planilha mantém a dela
export function emOrdem() {
  const o = cron().ordem || [], i = e => { const k = o.indexOf(e.ordem); return k < 0 ? 999 : k; };
  return S.estado.exercicios.slice().sort((a, b) => i(a) - i(b));
}
export function exAtual() {
  const exs = emOrdem();
  return exs.find(e => e.ordem === foco.ord) || exs.find(e => !pronto(e)) || exs[exs.length - 1];
}
const proximo = ex => { const exs = emOrdem(), i = exs.indexOf(ex); return exs.slice(i + 1).concat(exs.slice(0, i)).find(x => !pronto(x)); };
export const serieAtual = ex => { const l = todas(ex), t = subDe(ex); return l.find(s => s.n === foco.n && !s.ok) || l.find(s => !s.ok && s.editando) || (pronto(ex) ? undefined : l.find(s => !s.ok && !s.extra && (!t || !t.local || s.sub))); };
// Sugestão do Coach para as séries que faltam: ajuste pela última série feita ou, antes da primeira, a progressão
export function coachAgora(ex) {
  if (S.cfg && subDe(ex)) return null;
  const feitasL = ex.sets.filter(s => s.ok), abertas = ex.sets.filter(s => !s.ok && !s.extra && !s.editando), u = feitasL[feitasL.length - 1];
  if (!abertas.length) return null;
  const d = u ? (abertas[0].tocado ? null : entreSeries(u, faixaHoje(ex), incrDe(ex))) : sugestao(ex, true); if (!d) return null;
  const alvo = abertas.map((s, i) => [s, d.series && d.series[i] ? d.series[i].kg : d.kg]);
  return { d, inicio: !u, alvo, muda: alvo.some(([s, kg]) => num(s.kg) !== kg) };
}
function coachHtml(ex) {
  const c = coachAgora(ex); if (!c || (!c.inicio && !c.muda)) return '';
  return `<p class="conselho"><b>${c.inicio ? ACAO[c.d.acao] + ': ' + esc(alvoTexto(c.d)) : 'Ajuste para a próxima série'}.</b> ${esc(c.d.motivo)}</p>${c.muda ? `<button class="bt" data-acao="coach-usar" data-o="${ex.ordem}">Usar ${esc(c.d.series ? 'as cargas sugeridas' : carga(c.d.kg) + ' ' + un())}</button>` : ''}`;
}

export const rotuloHist = (q, i) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(q); return m ? m[3] + '/' + m[2] : 'Sessão ' + (i + 1); };
export function graficoForca(h, nome) {
  const datas = h.every(x => /^\d{4}-\d\d-\d\d/.test(x[0]));
  return grafico({ tipo: 'linha', unidade: un(), nome: '1RM estimado de ' + nome, pontos: h.map((x, i) => ({ r: rotuloHist(x[0], i), v: Math.round(deKg(Number(x[1])) * 10) / 10, t: datas ? dia(x[0].slice(0, 10)).getTime() : NaN })) });
}
export function minutos() {
  const c = cron(), ini = c.inicio || S.estado.inicio, fim = c.desde || Date.now();
  return ini ? Math.max(0, Math.round((fim - ini - (c.pausado || 0)) / 60000)) : '–';
}
export const nota = id => (D.notas.find(n => n.id === String(id)) || {}).txt || '';
const volume = sets => sets.reduce((a, s) => a + (num(s.kg) || 0) * (num(s.reps) || 0), 0);
function comparar(ex) {
  const ant = D.sessoes.filter(s => s.id !== S.estado.sessaoId && (s.sets || []).some(x => x.exId === ex.exId)).pop();
  const agora = volume(ex.sets.filter(s => s.ok));
  if (!ant || !agora || !pronto(ex)) return '';
  const v = volume(ant.sets.filter(x => x.exId === ex.exId)), p = v ? Math.round((agora / v - 1) * 100) : 0;
  return `<p>${p === 0 ? 'Mesmo volume da última sessão' : `Volume ${p > 0 ? p + '% acima' : -p + '% abaixo'} da última sessão`}.</p>`;
}
export const comoFazer = i => `<dl class="info"><dt>Principal</dt><dd>${i.grupo}</dd>${i.sec ? `<dt>Também</dt><dd>${i.sec}</dd>` : ''}<dt>Equipamento</dt><dd>${i.equip}</dd></dl><p>${i.como}</p><a class="link" target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/results?search_query=${encodeURIComponent('execução ' + i.nome)}">Buscar vídeos de execução</a>`;

const virg = v => String(v ?? '').replace('.', ',');
// carga na unidade escolhida
export const carga = v => { const n = num(v); return un() === 'kg' || isNaN(n) ? virg(v) : fmt(deKg(n)); };
export const passoKg = ex => un() === 'lb' ? 5 : ex.incr || 2.5;

// ===== painel de registro =====
// Exercício realmente feito, quando a troca ficou só no aparelho
const feito = ex => { const t = subDe(ex); return t && t.local ? { exId: t.exId, nome: t.nome } : ex; };
const vazia = v => v === '' || v == null;
// O que a tela mostra: o digitado ou, sem isso, o previsto. O previsto só é gravado ao registrar.
export function valores(ex, s) {
  const p = previsto({ alvo: S.cfg && subDe(ex) ? null : sugestao(ex, true), faixa: faixaHoje(feito(ex)), i: s.sub ? s.n - 101 : s.n - 1, ultima: todas(ex).filter(y => y.ok && !y.sub === !s.sub).pop() });
  return { kg: s.kg, reps: vazia(s.reps) ? p.reps : s.reps, rir: vazia(s.rir) ? p.rir : s.rir, previsto: p };
}
export const textoSerie = (ex, s) => { const v = s.ok ? s : valores(ex, s); return `${carga(v.kg).trim() || '–'} ${un()} × ${virg(v.reps).trim() || '–'}`; };
const nomeSerie = s => s.extra ? 'extra' : s.sub ? s.n - 100 : s.n;
const descansoDe = ex => mmss(Number(prefs.descanso) || ex.descanso || 90);

// A opção escolhida é um campo: tocar nela abre o teclado para valores fora das cinco
function opcoes(ex, s, f, rotulo, v, min, max) {
  const d = `data-f="${f}" data-o="${ex.ordem}" data-n="${s.n}"`, sel = num(v[f]), campo = `<input id="i-${f}" data-k="${f}${ex.ordem}-${s.n}" ${d} inputmode="${f === 'rir' ? 'decimal' : 'numeric'}" autocomplete="off" value="${esc(virg(v[f]).trim())}">`;
  const l = janela(num(v.previsto[f]), sel, min, max);
  return `<div class="linha"><label for="i-${f}">${rotulo}</label>${isNaN(sel) ? campo : ''}${(isNaN(sel) ? l.slice(1) : l).map(o => o === sel ? campo : `<button type="button" data-acao="valor" data-v="${o}" ${d} aria-label="${rotulo} ${virg(o)}">${virg(o)}</button>`).join('')}</div>`;
}
const encerrarBt = () => { const e = S.fila.some(x => x.tipo === 'encerrar'); return `<button class="go" data-acao="encerrar" ${e ? 'disabled' : ''}>${e ? 'Encerrando…' : 'Encerrar sessão'}</button>`; };
export function docaTreino() {
  if (!S.estado || !S.estado.sessaoAtiva) return '';
  if (cron().desde) return `<button class="go" data-acao="pausar">${icone('play')}Retomar treino</button>`;
  if (!S.estado.exercicios.length) return encerrarBt();
  const ex = exAtual(), s = serieAtual(ex), prox = proximo(ex);
  if (!s) return prox ? `<button class="go" data-acao="focar" data-o="${prox.ordem}"><span>Próximo: ${esc(prox.nome)}</span></button>` : encerrarBt();
  const v = valores(ex, s), p = passoKg(ex), alvo = `data-o="${ex.ordem}" data-n="${s.n}"`, d = `data-f="kg" ${alvo}`;
  return `<div class="kg"><button type="button" data-acao="passo" data-k="kg-menos" data-d="-${p}" ${d} aria-label="Diminuir ${fmt(p)} ${un()}">−${fmt(p)}</button>
      <div><input id="i-kg" data-k="kg${ex.ordem}-${s.n}" ${d} inputmode="decimal" autocomplete="off" aria-label="Carga em ${un()}" value="${esc(carga(v.kg).trim())}" placeholder="–"><span aria-hidden="true">${un()}</span></div>
      <button type="button" data-acao="passo" data-k="kg-mais" data-d="${p}" ${d} aria-label="Aumentar ${fmt(p)} ${un()}">+${fmt(p)}</button></div>
    ${opcoes(ex, s, 'reps', 'Reps', v, 1)}${opcoes(ex, s, 'rir', 'RIR', v, 0, 10)}
    <button class="go" data-acao="ok" data-k="ok" ${alvo}>${s.editando ? 'Salvar correção' : 'Registrar série ' + nomeSerie(s)}</button>${s.editando ? `<button class="sec" data-acao="cancelar-edicao" ${alvo}>Cancelar correção</button>` : ''}`;
}

// ===== séries: última vez e hoje =====
function diferenca(s, a) {
  const c = compararSerie(s, a); if (!c) return '';
  const v = c.kg || c.reps; if (!v) return ', igual';
  return `, <span class="${v > 0 ? 'bom' : ''}">${v > 0 ? '+' : '−'}${c.kg ? fmt(deKg(Math.abs(v))) + ' ' + un() : plural(Math.abs(v), 'rep', 'reps')}</span>`;
}
function linhaSerie(ex, s, ativa, ant) {
  const alvo = `data-o="${ex.ordem}" data-n="${s.n}"`, outro = !s.sub && (subDe(ex) || {}).local, a = outro || s.extra ? null : ant[s.sub ? s.n - 101 : s.n - 1];
  const u = foco.ult && foco.ult.o === ex.ordem && foco.ult.n === s.n, txt = esc(textoSerie(ex, s));
  if (s.extra && !s.ok && s !== ativa) return pronto(ex) ? `<tr><td>+</td><td colspan="3"><button data-acao="focar-serie" ${alvo}>Fazer uma série extra</button></td></tr>` : '';
  const hoje = s.ok ? `<button data-acao="editar" ${alvo} aria-label="Corrigir série ${nomeSerie(s)}, ${txt}"><span>${txt}</span><small>RIR ${esc(virg(s.rir))}${diferenca(s, a)}${outro ? ', ' + esc(ex.nome) : ''}${s.sync === 'fila' && S.cfg ? ', <em>na fila</em>' : ''}</small></button>`
    : s === ativa ? `<b class="plan">${txt}</b>` : `<button data-acao="focar-serie" ${alvo} aria-label="Ir para a série ${nomeSerie(s)}"><span class="mut">a fazer</span></button>`;
  return `<tr class="${s === ativa ? 'agora' : s.ok ? 'feita' : ''}"${s === ativa ? ' aria-current="step"' : ''}><td>${s.extra ? '+' : nomeSerie(s)}</td><td>${a ? `${fmt(deKg(a.kg))} ${un()} × ${fmt(a.reps)}` : ''}</td><td>${hoje}</td><td>${s.ok && u ? `<button class="sublinhado" data-acao="editar" ${alvo}>Desfazer</button>` : ''}</td></tr>${s.sync === 'erro' ? `<tr><td colspan="4"><p class="aviso">${icone('alerta')}<span>Não salvou: ${esc(s.msg || 'erro')}. Confira e registre de novo.</span></p></td></tr>` : ''}`;
}

// ===== folhas: abrem por cima da tela, na altura do polegar =====
const aquecer = ex => { const x = feito(ex), i = infoEx(x.exId, x.nome) || {}, s = serieAtual(ex), f = faixaHoje(x); return feitasHoje(ex) || !s || !f ? [] : aquecimento({ kg: num(s.kg), incr: incrDe(x), repsMin: f.repsMin, descanso: x.descanso || i.descanso || 0, equip: i.equip }); };
export const FOLHAS = {
  aquecer() {
    const ex = exAtual(), l = aquecer(ex);
    return l.length ? `<h2>Aquecimento</h2><p class="mut">Séries leves antes de ${esc(carga(serieAtual(ex).kg))} ${un()}, com cerca de 1 minuto entre elas. Não entram no treino nem nos recordes.</p><ul class="lista">${l.map(x => `<li><b>${fmt(deKg(x.kg))} ${un()}</b><span>${plural(x.reps, 'rep', 'reps')}</span></li>`).join('')}</ul><button class="bt pri" data-acao="fechar-folha">Fechar</button>` : '';
  },
  troca: () => formTroca(exAtual()),
  mais() {
    const ex = exAtual(), exs = emOrdem(), i = exs.indexOf(ex), c = cron(), x = feito(ex), incr = fmt(passoKg(ex)) + ' ' + un(), info = infoEx(x.exId, x.nome), h = (S.estado.hist || {})[ex.exId], an = S.cfg && subDe(ex) ? null : analisarForca(h);
    const falta = exs.some(y => !pronto(y));
    return `<h2>${esc(x.nome)}</h2>
      <button class="bt" data-acao="descanso" data-o="${ex.ordem}">${icone('timer')}Descansar ${descansoDe(ex)}</button>
      <div class="lado"><button class="bt" data-acao="ajuste" data-s="-1" data-o="${ex.ordem}">−${incr} nas restantes</button><button class="bt" data-acao="ajuste" data-s="1" data-o="${ex.ordem}">+${incr} nas restantes</button></div>
      <button class="bt" data-acao="exec" data-o="${ex.ordem}">Execução: ${esc(ex.exec)}</button>
      <div class="lado"><button class="bt" data-acao="reordenar" data-d="-1" data-o="${ex.ordem}" ${i ? '' : 'disabled'}>Fazer antes</button><button class="bt" data-acao="reordenar" data-d="1" data-o="${ex.ordem}" ${i < exs.length - 1 ? '' : 'disabled'}>Fazer depois</button></div>
      <label class="f" for="nota-ex">Nota do exercício</label><textarea class="t" id="nota-ex" data-nota="${esc(x.exId)}" data-k="nota-ex" rows="2">${esc(nota(x.exId))}</textarea>
      ${info ? `<details class="mais" data-d="info"><summary>Como executar</summary>${comoFazer(info)}</details>` : ''}
      ${an ? `<details class="mais" data-d="hist"><summary>Histórico de força</summary>${graficoForca(h, ex.nome)}</details>` : ''}
      <h2>Sessão</h2>
      ${c.alvo ? '<button class="bt" data-acao="curta">Voltar à sessão completa</button>' : falta && !semanaLeve() ? `<p class="f">Pouco tempo? Priorizar os grupos em</p><div class="lado">${[20, 30, 45].map(m => `<button class="bt" data-acao="curta" data-min="${m}">${m} min</button>`).join('')}</div>` : ''}
      <label class="f" for="nota-sessao">Observação da sessão</label><textarea class="t" id="nota-sessao" data-nota-sessao data-k="nota-sessao" rows="2">${esc(c.obs)}</textarea>
      <button class="bt perigo" data-acao="encerrar" ${S.fila.some(y => y.tipo === 'encerrar') ? 'disabled' : ''}>Encerrar sessão</button>`;
  },
};

function fichas() {
  const e = S.estado, hoje = e.painel && !e.painel.musculacaoHoje && agendaEm(hojeK()).musculacao, planos = e.planos || [];
  if (!planos.length) return `<section class="card">${vazio('halter', 'Nenhuma ficha encontrada', S.cfg ? 'Cadastre os treinos na planilha e atualize.' : 'Monte a primeira no Planejador.')}${S.cfg ? '' : '<button class="bt pri" data-acao="ir" data-aba="treino" data-sub="planejador">Abrir o Planejador</button>'}</section>`;
  return `<div class="fichas">${planos.map(p => `<button class="ficha ${p === hoje ? 'hoje' : ''}" data-acao="carregar" data-plano="${esc(p)}"><span><b>${esc(p)}</b>${p === hoje ? '<small>Programado para hoje</small>' : ''}${S.cfg && S.modelos[p] ? '<small class="mut">Disponível sem internet</small>' : ''}</span>${icone('ir')}</button>`).join('')}</div>`;
}
export const bib = { grupo: '' };
function exercicios() {
  const l = EXERCICIOS.filter(x => !bib.grupo || x.grupo === bib.grupo);
  return `${seletor('bib-grupo', 'Grupo muscular', [['', 'Todos'], ...GRUPOS], bib.grupo)}<section class="card">${l.map(x => `<details class="mais"><summary>${x.nome}</summary>${comoFazer(x)}<p class="mut">Faixa inicial: ${x.repsMin} a ${x.repsMax} reps, RIR ${x.rirMin} a ${x.rirMax}.</p></details>`).join('')}</section>`;
}

// Cada exercício é um grupo de anilhas na barra: a altura segue a carga e a anilha fica cheia quando a série é feita
function barraSessao(exs, ex) {
  const kg = exs.map(x => Math.max(0, ...todas(x).map(s => num(s.kg) || 0))), mx = Math.max(...kg, 1), u = foco.ult, idade = u ? Date.now() - u.t : 1e9;
  return `<nav class="barra-sessao" aria-label="Exercícios">${exs.map((x, j) => {
    const f = feitasHoje(x), n = alvoSeries(x), l = Array.from({ length: Math.max(n, f, 1) }, (_, i) => ({ h: 24 + 32 * kg[j] / mx, c: i < f ? 'cheia' : x === ex && i === f ? 'vez' : '', idade: u && x.ordem === u.o && i === f - 1 && idade < 420 ? idade : null }));
    return `<button data-acao="focar" data-k="ex${x.ordem}" data-o="${x.ordem}" style="flex-grow:${l.length}" ${x === ex ? 'aria-current="step"' : ''} aria-label="${j + 1}. ${esc(feito(x).nome)}, ${f} de ${n} séries">${anilhas(l)}</button>`;
  }).join('')}</nav>`;
}
export function telaTreino() {
  const e = S.estado;
  if (!e.sessaoAtiva) {
    return `<h2 class="tit">Treino</h2>${subabas('treino', [['fichas', 'Fichas'], ['semana', 'Semana'], ['coach', 'Coach'], ['programa', 'Programa'], ['planejador', 'Planejador'], ['exercicios', 'Exercícios']])}${{ fichas, semana: telaSemana, coach: telaCoach, programa: telaPrograma, planejador: telaPlanejador, exercicios }[sub.treino]()}`;
  }
  const exs = emOrdem();
  if (!exs.length) return `<section class="card">${vazio('halter', 'Sessão sem exercícios', 'Confira a ficha.')}</section>`;
  const ex = exAtual(), ativa = serieAtual(ex), tl = !!(subDe(ex) || {}).local, x = feito(ex), an = S.cfg && subDe(ex) ? null : analisarForca((e.hist || {})[ex.exId]), nt = nota(x.exId), ant = ultima(x, !tl), prox = proximo(ex);
  const prev = Math.round(exs.reduce((a, y) => a + Math.max(0, alvoSeries(y) - feitasHoje(y)) * ((y.descanso || 90) + 45), 0) / 60), vol = Math.round(deKg(exs.reduce((a, y) => a + volume(todas(y).filter(s => s.ok)), 0)));
  return `${barraSessao(exs, ex)}
  <section class="exercicio"><h2>${esc(tl ? x.nome : ex.titulo || ex.nome)}</h2><p class="mut">${esc(ex.prescricao)}${(e.prsSessao || []).includes(ex.nome) ? '<span class="pr">Recorde hoje</span>' : ''}</p>
    ${!tl && ex.meta ? `<p class="mut">Planilha: ${esc(ex.meta)}</p>` : ''}${alvoSeries(ex) < ex.series ? `<p>${alvoSeries(ex) ? `Hoje: ${alvoSeries(ex)} de ${ex.series} séries` : 'Fora da versão curta de hoje'}.</p>` : ''}${coachHtml(ex)}${faixaTroca(ex)}
    ${an && an.estagnado ? `<p class="aviso">${icone('alerta')}<span>${an.semMelhora} sessões sem superar o melhor 1RM estimado (${fmt(deKg(an.melhor))} ${un()}).</span></p>` : ''}
    ${nt ? `<p class="mut">Nota: ${esc(nt)}</p>` : ''}
    <table class="series"><colgroup><col class="c-n"><col><col><col class="c-d"></colgroup><thead><tr><th scope="col">Nº</th><th scope="col">${ant.length ? 'Última vez' : ''}</th><th scope="col">Hoje</th><td></td></tr></thead><tbody>${todas(ex).filter(s => !tl || s.sub || s.ok || s.editando).map(s => linhaSerie(ex, s, ativa, ant)).join('')}</tbody></table>
    ${!ant.length && !tl && ex.anterior ? `<p class="mut">${esc(ex.anterior)}</p>` : ''}${tl ? '' : comparar(ex)}
    <div class="acoes">${subDe(ex) ? '' : '<button data-acao="folha" data-k="f-troca" data-v="troca">Trocar</button>'}${aquecer(ex).length ? '<button data-acao="folha" data-k="f-aquecer" data-v="aquecer">Aquecer</button>' : ''}<button data-acao="folha" data-k="f-mais" data-v="mais">Mais opções</button></div>
  </section>
  <p class="mut">${prev ? `Cerca de ${prev} min para terminar.` : 'Todas as séries feitas.'}${ativa && prox ? ` Depois: ${esc(prox.nome)}.` : ''}${vol ? ` Volume até agora: ${vol.toLocaleString('pt-BR')} ${un()}.` : ''}</p>`;
}
