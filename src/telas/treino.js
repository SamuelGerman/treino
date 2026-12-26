import { S, cron } from '../estado.js';
import { D } from '../dados.js';
import { esc, icone, vazio, grafico, sub, subabas, seletor } from '../ui.js';
import { un, deKg, prefs } from '../prefs.js';
import { EXERCICIOS, GRUPOS, infoEx } from '../catalogo.js';
import { telaPlanejador } from './planejador.js';
import { telaCoach, ACAO, alvoTexto } from './coach.js';
import { telaSemana } from './semana.js';
import { telaPrograma } from './programa.js';
import { formTroca, faixaTroca } from './troca.js';
import { entreSeries } from '../coach.js';
import { agendaEm, hojeK, sugestao, faixaHoje, incrDe, alvoSeries, pronto, semanaLeve, subDe, todas, feitasHoje, registros } from '../plano.js';
import { num, fmt, mmss, analisarForca } from '../dominio.js';

// Exercício e série em foco; null = próximo pendente
export const foco = { ord: null, n: null };
// Ordem escolhida pelo usuário nesta sessão; a planilha mantém a dela
export function emOrdem() {
  const o = cron().ordem || [], i = e => { const k = o.indexOf(e.ordem); return k < 0 ? 999 : k; };
  return S.estado.exercicios.slice().sort((a, b) => i(a) - i(b));
}
export function exAtual() {
  const exs = emOrdem();
  return exs.find(e => e.ordem === foco.ord) || exs.find(e => !pronto(e)) || exs[exs.length - 1];
}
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
  return `<div class="card dica-coach"><p><b>${c.inicio ? ACAO[c.d.acao] + ': ' + esc(alvoTexto(c.d)) : 'Ajuste para a próxima série'}</b></p><p class="mut">${esc(c.d.motivo)}</p>${c.muda ? `<button class="bt" data-acao="coach-usar" data-o="${ex.ordem}">Usar ${esc(c.d.series ? 'as cargas sugeridas' : carga(c.d.kg) + ' ' + un())}</button>` : ''}</div>`;
}

export const rotuloHist = (q, i) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(q); return m ? m[3] + '/' + m[2] : 'Sessão ' + (i + 1); };
export function graficoForca(h, nome) {
  return grafico({ tipo: 'linha', unidade: un() + ' (1RM est.)', nome: '1RM estimado de ' + nome, pontos: h.map((x, i) => ({ r: rotuloHist(x[0], i), v: deKg(Number(x[1])) })) });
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
  return `<p class="alvo">${icone('info')}<span>${p === 0 ? 'Mesmo volume da última sessão' : `Volume ${p > 0 ? p + '% acima' : -p + '% abaixo'} da última sessão`}.</span></p>`;
}
export const comoFazer = i => `<dl class="info"><dt>Principal</dt><dd>${i.grupo}</dd>${i.sec ? `<dt>Também</dt><dd>${i.sec}</dd>` : ''}<dt>Equipamento</dt><dd>${i.equip}</dd></dl><p>${i.como}</p><a class="link" target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/results?search_query=${encodeURIComponent('execução ' + i.nome)}">Buscar vídeos de execução</a>`;

const virg = v => String(v ?? '').replace('.', ',');
// carga na unidade escolhida
export const carga = v => { const n = num(v); return un() === 'kg' || isNaN(n) ? virg(v) : fmt(deKg(n)); };
export const passoKg = ex => un() === 'lb' ? 5 : ex.incr || 2.5;
function campo(ex, s, f, rotulo, modo, passo) {
  const d = `data-f="${f}" data-o="${ex.ordem}" data-n="${s.n}"`;
  return `<div class="passo ${f}"><label for="i-${f}">${rotulo}</label><div>
    <button type="button" data-acao="passo" data-d="-${passo}" ${d} aria-label="Diminuir ${rotulo}">${icone('menos')}</button>
    <input id="i-${f}" data-k="${f}${ex.ordem}-${s.n}" ${d} inputmode="${modo}" autocomplete="off" value="${esc(f === 'kg' ? carga(s.kg) : virg(s[f]))}" placeholder="–">
    <button type="button" data-acao="passo" data-d="${passo}" ${d} aria-label="Aumentar ${rotulo}">${icone('mais')}</button></div></div>`;
}

function serieHtml(ex, s, ativa) {
  const nome = s.extra ? 'Extra' : s.sub ? s.n - 100 : s.n, alvo = `data-o="${ex.ordem}" data-n="${s.n}"`;
  if (s === ativa) return `<li class="ativa"><div class="meta"><b>Série ${esc(nome)}</b>${s.editando ? `<button class="link" data-acao="cancelar-edicao" ${alvo}>Cancelar correção</button>` : ''}</div>
    ${s.sync === 'erro' ? `<p class="aviso">${icone('alerta')}<span>Não salvou: ${esc(s.msg || 'erro')}. Confira e registre de novo.</span></p>` : ''}
    <div class="passos">${campo(ex, s, 'kg', 'Carga (' + un() + ')', 'decimal', passoKg(ex))}${campo(ex, s, 'reps', 'Reps', 'numeric', 1)}${campo(ex, s, 'rir', 'RIR', 'numeric', 1)}</div>
    <button class="bt pri" data-acao="ok" ${alvo}>${s.editando ? 'Salvar correção' : 'Registrar série'}</button></li>`;
  if (s.ok) return `<li><button class="serie feita" data-acao="editar" ${alvo} aria-label="Corrigir série ${esc(nome)}"><span class="n">${icone('check')}</span><span>${esc(carga(s.kg))} ${un()} × ${esc(s.reps)}${!s.sub && (subDe(ex) || {}).local ? `<br><small>${esc(ex.nome)}</small>` : ''}</span><span class="mut">RIR ${esc(s.rir)}${s.sync === 'fila' ? ' · <em>na fila</em>' : ''}</span>${icone('editar')}</button></li>`;
  return `<li><button class="serie" data-acao="focar-serie" ${alvo}><span class="n">${s.extra ? '+' : esc(nome)}</span><span>${s.extra ? 'Série extra' : String(s.kg ?? '') !== '' ? esc(carga(s.kg)) + ' ' + un() : 'A fazer'}</span><span class="mut">${s.sync === 'erro' ? '<em>não salvou</em>' : ''}</span></button></li>`;
}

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

export function telaTreino() {
  const e = S.estado;
  if (!e.sessaoAtiva) {
    return `<h2 class="tit">Treino</h2>${subabas('treino', [['fichas', 'Fichas'], ['semana', 'Semana'], ['coach', 'Coach'], ['programa', 'Programa'], ['planejador', 'Planejador'], ['exercicios', 'Exercícios']])}${{ fichas, semana: telaSemana, coach: telaCoach, programa: telaPrograma, planejador: telaPlanejador, exercicios }[sub.treino]()}`;
  }
  const exs = emOrdem();
  if (!exs.length) return `<section class="card">${vazio('halter', 'Sessão sem exercícios', 'Confira a ficha.')}</section>`;
  const ex = exAtual(), i = exs.indexOf(ex), ativa = serieAtual(ex), rg = registros(exs), t = { vol: volume(rg) }, tot = exs.reduce((a, x) => a + alvoSeries(x), 0);
  const f = exs.reduce((a, x) => a + Math.min(feitasHoje(x), alvoSeries(x)), 0), prox = exs.slice(i + 1).concat(exs.slice(0, i)).find(x => !pronto(x));
  const h = (e.hist || {})[ex.exId], an = S.cfg && subDe(ex) ? null : analisarForca(h), encerrando = S.fila.some(x => x.tipo === 'encerrar');
  const tl = !!(subDe(ex) || {}).local, incr = fmt(passoKg(ex)) + ' ' + un(), info = infoEx(tl ? subDe(ex).exId : ex.exId, tl ? subDe(ex).nome : ex.nome), c = cron(), idN = tl ? subDe(ex).exId : ex.exId, nt = nota(idN);
  const prev = Math.round(exs.reduce((a, x) => a + Math.max(0, alvoSeries(x) - feitasHoje(x)) * ((x.descanso || 90) + 45), 0) / 60);
  return `<section class="placar"><div><b class="num">${f}<small>/${tot}</small></b><span>séries</span></div><div><b class="num" id="clk">${minutos()}</b><span>${c.desde ? 'em pausa' : 'minutos'}</span></div><div><b class="num">${fmt(Math.round(deKg(t.vol)))}</b><span>${un()} de volume</span></div></section>
  ${c.desde ? `<button class="bt pri" data-acao="pausar">${icone('play')}Retomar treino</button>` : ''}
  <div class="trilha">${exs.map((x, j) => `<button data-acao="focar" data-o="${x.ordem}" class="${x === ex ? 'on' : ''}" aria-label="${j + 1}. ${esc(x.nome)}, ${feitasHoje(x)} de ${alvoSeries(x)} séries" ${x === ex ? 'aria-current="step"' : ''}><i><u style="width:${Math.min(100, feitasHoje(x) * 100 / (alvoSeries(x) || 1))}%"></u></i></button>`).join('')}</div>
  <section class="exercicio"><p class="olho">Exercício ${i + 1} de ${exs.length}${(e.prsSessao || []).includes(ex.nome) ? ' <span class="pr">Recorde</span>' : ''}</p>
    <h2>${esc(tl ? subDe(ex).nome : ex.titulo || ex.nome)}</h2><p class="presc">${esc(ex.prescricao)}</p>
    ${!tl && ex.anterior ? `<p class="mut">${esc(ex.anterior)}</p>` : ''}${!tl && ex.meta ? `<p class="mut">Planilha: ${esc(ex.meta)}</p>` : ''}${alvoSeries(ex) < ex.series ? `<p class="alvo">${icone('info')}<span>${alvoSeries(ex) ? `Hoje: ${alvoSeries(ex)} de ${ex.series} séries` : 'Fora da versão curta de hoje'}.</span></p>` : ''}${coachHtml(ex)}${faixaTroca(ex)}
    ${an && an.estagnado ? `<p class="aviso">${icone('alerta')}<span>${an.semMelhora} sessões sem superar o melhor 1RM estimado (${fmt(deKg(an.melhor))} ${un()}).</span></p>` : ''}
    ${nt ? `<p class="mut">Nota: ${esc(nt)}</p>` : ''}
    <ol class="series">${todas(ex).filter(s => !tl || s.sub || s.ok || s.editando).map(s => serieHtml(ex, s, ativa)).join('')}</ol>
    ${tl ? '' : comparar(ex)}
    ${!ativa && prox ? `<button class="bt pri" data-acao="focar" data-o="${prox.ordem}">Próximo: ${esc(prox.nome)}</button>` : ''}
    <button class="bt" data-acao="descanso" data-o="${ex.ordem}">${icone('timer')}Descansar ${mmss(Number(prefs.descanso) || ex.descanso)}</button>
    ${formTroca(ex)}
    <details class="mais" data-d="opc"><summary>Opções do exercício</summary>
      <div class="lado"><button class="bt" data-acao="ajuste" data-s="-1" data-o="${ex.ordem}">−${incr} nas restantes</button><button class="bt" data-acao="ajuste" data-s="1" data-o="${ex.ordem}">+${incr} nas restantes</button></div>
      <button class="bt" data-acao="exec" data-o="${ex.ordem}">Execução: ${esc(ex.exec)}</button>
      <label class="f" for="nota-ex">Nota do exercício</label><textarea class="t" id="nota-ex" data-nota="${esc(idN)}" data-k="nota-ex" rows="2">${esc(nt)}</textarea>
      <div class="lado"><button class="bt" data-acao="reordenar" data-d="-1" data-o="${ex.ordem}" ${i ? '' : 'disabled'}>Fazer antes</button><button class="bt" data-acao="reordenar" data-d="1" data-o="${ex.ordem}" ${i < exs.length - 1 ? '' : 'disabled'}>Fazer depois</button></div></details>
    ${info ? `<details class="mais" data-d="info"><summary>Como executar</summary>${comoFazer(info)}</details>` : ''}
    ${an ? `<details class="mais" data-d="hist"><summary>Histórico de força</summary>${graficoForca(h, ex.nome)}</details>` : ''}
  </section>
  <nav class="lado" aria-label="Exercícios"><button class="bt" data-acao="focar" data-o="${i ? exs[i - 1].ordem : ''}" ${i ? '' : 'disabled'}>${icone('voltar')}Anterior</button><button class="bt" data-acao="focar" data-o="${exs[i + 1] ? exs[i + 1].ordem : ''}" ${exs[i + 1] ? '' : 'disabled'}>Seguinte${icone('ir')}</button></nav>
  <section class="card"><p class="mut">${prev ? `Cerca de ${prev} min para terminar.` : 'Todas as séries feitas.'}</p>${c.alvo ? '<button class="bt" data-acao="curta">Voltar à sessão completa</button>' : f < tot && !semanaLeve() ? `<p class="f">Pouco tempo? Priorizar os grupos em</p><div class="lado">${[20, 30, 45].map(m => `<button class="bt" data-acao="curta" data-min="${m}">${m} min</button>`).join('')}</div>` : ''}<label class="f" for="nota-sessao">Observação da sessão</label><textarea class="t" id="nota-sessao" data-nota-sessao data-k="nota-sessao" rows="2">${esc(c.obs)}</textarea>
    ${c.desde ? '' : `<button class="bt" data-acao="pausar">${icone('pausa')}Pausar treino</button>`}</section>
  <button class="bt ${f >= tot ? 'pri' : 'sutil'}" data-acao="encerrar" ${encerrando ? 'disabled' : ''}>${encerrando ? 'Encerrando…' : 'Encerrar sessão'}</button>`;
}
