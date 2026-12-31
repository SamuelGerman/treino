import { S, ls } from '../estado.js';
import { D } from '../dados.js';
import { esc, icone, barra, anilhas } from '../ui.js';
import { perfil, un, deKg } from '../prefs.js';
import { infoEx } from '../catalogo.js';
import { agendaEm, semanaAtual, deload, semanaLeve, diasParado, alvoSeries, feitasHoje, semanaPrograma, maisDias, ficha, sugestao, ultima } from '../plano.js';
import { e as lista } from './semana.js';
import { cartaoHoje } from './lembretes.js';
import { resumoSemana } from './programa.js';
import { missoes, normalAgenda, prontidao } from '../analise.js';
import { num, fmt, plural, chaveDia, dia, somaDias, respostaForca } from '../dominio.js';

export const agendaTexto = a => a ? [normalAgenda(a.musculacao), normalAgenda(a.cardio)].filter(Boolean).join(' + ') || 'Descanso' : '';
export const amanha = p => agendaTexto(agendaEm(maisDias(p.hoje, 1)));

// Semana na barra: anilha alta é força, baixa é cardio; cheia quando foi feita
function semana(p) {
  const cal = p.calendario || {}, ini = dia(p.inicioSemana);
  return ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((nome, i) => {
    const k = chaveDia(somaDias(ini, i)), f = cal[k] || 0, a = agendaEm(k), l = [];
    if (f & 2 || normalAgenda(a.musculacao)) l.push({ h: 56, c: f & 2 ? 'cheia' : '' });
    if (f & 1 || normalAgenda(a.cardio)) l.push({ h: 32, c: 'cardio' + (f & 1 ? ' cheia' : '') });
    const fez = [f & 2 && 'força', f & 1 && 'cardio'].filter(Boolean).join(' e ');
    return `<div class="${k === p.hoje ? 'hoje' : ''}" role="img" aria-label="${nome}: ${fez ? 'feito ' + fez : 'planejado ' + esc(agendaTexto(a) || 'nada')}"><div style="width:${l.length * 16}px">${l.length ? anilhas(l) : ''}</div><span>${nome}</span></div>`;
  }).join('');
}

export const listaMissoes = l => `<ul class="missoes">${l.map(m => `<li class="${m.a >= m.b ? 'ok' : ''}">${icone(m.a >= m.b ? 'check' : 'alvo')}<div><div class="meta"><span>${esc(m.t)}</span><b class="num">${Math.min(m.a, m.b)}/${m.b}</b></div>${m.b > 1 ? barra(m.a, m.b, esc(m.t)) : ''}</div></li>`).join('')}</ul>`;
export const minhasMissoes = p => missoes({ p, d: D, hoje: p.hoje, agendaHoje: agendaEm(p.hoje), metaProt: Number(perfil.prot) || 0 });

// ===== você está mais forte? =====
const kg = v => fmt(Math.round(deKg(v) * 10) / 10) + ' ' + un();
export const textoForca = r => ({ subiu: () => `<b class="bom">+${kg(r.dif)}${r.semanas ? ' em ' + plural(r.semanas, 'semana', 'semanas') : ''}</b>`, parou: () => `<b>igual há ${plural(r.sem, 'treino', 'treinos')}</b>`, caiu: () => `<b>−${kg(-r.dif)}${r.semanas ? ' em ' + plural(r.semanas, 'semana', 'semanas') : ''}</b>`, igual: () => '<b>igual</b>', poucos: () => `<span class="mut">${plural(r.n, 'treino', 'treinos')} até agora</span>`, antigo: () => '<span class="mut">sem treino recente</span>' }[r.estado]());
export const nomeEx = id => S.nomes[id] || (infoEx(id) || {}).nome || id;
function maisForte(p) {
  const l = respostaForca(S.estado.hist, p.hoje).filter(r => !['poucos', 'antigo'].includes(r.estado)), sobe = l.filter(r => r.estado === 'subiu'), resto = l.filter(r => r.estado !== 'subiu');
  if (!l.length) return D.sessoes.length ? '<section><h3>Você está mais forte?</h3><p class="mut">A resposta aparece depois de três treinos do mesmo exercício.</p></section>' : '';
  const ver = [...sobe.slice(0, resto.length ? 2 : 3), ...resto].slice(0, 3);
  return `<section><h3>Você está mais forte?</h3><p>${sobe.length ? `${sobe.length} de ${plural(l.length, 'exercício subiu', 'exercícios subiram')} nas últimas semanas.` : 'Nenhum exercício subiu nas últimas semanas.'}</p>
    <ul class="lista">${ver.map(r => `<li><button class="linha-bt" data-acao="ver-forca" data-id="${esc(r.id)}"><span>${esc(nomeEx(r.id))}</span>${textoForca(r)}</button></li>`).join('')}</ul><button class="link" data-acao="ir" data-aba="evolucao" data-sub="resumo">Ver todos os exercícios</button></section>`;
}

// ===== treino do dia =====
function cargas(plano) {
  const f = ficha(plano); if (!f || !f.length) return '<p>As cargas aparecem depois da primeira vez.</p>';
  const series = f.reduce((a, e) => a + (semanaLeve() ? Math.ceil(e.series / 2) : e.series), 0), min = Math.round(f.reduce((a, e) => a + (semanaLeve() ? Math.ceil(e.series / 2) : e.series) * ((e.descanso || 90) + 45), 0) / 300) * 5;
  const l = f.map(e => { const d = sugestao(e, false), u = ultima(e, false), antes = Math.max(...u.map(s => num(s.kg))); return { e, d, antes, muda: !!d && u.length > 0 && d.kg !== antes }; }).sort((a, b) => b.muda - a.muda);
  return `<p>${plural(f.length, 'exercício', 'exercícios')}, ${plural(series, 'série', 'séries')}, cerca de ${min} min</p><ul class="lista">${l.slice(0, 3).map(({ e, d, antes, muda }) => `<li><span>${esc(e.nome)}</span>${d ? `<b class="${muda && d.kg > antes ? 'bom' : ''}">${muda ? fmt(deKg(antes)) + ' para ' : ''}${fmt(deKg(d.kg))} ${un()}</b>` : '<span class="mut">primeira vez</span>'}</li>`).join('')}</ul><button class="link" data-acao="ir" data-aba="treino" data-sub="coach">${f.length > 3 ? `Ver as cargas dos ${f.length} exercícios` : 'Ver o porquê das cargas'}</button>`;
}
const situacao = () => { const p = S.estado.painel, ag = agendaEm(p.hoje); return { p, ag, fMusc: p.musculacaoHoje || !ag.musculacao, fCardio: p.cardioHoje || !ag.cardio }; };
export function docaInicio() {
  const e = S.estado; if (!e.painel) return '';
  if (e.sessaoAtiva) return '<button class="go" data-acao="ir" data-aba="treino">Continuar treino</button>';
  if (!S.cfg && !e.planos.length) return '<button class="go" data-acao="ir" data-aba="treino" data-sub="planejador">Criar ficha</button><button class="sec" data-acao="ir" data-aba="perfil" data-sub="ajustes">Já tenho dados: importar</button>';
  const { ag, fMusc, fCardio } = situacao(), cardio = c => `<button class="${c}" data-acao="ir" data-aba="cardio">Registrar cardio</button>`;
  return fMusc ? (fCardio ? '' : cardio('go')) : `<button class="go" data-acao="carregar" data-plano="${esc(ag.musculacao)}">Iniciar ${esc(ag.musculacao)}</button>${fCardio ? '' : cardio('sec')}`;
}
function backupTexto() {
  const em = ls.get('backupEm', 0), n = Math.floor((Date.now() - em) / 864e5);
  return S.cfg || !D.sessoes.length ? '' : !em ? 'Sem backup' : n < 1 ? 'Backup feito hoje' : `Backup há ${plural(n, 'dia', 'dias')}`;
}
export function telaInicio() {
  const e = S.estado; if (!e.painel) return '<section class="card">Sem dados do painel ainda.</section>';
  const { p, ag, fMusc, fCardio } = situacao(), aberto = semanaAtual().aberto, parado = diasParado(), rec = D.recuperacao.find(x => x.data === p.hoje), pr = rec && prontidao(rec), tudo = fMusc && fCardio;
  const risco = p.sequencia > 0 && p.sequenciaViva && !p.musculacaoHoje && !p.cardioHoje && !tudo && new Date().getHours() >= 16;
  const novo = !S.cfg && !e.planos.length && !e.sessaoAtiva;
  let hero;
  if (e.sessaoAtiva) {
    const tot = e.exercicios.reduce((a, x) => a + alvoSeries(x), 0), f = e.exercicios.reduce((a, x) => a + Math.min(feitasHoje(x), alvoSeries(x)), 0);
    hero = `<h2>${esc(e.plano)}</h2><p>Em andamento: ${f} de ${tot} séries registradas</p>`;
  } else if (novo) hero = '<h2>Monte sua ficha</h2><p>Crie os treinos no Planejador e escolha os dias em Semana. Se já tem um backup, importe o arquivo.</p>';
  else if (tudo) hero = `<h2>${p.musculacaoHoje || p.cardioHoje ? 'Tudo feito por hoje' : 'Dia de descanso'}</h2><p>Amanhã: ${esc(amanha(p))}</p>`;
  else hero = `<h2>${esc(!fMusc ? ag.musculacao : 'Cardio')}</h2>${!fCardio ? `<p>${!fMusc ? 'Cardio: ' : ''}${esc(ag.cardio)}</p>` : ''}${!fMusc ? cargas(ag.musculacao) : ''}`;
  const pend = (txt, acao, bt) => `<li><span>${txt}</span><button class="link" ${acao}>${bt}</button></li>`, ir = (a, s) => `data-acao="ir" data-aba="${a}" data-sub="${s}"`;
  const resolver = e.sessaoAtiva ? '' : [
    aberto.length ? pend(`${esc(lista(aberto))} ${aberto.length > 1 ? 'ficaram' : 'ficou'} para trás`, ir('treino', 'semana'), 'Reorganizar') : '',
    !S.cfg && D.sessoes.length && Date.now() - ls.get('backupEm', 0) > 14 * 864e5 ? pend('Seus treinos existem só neste aparelho e o último backup tem mais de 14 dias', 'data-acao="backup"', 'Guardar backup') : '',
    risco ? pend(`Sequência de ${plural(p.sequencia, 'dia', 'dias')} em aberto: qualquer treino ou cardio de hoje a mantém`, ir('cardio', 'registrar'), 'Registrar') : '',
    semanaLeve() ? pend('Semana leve em andamento', ir('treino', 'coach'), 'Ver') : parado >= 10 ? pend(`${parado} dias sem treinar força: o Coach reduziu as cargas de retorno`, ir('treino', 'coach'), 'Ver') : deload().indicar ? pend('O Coach recomenda uma semana leve', ir('treino', 'coach'), 'Ver') : '',
  ].join('');
  const data = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  return `<p class="data"><span>${data}</span><span>${backupTexto()}</span></p><section class="hero">${hero}</section>
  ${resolver ? `<section><h3>Para resolver</h3><ul class="lista">${resolver}</ul></section>` : ''}
  ${novo ? '' : `<section><h3>Sua semana: ${p.sessoesSemana} de ${p.metaSessoes} treinos</h3><div class="semana">${semana(p)}</div>
    <p class="mut">Anilha alta é força, baixa é cardio. Cheia já foi feita. Cardio: ${p.cardioSemana} de ${p.metaCardio} min.</p>${e.sessaoAtiva ? '' : '<button class="link" data-acao="ir" data-aba="treino" data-sub="semana">Mudar dias de treino</button>'}</section>${maisForte(p)}`}
  ${cartaoHoje()}
  <section><h3>Hoje também</h3>${pr ? `<p>Prontidão ${pr.n}: ${pr.txt}</p>` : ''}${semanaPrograma() ? `<p>${esc(resumoSemana(semanaPrograma()))}.</p>` : ''}${listaMissoes(minhasMissoes(p).dia)}<div class="lado">${rec ? '' : `<button class="bt" ${ir('perfil', 'recuperacao')}>Registrar recuperação</button>`}<button class="bt" ${ir('perfil', 'nutricao')}>Registrar refeição</button></div>${e.sessaoAtiva ? '' : `<div class="lado"><button class="bt" ${ir('treino', 'coach')}>Ver o Coach</button><button class="bt" ${ir('treino', 'programa')}>${perfil.programa ? 'Ver o programa' : 'Montar programa'}</button></div>`}</section>
  ${novo ? '' : `<section><h3>${p.sequencia ? 'Sequência de ' + plural(p.sequencia, 'dia', 'dias') : 'Sequência'}</h3><p>${esc(p.mensagem)}</p><p class="mut">Descanso planejado faz parte do plano.</p></section>`}`;
}
