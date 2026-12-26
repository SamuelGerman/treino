import { S } from '../estado.js';
import { esc, icone, vazio, seletor, toast, confirmar } from '../ui.js';
import { un, perfil, salvarPerfil } from '../prefs.js';
import { infoEx, substitutos } from '../catalogo.js';
import { analisarForca, plural } from '../dominio.js';
import { ESTRATEGIAS, volumePlanejado } from '../coach.js';
import { agendaEm, ficha, grupo, sugestao, estrategiaDe, deload, semanaLeve, semanaPrograma, diasParado, prontidaoHoje, hojeK, maisDias } from '../plano.js';
import { tirarSemana, inserirLeve } from '../programa.js';
import { resumoSemana } from './programa.js';
import { carga } from './treino.js';

export const ACAO = { subir: 'Subir carga', manter: 'Manter carga', reduzir: 'Reduzir carga', deload: 'Semana leve', estimar: 'Carga inicial', pesada: 'Dia pesado', leve: 'Dia leve' };
export const alvoTexto = d => `${carga(d.kg)} ${un()} × ${d.reps}`;
export const ver = { plano: '' };
const curto = k => k.slice(8) + '/' + k.slice(5, 7);

export function proximoPlano() {
  for (let i = 0, h = hojeK(); i < 14; i++) { const k = maisDias(h, i), p = agendaEm(k).musculacao; if (p && !(i === 0 && S.estado.painel.musculacaoHoje)) return p; }
  return (S.estado.planos || [])[0] || '';
}
export function telaCoach() {
  if (!S.estado.painel) return `<section class="card">${vazio('alvo', 'Sem dados ainda', 'Sincronize para o Coach analisar seus treinos.')}</section>`;
  const planos = S.estado.planos || [], pl = planos.includes(ver.plano) ? ver.plano : proximoPlano(), f = ficha(pl), leve = semanaLeve(), dl = deload(), parado = diasParado(), pr = prontidaoHoje();
  const hist = S.estado.hist || {}, presos = Object.keys(hist).filter(id => (analisarForca(hist[id]) || {}).estagnado);
  const vol = volumePlanejado(Array.from({ length: 7 }, (_, i) => agendaEm(maisDias(S.estado.painel.inicioSemana, i))), Object.fromEntries(planos.map(p => [p, ficha(p)]).filter(x => x[1])), grupo);
  const est = ESTRATEGIAS[perfil.estrategia] ? perfil.estrategia : 'dupla', sp = semanaPrograma();
  return `<section class="card"><h3>Situação de hoje</h3><ul class="ins">
      <li class="${pr !== null && pr < 45 ? 'atencao' : 'neutro'}">${icone('pulso')}<span>${pr === null ? 'Sem registro de recuperação hoje. Com ele, o Coach segura aumentos em dias ruins.' : `Prontidão ${pr}. ${pr < 45 ? 'Aumentos de carga ficam para a próxima sessão.' : 'Pode seguir a progressão.'}`}</span></li>
      ${parado >= 10 ? `<li class="atencao">${icone('alerta')}<span>${parado} dias sem treinar força. As cargas abaixo já estão reduzidas para o retorno.</span></li>` : ''}
      ${leve ? `<li class="neutro">${icone('info')}<span>Semana leve até ${curto(sp ? maisDias(sp.ini, 6) : perfil.deloadAte)}: carga 10% menor e metade das séries.</span></li>` : dl.indicar ? `<li class="atencao">${icone('alerta')}<span>Semana leve recomendada: ${esc(dl.motivos.join(' e '))}.</span></li>` : `<li class="neutro">${icone('check')}<span>Sem sinais suficientes para uma semana leve.</span></li>`}</ul>
    ${pr === null ? '<button class="bt" data-acao="ir" data-aba="perfil" data-sub="recuperacao">Registrar recuperação</button>' : ''}
    <button class="bt ${dl.indicar && !leve ? 'pri' : ''}" data-acao="deload">${leve ? 'Encerrar semana leve' : 'Começar semana leve'}</button></section>
  <section class="card"><h3>Estratégia de progressão</h3>${seletor('co-est', 'Padrão para todos os exercícios', Object.entries(ESTRATEGIAS).map(([k, v]) => [k, v[0]]), est, 'data-perfil="estrategia"')}<p class="mut">${ESTRATEGIAS[est][1]}</p>${sp ? `<p class="alvo">${icone('sobe')}<span>Programa: ${esc(resumoSemana(sp))}.${sp.tipo === 'forca' ? ' Neste bloco vale a série pesada e redução, menos onde você escolheu outra.' : ''}</span></p>` : ''}<button class="bt" data-acao="ir" data-aba="treino" data-sub="programa">${sp ? 'Ver o programa' : 'Montar um programa de longo prazo'}</button></section>
  <section class="card"><h3>Próximas cargas</h3>${seletor('co-plano', 'Ficha', planos, pl)}
    ${f ? `<ul class="lista coach">${f.map(e => { const d = sugestao(e, false); return `<li><div><div class="meta"><b>${esc(e.nome)}</b>${d ? `<b class="num">${esc(alvoTexto(d))}</b>` : ''}</div><p class="mut">${d ? `<span class="ac-${d.acao}">${ACAO[d.acao]}.</span> ${esc(d.motivo)}` : 'Sem histórico. Registre uma sessão para receber a sugestão.'}</p>
      ${seletor('est-' + esc(e.exId), 'Estratégia deste exercício', [['', 'Usar a padrão'], ...Object.entries(ESTRATEGIAS).map(([k, v]) => [k, v[0]])], (perfil.porEx || {})[e.exId] || '', `data-est="${esc(e.exId)}"`)}</div></li>`; }).join('')}</ul>` : vazio('halter', 'Ficha ainda não aberta aqui', 'Inicie este treino uma vez neste aparelho, ou importe o histórico em Perfil, Ajustes.')}</section>
  <section class="card"><h3>Volume planejado na semana</h3>${vol.grupos.length ? `<ul class="lista">${vol.grupos.map(g => `<li><span>${esc(g.g)}${g.nota ? `<br><small class="mut">${g.nota === 'baixo' ? 'Menos de 6 séries diretas' : 'Mais de 20 séries diretas'}</small>` : ''}</span><b>${plural(g.n, 'série', 'séries')}</b></li>`).join('')}</ul>` : ''}
    ${vol.faltam.length ? `<p class="mut">Fora da conta, por ainda não terem sido abertas aqui: ${esc(vol.faltam.join(', '))}.</p>` : '<p class="mut">Conta só o músculo principal de cada exercício.</p>'}</section>
  ${presos.length ? `<section class="card"><h3>Exercícios estagnados</h3><ul class="lista">${presos.map(id => { const i = infoEx(id, S.nomes[id]), s = substitutos(i)[0]; return `<li><span>${esc(S.nomes[id] || (i && i.nome) || id)}<br><small class="mut">${estrategiaDe(id) === 'ondulatoria' ? 'Já na ondulatória.' : 'Tente a ondulatória por algumas semanas.'}${s ? ` Alternativa: ${esc(s.nome)}.` : ''}</small></span>${estrategiaDe(id) === 'ondulatoria' ? '' : `<button class="link" data-acao="ondular" data-id="${esc(id)}">Usar ondulatória</button>`}</li>`; }).join('')}</ul></section>` : ''}
  <p class="mut">As sugestões seguem regras fixas sobre seus registros. ${S.cfg ? 'A planilha mantém a regra dela; a carga só muda quando você aplica a sugestão no treino.' : 'O treino já abre com a carga sugerida.'}</p>`;
}
export function mudarEstrategia(id, v) { perfil.porEx = { ...perfil.porEx }; if (v) perfil.porEx[id] = v; else delete perfil.porEx[id]; salvarPerfil(); }
export const acoes = {
  async deload() {
    const sp = semanaPrograma();
    if (sp && sp.tipo === 'leve') { perfil.programa = tirarSemana(perfil.programa, sp.i); salvarPerfil(); return; }
    if (semanaLeve()) { perfil.deloadAte = ''; salvarPerfil(); return; }
    if (!await confirmar('Começar semana leve?', 'Nesta semana o Coach sugere carga 10% menor e metade das séries. Você pode encerrar antes.', 'Começar')) return;
    if (sp) perfil.programa = inserirLeve(perfil.programa, sp.i); else perfil.deloadAte = maisDias(hojeK(), 6);
    salvarPerfil(); toast('Semana leve iniciada');
  },
  ondular(b) { mudarEstrategia(b.dataset.id, 'ondulatoria'); toast('Estratégia alterada'); },
};
