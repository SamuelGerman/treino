import { S } from '../estado.js';
import { D, gravar } from '../dados.js';
import { $, esc, icone, toast, entrada, seletor } from '../ui.js';
import { normalAgenda } from '../analise.js';
import { agendaDe, encaixar, seguirSequencia, afastar, avisos } from '../semana.js';
import { fichas, agendaLocal } from '../local.js';
import { semanaAtual, mudarDias, gruposDe, hojeK, maisDias } from '../plano.js';

const NOMES = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const curto = k => k.slice(8) + '/' + k.slice(5, 7);
// dias que o usuário marcou ou desmarcou como livres; os demais seguem o padrão
export const livre = {};
const ehLivre = d => livre[d.k] ?? !d.motivo;
export const e = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l[0] || '';
const opcoes = (l, v) => [['', 'Descanso'], ...new Set(l.concat(v).filter(Boolean))];

function linha(d, i, hoje) {
  const passou = d.k < hoje, ag = S.estado.agenda || [], fez = [d.forca && (d.feito || 'Força'), d.fezCardio && 'Cardio'].filter(Boolean), falta = [!d.forca && d.musculacao, !d.fezCardio && d.cardio].filter(Boolean);
  const cab = `<div class="meta"><b>${NOMES[i % 7]} <span class="mut">${curto(d.k)}${d.k === hoje ? ', hoje' : ''}</span></b><span class="mut">${esc(d.motivo || (d.mudou && !passou ? 'Alterado' : ''))}</span></div>`;
  const feito = fez.length ? `<p class="bom">Feito: ${esc(e(fez))}</p>` : '';
  if (passou) return `<li><div>${cab}${feito}${falta.length ? `<p class="mut">Não feito: ${esc(e(falta))}</p>` : fez.length ? '' : '<p class="mut">Descanso</p>'}</div></li>`;
  const s = (c, r, l) => seletor(`aj-${c}-${d.k}`, r, opcoes(l, d[c]), d[c], `data-aj="${d.k}" data-campo="${c}"`);
  return `<li><div>${cab}${feito}<div class="lado">${d.forca ? '' : s('musculacao', 'Força', S.estado.planos || [])}${d.fezCardio ? '' : s('cardio', 'Cardio', ag.map(a => normalAgenda(a.cardio)))}</div></div></li>`;
}
const agendaPadrao = () => `<section class="card"><h3>Agenda padrão</h3><p class="mut">Vale toda semana. Para mudar só um dia, use Esta semana.</p><ul class="lista semanal">${agendaLocal().map((a, i) => `<li><div><b>${NOMES[i]}</b><div class="lado">${seletor('ag-m-' + i, 'Força', opcoes(fichas().map(x => x.nome), normalAgenda(a.musculacao)), normalAgenda(a.musculacao), `data-agd="${i}" data-campo="musculacao"`)}${entrada('ag-c-' + i, 'Cardio', normalAgenda(a.cardio), `data-agd="${i}" data-campo="cardio" placeholder="Zona 2 30 min" maxlength="60"`)}</div>${a.obs ? `<p class="mut">${esc(a.obs)}</p>` : ''}</div></li>`).join('')}</ul></section>`;
export function telaSemana() {
  if (!(S.estado.agenda || []).length) return '<section class="card">A agenda ainda não foi carregada da planilha.</section>';
  const hoje = hojeK(), x = semanaAtual(), aberto = x.aberto.concat(x.cAberto), prox = Array.from({ length: 7 }, (_, i) => { const k = maisDias(x.seg, 7 + i); return { k, ...agendaDe(S.estado.agenda, D.ajustes, k) }; });
  const av = avisos(x.dias.concat(prox), hoje, gruposDe), rest = x.dias.filter(d => d.k >= hoje && !d.forca);
  return `${aberto.length ? `<section class="card"><h3>${esc(e(aberto))} sem dia marcado</h3>
    ${rest.length ? `<fieldset><legend class="f">Dias em que posso treinar</legend><div class="dias">${rest.map(d => `<label><input type="checkbox" data-livre="${d.k}" ${ehLivre(d) ? 'checked' : ''}><span>${NOMES[x.dias.indexOf(d)].slice(0, 3)}</span></label>`).join('')}</div></fieldset>
    <button class="bt pri" data-acao="sem-encaixar">Encaixar nesta semana</button>` : ''}
    <button class="bt" data-acao="sem-sequencia">Continuar a sequência daqui</button><p class="mut">Mantém seus dias de treino e empurra as fichas até o fim da próxima semana.</p>
    <button class="bt sutil" data-acao="sem-pular">Dispensar nesta semana</button></section>` : ''}
  ${av.map(t => `<p class="aviso">${icone('alerta')}<span>${esc(t)}</span></p>`).join('')}
  <section class="card"><h3>Esta semana</h3><ul class="lista semanal">${x.dias.map((d, i) => linha(d, i, hoje)).join('')}</ul></section>
  <section class="card"><h3>Próxima semana</h3><ul class="lista semanal">${prox.map((d, i) => linha(d, i, hoje)).join('')}</ul></section>
  <section class="card"><h3>Viagem, doença ou férias</h3><p class="mut">Os dias ficam sem treino e não contam contra o plano cumprido.</p><div class="lado">${entrada('af-de', 'De', hoje, `type="date" min="${hoje}"`)}${entrada('af-ate', 'Até', hoje, `type="date" min="${hoje}"`)}</div>${seletor('af-mot', 'Motivo', ['Viagem', 'Doença', 'Lesão', 'Férias', 'Outro'], '')}<button class="bt" data-acao="sem-afastar">Marcar afastamento</button></section>
  ${D.ajustes.some(a => a.id >= hoje) ? '<button class="bt sutil" data-acao="sem-limpar">Voltar à agenda padrão</button>' : ''}
  ${S.cfg ? '<p class="mut">As mudanças ficam neste aparelho. A sequência de dias e o XP continuam seguindo a agenda da planilha.</p>' : agendaPadrao()}`;
}

export function mudarDia(k, campo, v) { const a = agendaAtual(k); return mudarDias([{ id: k, musculacao: a.musculacao, cardio: a.cardio, [campo]: v }]); }
const agendaAtual = k => agendaDe(S.estado.agenda, D.ajustes, k);
// aplica e oferece desfazer
async function aplicar(muda, texto) {
  const antes = D.ajustes; await muda();
  toast(texto, 6000, ['Desfazer', async () => { D.ajustes = antes; await gravar('ajustes'); redesenhar(); }]);
}
let redesenhar = () => {};
export const aoDesfazer = f => { redesenhar = f; };
export const acoes = {
  async 'sem-encaixar'() {
    const x = semanaAtual(), hoje = hojeK(), livres = x.dias.filter(ehLivre).map(d => d.k), r = encaixar(x, { hoje, livres, gruposDe }), sobra = r.sobra.concat(r.sobraCardio);
    await aplicar(() => mudarDias(r.mudancas), sobra.length ? `Não coube: ${e(sobra)}.` : 'Semana reorganizada');
  },
  async 'sem-sequencia'() {
    const x = semanaAtual(), hoje = hojeK(), fora = D.ajustes.filter(a => a.motivo).map(a => a.id);
    await aplicar(() => mudarDias(seguirSequencia(x, { agenda: S.estado.agenda, hoje, fora }).mudancas), 'Sequência reorganizada');
  },
  async 'sem-pular'() { const x = semanaAtual(), id = 'pular:' + x.seg, a = D.ajustes.find(y => y.id === id); await aplicar(() => mudarDias([{ id, planos: ((a && a.planos) || []).concat(x.aberto, x.cAberto) }]), 'Treino dispensado nesta semana'); },
  async 'sem-afastar'() {
    const de = $('#af-de').value, ate = $('#af-ate').value, m = $('#af-mot').value;
    if (!de || !ate || ate < de || de < hojeK()) return toast('Confira as datas: o fim não pode vir antes do início.');
    await aplicar(() => mudarDias(afastar(de, ate, m)), 'Afastamento marcado');
  },
  async 'sem-limpar'() { const h = hojeK(); await aplicar(() => { D.ajustes = D.ajustes.filter(a => a.id < h); return gravar('ajustes'); }, 'Agenda padrão restaurada'); },
};
