import { S, ls } from '../estado.js';
import { D } from '../dados.js';
import { esc, icone, barra } from '../ui.js';
import { perfil } from '../prefs.js';
import { agendaEm, semanaAtual, deload, semanaLeve, diasParado, alvoSeries, feitasHoje, semanaPrograma, maisDias } from '../plano.js';
import { e as lista } from './semana.js';
import { cartaoHoje } from './lembretes.js';
import { resumoSemana } from './programa.js';
import { missoes, normalAgenda, prontidao } from '../analise.js';
import { plural, chaveDia, dia, somaDias } from '../dominio.js';

export const agendaTexto = a => a ? [normalAgenda(a.musculacao), normalAgenda(a.cardio)].filter(Boolean).join(' + ') || 'Descanso' : '';
export const amanha = p => agendaTexto(agendaEm(maisDias(p.hoje, 1)));

function semana(p) {
  const cal = p.calendario || {}, ini = dia(p.inicioSemana);
  return ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((nome, i) => {
    const k = chaveDia(somaDias(ini, i)), f = cal[k] || 0, a = agendaEm(k);
    const marca = (feito, plano, c) => `<i class="${c} ${feito ? 'feito' : plano ? 'plano' : ''}"></i>`;
    const fez = [f & 2 && 'força', f & 1 && 'cardio'].filter(Boolean).join(' e ');
    return `<div class="${k === p.hoje ? 'hoje' : ''}" role="img" aria-label="${nome}: ${fez ? 'feito ' + fez : 'planejado ' + esc(agendaTexto(a) || 'nada')}"><span>${nome}</span>${marca(f & 2, normalAgenda(a.musculacao), 'forca')}${marca(f & 1, normalAgenda(a.cardio), 'cardio')}</div>`;
  }).join('');
}

export const listaMissoes = l => `<ul class="missoes">${l.map(m => `<li class="${m.a >= m.b ? 'ok' : ''}">${icone(m.a >= m.b ? 'check' : 'alvo')}<div><div class="meta"><span>${esc(m.t)}</span><b class="num">${Math.min(m.a, m.b)}/${m.b}</b></div>${m.b > 1 ? barra(m.a, m.b, esc(m.t)) : ''}</div></li>`).join('')}</ul>`;
export const minhasMissoes = p => missoes({ p, d: D, hoje: p.hoje, agendaHoje: agendaEm(p.hoje), metaProt: Number(perfil.prot) || 0 });

export function telaInicio() {
  const e = S.estado, p = e.painel;
  if (!p) return `<section class="card">Sem dados do painel ainda.</section>`;
  const ag = agendaEm(p.hoje), aberto = semanaAtual().aberto, parado = diasParado(), fMusc = p.musculacaoHoje || !ag.musculacao, fCardio = p.cardioHoje || !ag.cardio, rec = D.recuperacao.find(x => x.data === p.hoje), pr = rec && prontidao(rec), tudo = fMusc && fCardio;
  const risco = p.sequencia > 0 && p.sequenciaViva && !p.musculacaoHoje && !p.cardioHoje && !tudo && new Date().getHours() >= 16;
  let hero;
  if (e.sessaoAtiva) {
    const tot = e.exercicios.reduce((a, x) => a + alvoSeries(x), 0), f = e.exercicios.reduce((a, x) => a + Math.min(feitasHoje(x), alvoSeries(x)), 0);
    hero = `<p class="olho">Em andamento</p><h2>${esc(e.plano)}</h2><p>${f} de ${tot} séries registradas</p><button class="bt pri" data-acao="ir" data-aba="treino">Continuar treino</button>`;
  } else if (!S.cfg && !e.planos.length) hero = `<p class="olho">Primeiros passos</p><h2>Monte sua ficha</h2><p>Crie os treinos no Planejador e escolha os dias em Semana.</p><button class="bt pri" data-acao="ir" data-aba="treino" data-sub="planejador">Criar ficha</button><button class="bt" data-acao="ir" data-aba="perfil" data-sub="ajustes">Já tenho dados: importar</button>`;
  else if (tudo) hero = `<p class="olho">Hoje</p><h2>${p.musculacaoHoje || p.cardioHoje ? 'Tudo feito por hoje' : 'Dia de descanso'}</h2><p>Amanhã: ${esc(amanha(p))}</p>`;
  else {
    hero = `<p class="olho">Treino de hoje</p><h2>${esc(!fMusc ? ag.musculacao : 'Cardio')}</h2>${!fCardio ? `<p>${!fMusc ? 'Cardio: ' : ''}${esc(ag.cardio)}</p>` : ''}`
      + (!fMusc ? `<button class="bt pri" data-acao="carregar" data-plano="${esc(ag.musculacao)}">Iniciar treino</button>` : '')
      + (!fCardio ? `<button class="bt ${fMusc ? 'pri' : ''}" data-acao="ir" data-aba="cardio">Registrar cardio</button>` : '');
  }
  return `${perfil.nome ? `<p class="mut">Olá, ${esc(perfil.nome)}.</p>` : ''}<section class="hero">${hero}</section>
  ${pr ? `<p class="alvo">${icone('pulso')}<span>Prontidão ${pr.n}: ${pr.txt}</span></p>` : ''}
  ${!S.cfg && !e.sessaoAtiva && D.sessoes.length && Date.now() - ls.get('backupEm', 0) > 14 * 864e5 ? `<p class="aviso">${icone('alerta')}<span>Seus treinos existem só neste aparelho e o último backup tem mais de 14 dias.</span></p><button class="bt" data-acao="backup">Baixar backup</button>` : ''}
  ${risco ? `<p class="aviso">${icone('alerta')}<span>Sequência de ${plural(p.sequencia, 'dia', 'dias')} em aberto: qualquer treino ou cardio de hoje a mantém.</span></p>` : ''}
  ${!e.sessaoAtiva && aberto.length ? `<section class="card"><h3>${esc(lista(aberto))} ${aberto.length > 1 ? 'ficaram' : 'ficou'} para trás</h3><p class="mut">Encaixe em outro dia, continue a sequência ou dispense nesta semana.</p><button class="bt pri" data-acao="ir" data-aba="treino" data-sub="semana">Reorganizar a semana</button></section>` : ''}
  ${!e.sessaoAtiva && (parado >= 10 || semanaLeve() || deload().indicar) ? `<p class="alvo">${icone('alvo')}<span>${semanaLeve() ? 'Semana leve em andamento.' : parado >= 10 ? `${parado} dias sem treinar força: o Coach reduziu as cargas de retorno.` : 'O Coach recomenda uma semana leve.'}</span></p>` : ''}
  ${semanaPrograma() ? `<p class="alvo">${icone('sobe')}<span>${esc(resumoSemana(semanaPrograma()))}.</span></p>` : ''}
  ${e.sessaoAtiva ? '' : `<div class="lado"><button class="bt" data-acao="ir" data-aba="treino" data-sub="coach">Ver o Coach</button><button class="bt" data-acao="ir" data-aba="treino" data-sub="programa">${perfil.programa ? 'Ver o programa' : 'Montar programa'}</button></div>`}
  ${cartaoHoje()}
  <section class="card"><h3>Missões de hoje</h3>${listaMissoes(minhasMissoes(p).dia)}<div class="lado">${rec ? '' : '<button class="bt" data-acao="ir" data-aba="perfil" data-sub="recuperacao">Registrar recuperação</button>'}<button class="bt" data-acao="ir" data-aba="perfil" data-sub="nutricao">Registrar refeição</button></div></section>
  <section class="card"><h3>Semana</h3><div class="semana">${semana(p)}</div>
    <div class="legenda"><span><i class="forca"></i>Força</span><span><i class="cardio"></i>Cardio</span><span><i class="plano"></i>Planejado</span></div>
    <div class="meta"><span>Treinos de força</span><b>${p.sessoesSemana}/${p.metaSessoes}</b></div>${barra(p.sessoesSemana, p.metaSessoes, 'Treinos de força')}
    <div class="meta"><span>Cardio</span><b>${p.cardioSemana}/${p.metaCardio} min</b></div>${barra(p.cardioSemana, p.metaCardio, 'Minutos de cardio')}${e.sessaoAtiva ? '' : '<button class="bt" data-acao="ir" data-aba="treino" data-sub="semana">Mudar dias de treino</button>'}</section>
  <section class="card seq">${icone('chama')}<div><b class="num">${p.sequencia}</b> ${p.sequencia === 1 ? 'dia seguido' : 'dias seguidos'}<p class="mut">${esc(p.mensagem)}</p><p class="mut">Descanso planejado faz parte do plano.</p></div></section>`;
}
