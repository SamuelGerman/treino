import { S } from '../estado.js';
import { D } from '../dados.js';
import { esc, icone, barra } from '../ui.js';
import { perfil } from '../prefs.js';
import { missoes, normalAgenda, prontidao } from '../analise.js';
import { feitas, plural, chaveDia, dia, somaDias, diaSemana } from '../dominio.js';

export const agendaTexto = a => a ? [normalAgenda(a.musculacao), normalAgenda(a.cardio)].filter(Boolean).join(' + ') || 'Descanso' : '';
export const amanha = p => agendaTexto((S.estado.agenda || [])[(diaSemana(dia(p.hoje)) + 1) % 7]);

function semana(p) {
  const cal = p.calendario || {}, ini = dia(p.inicioSemana);
  return ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((nome, i) => {
    const k = chaveDia(somaDias(ini, i)), f = cal[k] || 0, a = (S.estado.agenda || [])[i] || {};
    const marca = (feito, plano, c) => `<i class="${c} ${feito ? 'feito' : plano ? 'plano' : ''}"></i>`;
    const fez = [f & 2 && 'força', f & 1 && 'cardio'].filter(Boolean).join(' e ');
    return `<div class="${k === p.hoje ? 'hoje' : ''}" role="img" aria-label="${nome}: ${fez ? 'feito ' + fez : 'planejado ' + esc(agendaTexto(a) || 'nada')}"><span>${nome}</span>${marca(f & 2, normalAgenda(a.musculacao), 'forca')}${marca(f & 1, normalAgenda(a.cardio), 'cardio')}</div>`;
  }).join('');
}

export const listaMissoes = l => `<ul class="missoes">${l.map(m => `<li class="${m.a >= m.b ? 'ok' : ''}">${icone(m.a >= m.b ? 'check' : 'alvo')}<div><div class="meta"><span>${esc(m.t)}</span><b class="num">${Math.min(m.a, m.b)}/${m.b}</b></div>${m.b > 1 ? barra(m.a, m.b, esc(m.t)) : ''}</div></li>`).join('')}</ul>`;
export const minhasMissoes = p => missoes({ p, d: D, hoje: p.hoje, agendaHoje: (S.estado.agenda || [])[diaSemana(dia(p.hoje))], metaProt: Number(perfil.prot) || 0 });

export function telaInicio() {
  const e = S.estado, p = e.painel;
  if (!p) return `<section class="card">Sem dados do painel ainda.</section>`;
  const fMusc = p.musculacaoHoje || !normalAgenda(p.planoHoje), fCardio = p.cardioHoje || !normalAgenda(p.cardioPlanoHoje), rec = D.recuperacao.find(x => x.data === p.hoje), pr = rec && prontidao(rec), tudo = fMusc && fCardio;
  const risco = p.sequencia > 0 && p.sequenciaViva && !p.musculacaoHoje && !p.cardioHoje && !tudo && new Date().getHours() >= 16;
  let hero;
  if (e.sessaoAtiva) {
    const tot = e.exercicios.reduce((a, x) => a + x.series, 0), f = e.exercicios.reduce((a, x) => a + Math.min(feitas(x), x.series), 0);
    hero = `<p class="olho">Em andamento</p><h2>${esc(e.plano)}</h2><p>${f} de ${tot} séries registradas</p><button class="bt pri" data-acao="ir" data-aba="treino">Continuar treino</button>`;
  } else if (tudo) hero = `<p class="olho">Hoje</p><h2>${p.musculacaoHoje || p.cardioHoje ? 'Tudo feito por hoje' : 'Dia de descanso'}</h2><p>Amanhã: ${esc(amanha(p))}</p>`;
  else {
    hero = `<p class="olho">Treino de hoje</p><h2>${esc(!fMusc ? p.planoHoje : 'Cardio')}</h2>${!fCardio ? `<p>${!fMusc ? 'Cardio: ' : ''}${esc(p.cardioPlanoHoje)}</p>` : ''}`
      + (!fMusc ? `<button class="bt pri" data-acao="carregar" data-plano="${esc(p.planoHoje)}">Iniciar treino</button>` : '')
      + (!fCardio ? `<button class="bt ${fMusc ? 'pri' : ''}" data-acao="ir" data-aba="cardio">Registrar cardio</button>` : '');
  }
  return `${perfil.nome ? `<p class="mut">Olá, ${esc(perfil.nome)}.</p>` : ''}<section class="hero">${hero}</section>
  ${pr ? `<p class="alvo">${icone('pulso')}<span>Prontidão ${pr.n}: ${pr.txt}</span></p>` : ''}
  ${risco ? `<p class="aviso">${icone('alerta')}<span>Sequência de ${plural(p.sequencia, 'dia', 'dias')} em aberto: qualquer treino ou cardio de hoje a mantém.</span></p>` : ''}
  <section class="card"><h3>Missões de hoje</h3>${listaMissoes(minhasMissoes(p).dia)}<div class="lado">${rec ? '' : '<button class="bt" data-acao="ir" data-aba="perfil" data-sub="recuperacao">Registrar recuperação</button>'}<button class="bt" data-acao="ir" data-aba="perfil" data-sub="nutricao">Registrar refeição</button></div></section>
  <section class="card"><h3>Semana</h3><div class="semana">${semana(p)}</div>
    <div class="legenda"><span><i class="forca"></i>Força</span><span><i class="cardio"></i>Cardio</span><span><i class="plano"></i>Planejado</span></div>
    <div class="meta"><span>Treinos de força</span><b>${p.sessoesSemana}/${p.metaSessoes}</b></div>${barra(p.sessoesSemana, p.metaSessoes, 'Treinos de força')}
    <div class="meta"><span>Cardio</span><b>${p.cardioSemana}/${p.metaCardio} min</b></div>${barra(p.cardioSemana, p.metaCardio, 'Minutos de cardio')}</section>
  <section class="card seq">${icone('chama')}<div><b class="num">${p.sequencia}</b> ${p.sequencia === 1 ? 'dia seguido' : 'dias seguidos'}<p class="mut">${esc(p.mensagem)}</p><p class="mut">Descanso planejado faz parte do plano.</p></div></section>`;
}
