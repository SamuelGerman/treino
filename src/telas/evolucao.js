import { S } from '../estado.js';
import { D } from '../dados.js';
import { esc, icone, vazio, barra, grafico, numeros, seletor, sub, subabas } from '../ui.js';
import { un, deKg } from '../prefs.js';
import { infoEx } from '../catalogo.js';
import { listaMissoes, minhasMissoes, nomeEx, textoForca } from './inicio.js';
import { volumeSemanal, seriesPorGrupo, recordes, aderencia, resumoPeriodo, insightsExtra, normalAgenda, segunda } from '../analise.js';
import { fmt, plural, dia, chaveDia, somaDias, diaSemana, analisarForca, porSemana, insights, respostaForca, CONQUISTAS } from '../dominio.js';
import { agendaEm } from '../plano.js';
import { graficoForca, rotuloHist } from './treino.js';

export const filtro = { mes: 0, tipo: '3', rel: 'semana' };

const nomes = () => Object.fromEntries(Object.keys(S.estado.hist || {}).map(id => [id, nomeEx(id)]));
const curto = k => k.slice(8) + '/' + k.slice(5, 7), kg = v => fmt(Math.round(deKg(v) * 10) / 10);
// Resposta por exercício; tocar abre o gráfico
function exercicio(r) {
  const h = S.estado.hist[r.id], a = analisarForca(h), nome = nomeEx(r.id);
  return `<details class="mais" data-forca="${esc(r.id)}" data-d="forca-${esc(r.id)}"><summary><span>${esc(nome)}</span>${textoForca(r)}</summary>${r.n < 3
    ? `<p>${h.map(x => kg(Number(x[1])) + ' ' + un()).join(', depois ')}. O gráfico aparece com três treinos.</p>`
    : `${graficoForca(h, nome)}<p class="mut">1RM estimado, em ${un()}. Melhor marca: ${kg(a.melhor)} ${un()}${a.semMelhora ? `, há ${plural(a.semMelhora, 'treino', 'treinos')}` : ', no último treino'}.</p>`}</details>`;
}
function forca(p) {
  const l = respostaForca(S.estado.hist, p.hoje), com = l.filter(r => !['poucos', 'antigo'].includes(r.estado)), n = s => com.filter(r => r.estado === s).length, sobe = n('subiu'), para = n('parou');
  if (!l.length) return `<section class="card">${vazio('sobe', 'Ainda sem curva de força', 'Ela aparece depois de três treinos do mesmo exercício.')}</section>`;
  // quem subiu mais e quem parou aparecem primeiro; o resto fica a um toque
  const ver = l.length <= 7 ? l : [...com.filter(r => r.estado === 'subiu').slice(0, 4), ...com.filter(r => r.estado === 'parou').slice(0, 3)], resto = l.filter(r => !ver.includes(r));
  return `<section class="hero"><h2>${!com.length ? 'Faltam treinos para comparar' : sobe ? `${sobe} de ${plural(com.length, 'exercício subiu', 'exercícios subiram')}` : 'Nenhum exercício subiu'}</h2><p>${com.length ? `Nas últimas 8 semanas, pelo 1RM estimado.${para ? ` ${para === 1 ? '1 parou' : para + ' pararam'}.` : ''}` : 'A resposta aparece com três treinos do mesmo exercício.'}</p></section>
    <section class="respostas">${ver.map(exercicio).join('')}${resto.length ? `<details class="mais resto" data-d="forca-resto"><summary>${ver.length ? 'Mais ' : ''}${plural(resto.length, 'exercício', 'exercícios')}</summary>${resto.map(exercicio).join('')}</details>` : ''}</section>`;
}

function calendario(p) {
  const cal = p.calendario || {}, h = dia(p.hoje), m = new Date(h.getFullYear(), h.getMonth() + filtro.mes, 1, 12);
  const fim = new Date(m.getFullYear(), m.getMonth() + 1, 0, 12), pri = Object.keys(cal).sort()[0], mesK = chaveDia(m).slice(0, 7);
  let cel = '<i></i>'.repeat(diaSemana(m)), forcaD = 0, cardioD = 0;
  for (let d = m; d <= fim; d = somaDias(d, 1)) {
    const k = chaveDia(d), f = (cal[k] || 0) & filtro.tipo, a = agendaEm(k), pl = (normalAgenda(a.musculacao) ? 2 : 0) | (normalAgenda(a.cardio) ? 1 : 0), falta = pl & filtro.tipo & ~f && !(pri && k < pri); if (f & 2) forcaD++; if (f & 1) cardioD++;
    cel += `<span class="c${f} ${k === p.hoje ? 'hoje' : ''} ${k > p.hoje ? 'fut' : ''} ${falta ? 'pl' : ''}" role="img" aria-label="${d.getDate()}: ${['sem registro', 'cardio', 'força', 'força e cardio'][f]}${falta ? ', planejado: ' + ['', 'cardio', 'força', 'força e cardio'][pl & filtro.tipo] : ''}">${d.getDate()}</span>`;
  }
  return `${seletor('f-tipo', 'Mostrar', [['3', 'Força e cardio'], ['2', 'Só força'], ['1', 'Só cardio']], filtro.tipo)}<div class="mes"><button class="bi" data-acao="mes" data-d="-1" aria-label="Mês anterior" ${pri && pri.slice(0, 7) < mesK ? '' : 'disabled'}>${icone('voltar')}</button><b>${m.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</b><button class="bi" data-acao="mes" data-d="1" aria-label="Próximo mês" ${filtro.mes < 0 ? '' : 'disabled'}>${icone('ir')}</button></div>
    <div class="cal">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(x => `<small aria-hidden="true">${x}</small>`).join('')}${cel}</div>
    <div class="legenda"><span><i class="forca"></i>Força: ${plural(forcaD, 'dia', 'dias')}</span><span><i class="cardio"></i>Cardio: ${plural(cardioD, 'dia', 'dias')}</span><span><i class="plano"></i>Planejado e não feito</span></div>`;
}

export function telaEvolucao() {
  if (!S.estado.painel) return `<section class="card">${vazio('sobe', 'Sem dados ainda', 'Registre um treino para começar.')}</section>`;
  return `<h2 class="tit">Evolução</h2>${subabas('evolucao', [['resumo', 'Resumo'], ['forca', 'Força'], ['calendario', 'Calendário'], ['relatorios', 'Relatórios'], ['conquistas', 'Conquistas']])}
  ${{ resumo, forca: telaForca, calendario: telaCalendario, relatorios, conquistas }[sub.evolucao](S.estado.painel)}`;
}
function resumo(p) {
  const n = nomes(), e = S.estado, ins = insights(p, e.hist, n, []).concat(insightsExtra({ hist: e.hist, nomes: n, sessoes: D.sessoes, cal: p.calendario, hoje: p.hoje })).sort((a, b) => (b.tom === 'atencao') - (a.tom === 'atencao')).slice(0, 6);
  const sem = porSemana(p.calendario || {}, p.inicioSemana, 13), vol = volumeSemanal(D.sessoes, p.hoje, 12), ad = aderencia(p.calendario, agendaEm, p.hoje, 28), ic = { bom: 'sobe', atencao: 'alerta', neutro: 'info' };
  return `${forca(p)}
  ${sem.length ? `<section class="card"><h3>Treinei quantas vezes por semana?</h3>${grafico({ tipo: 'barra', unidade: 'treinos', nome: 'Treinos de força por semana', meta: p.metaSessoes, pontos: sem.map(s => ({ r: curto(s.ini), v: s.forca })) })}<p class="mut">Linha tracejada: meta de ${p.metaSessoes} por semana. Semanas com meta cumprida: ${p.semanasMeta}.</p></section>` : ''}
  <section class="card"><h3>Plano cumprido em 4 semanas</h3>${isNaN(ad.pct) ? '<p class="mut">Ainda sem dias suficientes.</p>' : `<div class="destaque"><b class="num">${Math.round(ad.pct)}%</b><span class="mut">${ad.feito} de ${ad.plan} atividades planejadas</span></div>${barra(ad.pct, 100, 'Plano cumprido')}`}</section>
  ${numeros([[p.sessoesTotal, 'sessões'], [p.seriesTotal, 'séries'], [fmt(p.volumeTotal / 1000) + ' t', 'volume total'], [p.prsTotal, 'recordes']])}
  ${ins.length ? `<section class="card"><h3>O que os dados mostram</h3><ul class="ins">${ins.map(x => `<li class="${x.tom}">${icone(ic[x.tom])}<span>${esc(x.txt)}</span></li>`).join('')}</ul></section>` : ''}
  ${vol.length > 1 ? `<section class="card"><h3>Quanto levantei por semana?</h3>${grafico({ tipo: 'barra', unidade: un(), nome: 'Volume por semana', pontos: vol.map(s => ({ r: curto(s.ini), v: Math.round(deKg(s.vol)) })) })}<p class="mut">Carga vezes repetições, em ${un()}. Sessões registradas neste aparelho. A última barra é a semana em curso.</p></section>` : ''}
  <button class="bt" data-acao="atualizar">Atualizar dados</button>`;
}
function telaForca(p) {
  const pri = D.sessoes.find(s => s.data >= chaveDia(somaDias(dia(p.hoje), -27))), nSem = pri ? Math.max(1, Math.ceil(((dia(p.hoje) - dia(pri.data)) / 864e5 + 1) / 7)) : 1;
  const rs = recordes(S.estado.hist, nomes()).slice(0, 10), g = seriesPorGrupo(D.sessoes.filter(s => s.data >= chaveDia(somaDias(dia(p.hoje), -27))), x => x.grupo || (infoEx(x.exId, x.nome) || {}).grupo), mx = Math.max(24, g.length ? g[0][1] / nSem : 0);
  return `<section class="card"><h3>Próximos aumentos de carga</h3>${p.aumentos && p.aumentos.length ? `<ul class="lista">${p.aumentos.map(a => `<li><span>${esc(a.exercicio)}</span><b>${kg(a.de)} para ${kg(a.para)} ${un()}</b></li>`).join('')}</ul>` : '<p class="mut">Nenhum exercício atingiu o critério de aumento.</p>'}</section>
  ${g.length ? `<section class="card"><h3>Estou treinando o bastante cada músculo?</h3><p class="mut">Séries diretas por semana, média das últimas ${nSem} semanas. A faixa clara vai de 6 a 20, a mesma referência do Coach.</p>${g.map(([n, v]) => { const m = Math.round(v / nSem * 10) / 10; return `<div class="meta"><span>${esc(n)}${m < 6 ? ' <small class="mut">abaixo da faixa</small>' : m > 20 ? ' <small class="mut">acima da faixa</small>' : ''}</span><b class="num">${fmt(m)}</b></div><div class="faixa" aria-hidden="true"><u style="left:${600 / mx}%;width:${1400 / mx}%"></u><i style="width:${m * 100 / mx}%"></i></div>`; }).join('')}</section>` : ''}
  <section class="card"><h3>Histórico de recordes</h3>${rs.length ? `<ul class="lista">${rs.map(r => `<li><span>${esc(r.nome)}<br><small class="mut">${esc(rotuloHist(r.q, r.i))}</small></span><b>${kg(r.de)} para ${kg(r.v)} ${un()}</b></li>`).join('')}</ul><p class="mut">1RM estimado.</p>` : '<p class="mut">Os recordes aparecem a partir da segunda sessão de cada exercício.</p>'}</section>`;
}
const telaCalendario = p => `<section class="card">${calendario(p)}</section>`;
function relatorios(p) {
  const h = dia(p.hoje), t = filtro.rel, M = { mes: 1, trimestre: 3 }[t];
  const ini = M ? chaveDia(new Date(h.getFullYear(), h.getMonth() - M + 1, 1, 12)) : segunda(p.hoje), corridos = Math.round((h - dia(ini)) / 864e5);
  const antI = M ? chaveDia(new Date(h.getFullYear(), h.getMonth() - 2 * M + 1, 1, 12)) : chaveDia(somaDias(dia(ini), -7)), limite = chaveDia(somaDias(dia(ini), -1));
  let antF = chaveDia(somaDias(dia(antI), corridos)); if (antF > limite) antF = limite;
  const cal = p.calendario || {}, a = resumoPeriodo(D, cal, ini, p.hoje), b = resumoPeriodo(D, cal, antI, antF), kc = Object.keys(cal).filter(k => cal[k]).sort()[0];
  const lin = (r, k, f, desde) => { const x = a[k], y = b[k], tem = desde && desde <= antI; return `<tr><th scope="row">${r}</th><td>${isNaN(x) ? '–' : f(x)}</td><td>${!tem || isNaN(y) ? 'sem dados' : f(y)}</td></tr>`; };
  const ds = D.sessoes[0] && D.sessoes[0].data, dc = D.cardio[0] && D.cardio[0].data, parados = Object.entries(S.estado.hist || {}).filter(([, x]) => (analisarForca(x) || {}).estagnado).map(([id]) => nomeEx(id));
  const melhores = Object.entries(S.estado.hist || {}).map(([id, x]) => [nomeEx(id), analisarForca(x)]).filter(x => x[1] && x[1].pct > 0).sort((x, y) => y[1].pct - x[1].pct).slice(0, 5);
  return `<section class="card">${seletor('f-rel', 'Período', [['semana', 'Esta semana'], ['mes', 'Este mês'], ['trimestre', 'Trimestre']], t)}
    <table class="rel"><thead><tr><th></th><th>Agora</th><th>Antes</th></tr></thead><tbody>${lin('Treinos de força', 'forca', fmt, kc)}${lin('Volume', 'vol', v => fmt(Math.round(deKg(v))) + ' ' + un(), ds)}${lin('Tempo médio', 'min', v => v + ' min', ds)}${lin('Cardio', 'cardio', v => fmt(v) + ' min', dc)}${lin('Distância', 'km', v => fmt(v) + ' km', dc)}</tbody></table>
    <p class="mut">Compara o mesmo número de dias: ${curto(ini)} a ${curto(p.hoje)} com ${curto(antI)} a ${curto(antF)}. Volume, tempo e cardio usam os registros deste aparelho; importe o histórico em Perfil, Ajustes.</p></section>
  <section class="card"><h3>Melhores desempenhos</h3>${melhores.length ? `<ul class="lista">${melhores.map(([n, x]) => `<li><span>${esc(n)}</span><b>+${fmt(Math.round(x.pct * 10) / 10)}%</b></li>`).join('')}</ul>` : '<p class="mut">Sem evolução registrada ainda.</p>'}</section>
  <section class="card"><h3>Exercícios estagnados</h3>${parados.length ? `<ul class="lista">${parados.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '<p class="mut">Nenhum no momento.</p>'}</section>`;
}
function conquistas(p) {
  const g = CONQUISTAS.filter(c => c[2](p)), m = minhasMissoes(p), falta = Math.max(0, p.xpProximoNivel - p.xp);
  return `<section class="card"><h3>Nível ${p.nivel}: ${esc(p.titulo)}</h3>${barra(p.xp - p.xpInicioNivel, p.xpProximoNivel - p.xpInicioNivel, 'Progresso do nível')}<p class="mut">${p.xp} XP. Faltam ${falta} para o próximo nível. Sequência atual: ${plural(p.sequencia, 'dia', 'dias')}, recorde ${p.recorde}.</p></section>
  <section class="card"><h3>Desafios da semana</h3>${listaMissoes(m.semana)}</section><section class="card"><h3>Desafios do mês</h3>${listaMissoes(m.mes)}</section>
  <section class="card"><h3>Conquistas <small>${g.length} de ${CONQUISTAS.length}</small></h3><div class="badges">${CONQUISTAS.map(c => `<div class="${g.includes(c) ? 'on' : ''}"><b aria-hidden="true">${c[0]}</b>${c[1]}${g.includes(c) ? '' : '<span class="so-leitor"> (bloqueada)</span>'}</div>`).join('')}</div></section>`;
}
