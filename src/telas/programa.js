import { S } from '../estado.js';
import { D } from '../dados.js';
import { $, esc, icone, seletor, toast, confirmar, barra, entrada } from '../ui.js';
import { un, deKg, perfil, salvarPerfil } from '../prefs.js';
import { infoEx, substitutos } from '../catalogo.js';
import { fmt } from '../dominio.js';
import { aderencia, recomposicao, segunda } from '../analise.js';
import { OBJETIVOS, NIVEIS, DURACOES, BLOCOS, gerar, semanaDe, inicioDe, inserirLeve, repetir, metas, revisao, nivelDe } from '../programa.js';
import { agendaEm, hojeK, deload, maisDias } from '../plano.js';

const curto = k => k.slice(8) + '/' + k.slice(5, 7), nome = id => S.nomes[id] || (infoEx(id) || {}).nome || id;
export const resumoSemana = s => s.tipo === 'leve' ? BLOCOS.leve[0] : `${BLOCOS[s.tipo][0]}, semana ${s.n} de ${s.de}: pare com ${s.rir} ${s.rir === 1 ? 'repetição' : 'repetições'} de reserva`;

function novo(p) {
  const n = nivelDe(p.sessoesTotal || 0), prox = maisDias(segunda(hojeK()), 7), fim = perfil.programa && semanaDe(perfil.programa, hojeK());
  return `<section class="card"><h3>${fim && fim.fim ? 'Programa concluído: monte o próximo' : 'Programa sugerido para você'}</h3>
    <p class="mut">O programa organiza os próximos meses em blocos de volume e de força, com semanas leves entre eles. O Coach ajusta estratégia, esforço e carga conforme a semana.</p>
    ${seletor('pg-obj', 'Objetivo', Object.entries(OBJETIVOS).map(([k, v]) => [k, v[0]]), 'equilibrio')}
    <div class="lado">${seletor('pg-niv', 'Nível', Object.entries(NIVEIS), n)}${seletor('pg-dur', 'Duração', DURACOES, 16)}</div>
    ${entrada('pg-ini', 'Começa na semana de', prox, 'type="date"')}
    <button class="bt pri" data-acao="pg-criar">Criar programa</button><p class="mut">Nível estimado por ${p.sessoesTotal || 0} sessões registradas.</p></section>`;
}
export function telaPrograma() {
  const p = S.estado.painel; if (!p) return '<section class="card">Sincronize para montar o programa.</section>';
  const pg = perfil.programa, h = hojeK(), s = semanaDe(pg, h);
  if (!s || s.fim) return novo(p);
  const ad = aderencia(p.calendario, agendaEm, h, 28).pct, rv = revisao({ hist: S.estado.hist, aderencia: ad }), dl = deload(), nomes = Object.fromEntries(Object.keys(S.estado.hist || {}).map(id => [id, nome(id)]));
  const blocos = []; pg.semanas.forEach((x, i) => { const b = blocos[blocos.length - 1]; if (b && b.bloco === x.bloco) b.l.push([x, i]); else blocos.push({ bloco: x.bloco, l: [[x, i]] }); });
  const ms = metas(pg, S.estado.hist, nomes, h).slice(0, 8), fimBloco = !s.antes && (s.tipo === 'leve' || s.n === s.de), r = recomposicao(D.medidas, S.estado.hist, ad, h);
  return `<section class="card"><h3>${OBJETIVOS[pg.objetivo] ? OBJETIVOS[pg.objetivo][0] : 'Programa'}</h3>
      ${s.antes ? `<p>Começa em ${curto(pg.inicio)}.</p>` : `<p class="alvo">${esc(resumoSemana(s))}.</p><p class="mut">${BLOCOS[s.tipo][1]}</p><div class="meta"><span>Semana ${s.i + 1} de ${pg.semanas.length}</span><span class="mut">termina em ${curto(maisDias(inicioDe(pg, pg.semanas.length), -1))}</span></div>${barra(s.i + 1, pg.semanas.length, 'Andamento do programa')}
      ${s.tipo !== 'leve' ? `${dl.indicar ? `<p class="aviso">${icone('alerta')}<span>${esc(dl.motivos.join(' e '))}. Antecipe a semana leve.</span></p>` : ''}<button class="bt ${dl.indicar ? 'pri' : ''}" data-acao="pg-leve">Antecipar semana leve</button><button class="bt" data-acao="pg-repetir">Repetir esta semana</button><p class="mut">Use quando perder treinos por viagem ou doença. O resto do programa anda uma semana.</p>` : ''}`}</section>
  ${fimBloco ? `<section class="card"><h3>Revisão do bloco</h3><ul class="ins">${rv.txt.map(t => `<li class="neutro">${icone('info')}<span>${esc(t)}</span></li>`).join('')}<li class="neutro">${icone('info')}<span>${esc(r.leitura)}</span></li></ul>
    ${rv.presos.length ? `<ul class="lista">${rv.presos.map(id => { const x = substitutos(infoEx(id, S.nomes[id]))[0]; return `<li><span>${esc(nome(id))}</span>${x ? `<span class="mut">Trocar por ${esc(x.nome)}</span>` : ''}</li>`; }).join('')}</ul>` : ''}<button class="bt" data-acao="ir" data-aba="perfil" data-sub="corpo">Registrar medidas e fotos</button></section>` : ''}
  <section class="card"><h3>Blocos</h3><ol class="lista">${blocos.map(b => { const t = b.l[0][0].tipo, i = b.l[0][1], u = b.l[b.l.length - 1][1], on = s.i >= i && s.i <= u; return `<li ${on ? 'aria-current="step"' : ''}><span><b>${BLOCOS[t][0]}</b>${on ? ' <span class="pr">Agora</span>' : ''}<br><small class="mut">${curto(inicioDe(pg, i))} a ${curto(maisDias(inicioDe(pg, u + 1), -1))}</small></span><span class="mut">${b.l.length} semanas</span></li>`; }).join('')}</ol><p class="mut">A última semana de cada bloco é leve.</p></section>
  ${ms.length ? `<section class="card"><h3>Metas até o fim</h3><table class="rel"><thead><tr><th>1RM estimado</th><th>Hoje</th><th>Meta</th></tr></thead><tbody>${ms.map(m => `<tr><th scope="row">${esc(m.nome)}</th><td>${fmt(Math.round(deKg(m.agora)))} ${un()}</td><td>${fmt(Math.round(deKg(m.meta)))} ${un()}</td></tr>`).join('')}</tbody></table><p class="mut">Referência pelo ritmo comum do seu nível, não uma previsão.</p></section>` : ''}
  <button class="bt perigo" data-acao="pg-encerrar">Encerrar programa</button>`;
}
const gravar = p => { perfil.programa = p; salvarPerfil(); };
const atual = () => semanaDe(perfil.programa, hojeK());
export const acoes = {
  'pg-criar'() {
    const ini = $('#pg-ini').value; if (!ini) return toast('Escolha a data de início.');
    gravar(gerar({ objetivo: $('#pg-obj').value, nivel: $('#pg-niv').value, semanas: Number($('#pg-dur').value), inicio: segunda(ini) })); perfil.deloadAte = ''; salvarPerfil(); toast('Programa criado');
  },
  'pg-leve'() { gravar(inserirLeve(perfil.programa, atual().i)); toast('Semana leve antecipada'); },
  'pg-repetir'() { gravar(repetir(perfil.programa, atual().i)); toast('A próxima semana repete esta'); },
  async 'pg-encerrar'() { if (await confirmar('Encerrar programa?', 'O Coach volta à estratégia padrão. Seus treinos registrados não mudam.', 'Encerrar')) gravar(null); },
};
