// Recuperação e nutrição: só no aparelho
import { uid } from '../estado.js';
import { D, guardar, remover } from '../dados.js';
import { esc, vazio, toast, grafico, barra, numeros } from '../ui.js';
import { fmt, chaveDia, plural } from '../dominio.js';
import { prontidao } from '../analise.js';
import { perfil } from '../prefs.js';
import { R, campo, n0, limpar, digitar } from '../rascunho.js';

const hojeK = () => chaveDia(new Date()), curto = k => k.slice(8) + '/' + k.slice(5, 7);
const ESCALAS = [['qualidade', 'Qualidade do sono', 'ruim', 'ótima'], ['fadiga', 'Fadiga', 'nenhuma', 'extrema'], ['dor', 'Dor muscular', 'nenhuma', 'extrema'], ['motivacao', 'Motivação', 'baixa', 'alta'], ['percepcao', 'Sensação de recuperação', 'baixa', 'completa']];

export function telaRecuperacao() {
  const h = D.recuperacao.find(x => x.data === hojeK()), p = h && prontidao(h);
  const hist = D.recuperacao.map(x => ({ r: curto(x.data), v: (prontidao(x) || {}).n })).filter(x => x.v >= 0).slice(-30), sono = D.recuperacao.filter(x => x.horas > 0).slice(-14);
  return `${p ? `<section class="card"><h3>Prontidão de hoje</h3><div class="destaque"><b class="num">${p.n}</b><span class="mut">de 100</span></div>${barra(p.n, 100, 'Prontidão')}<p>${p.txt}</p><p class="mut">Estimativa a partir das suas respostas. Não é diagnóstico.</p></section>` : ''}
  <section class="card"><h3>${h ? 'Atualizar registro de hoje' : 'Como você está hoje?'}</h3>
    ${ESCALAS.map(([k, r, a, b]) => `<fieldset class="abas3 nota"><legend class="f">${r}</legend>${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="rec-${k}" data-r="rec.${k}" value="${n}" ${String(R['rec.' + k] ?? (h && h[k]) ?? '') === String(n) ? 'checked' : ''}><span>${n}</span></label>`).join('')}<small class="mut">1 = ${a}</small><small class="mut">5 = ${b}</small></fieldset>`).join('')}
    <div class="lado">${campo('rec.horas', 'Horas de sono')}${campo('rec.fc', 'FC de repouso', 'numeric')}</div>
    <button class="bt pri" data-acao="rec-salvar">Salvar recuperação</button></section>
  ${hist.length > 1 ? `<section class="card"><h3>Prontidão recente</h3>${grafico({ tipo: 'linha', unidade: 'pontos', nome: 'Prontidão', pontos: hist })}</section>` : ''}
  ${sono.length > 1 ? `<section class="card"><h3>Horas de sono</h3>${grafico({ tipo: 'barra', unidade: 'h', nome: 'Horas de sono', pontos: sono.map(x => ({ r: curto(x.data), v: x.horas })) })}</section>` : ''}`;
}

const NUT = [['kcal', 'Calorias (kcal)'], ['prot', 'Proteína (g)'], ['carb', 'Carboidrato (g)'], ['gord', 'Gordura (g)']];
export const somaDia = k => D.nutricao.filter(x => x.data === k).reduce((a, x) => { ['kcal', 'prot', 'carb', 'gord', 'agua'].forEach(c => { a[c] += x[c] || 0; }); return a; }, { kcal: 0, prot: 0, carb: 0, gord: 0, agua: 0 });
export function telaNutricao() {
  const k = hojeK(), t = somaDia(k), meta = (a, b, r, u) => Number(b) > 0 ? `<div class="meta"><span>${r}</span><b>${fmt(a)}/${fmt(Number(b))} ${u}</b></div>${barra(a, Number(b), r)}` : `<div class="meta"><span>${r}</span><b>${fmt(a)} ${u}</b></div>`;
  const ds = [...new Set(D.nutricao.filter(x => x.prot > 0).map(x => x.data))].slice(-14), hoje = D.nutricao.filter(x => x.data === k);
  return `<section class="card"><h3>Hoje</h3>${meta(t.prot, perfil.prot, 'Proteína', 'g')}${meta(t.kcal, perfil.kcal, 'Calorias', 'kcal')}${meta(t.agua, perfil.agua, 'Água', 'ml')}<p class="mut">Carboidrato ${fmt(t.carb)} g, gordura ${fmt(t.gord)} g.</p>
    <div class="lado"><button class="bt" data-acao="agua" data-ml="250">+250 ml</button><button class="bt" data-acao="agua" data-ml="500">+500 ml</button></div></section>
  ${D.favoritos.length ? `<section class="card"><h3>Favoritos</h3><ul class="lista">${D.favoritos.map(f => `<li><span>${esc(f.nome)}<br><small class="mut">${fmt(f.prot)} g de proteína, ${fmt(f.kcal)} kcal</small></span><span><button class="link" data-acao="fav-usar" data-id="${esc(f.id)}">Adicionar</button> <button class="link" data-acao="fav-excluir" data-id="${esc(f.id)}">Excluir</button></span></li>`).join('')}</ul></section>` : ''}
  <section class="card"><h3>Registrar refeição</h3>${campo('nut.nome', 'Nome', '')}<div class="duas">${NUT.map(([c, r]) => campo('nut.' + c, r)).join('')}</div>
    <div class="lado"><button class="bt" data-acao="nut-salvar" data-fav="1">Salvar e favoritar</button><button class="bt pri" data-acao="nut-salvar">Salvar</button></div></section>
  <section class="card"><h3>Registros de hoje</h3>${hoje.length ? `<ul class="lista">${hoje.map(x => `<li><span>${esc(x.nome)}<br><small class="mut">${x.agua ? fmt(x.agua) + ' ml' : fmt(x.prot) + ' g de proteína, ' + fmt(x.kcal) + ' kcal'}</small></span><button class="link" data-acao="nut-excluir" data-id="${esc(x.id)}">Excluir</button></li>`).join('')}</ul>` : vazio('info', 'Nada registrado hoje', 'As metas ficam em Ajustes.')}</section>
  ${ds.length ? `<section class="card"><h3>Proteína por dia</h3>${grafico({ tipo: 'barra', unidade: 'g', nome: 'Proteína por dia', meta: Number(perfil.prot) || 0, pontos: ds.map(d => ({ r: curto(d), v: somaDia(d).prot })) })}${numeros([[fmt(Math.round(ds.reduce((a, d) => a + somaDia(d).prot, 0) / ds.length)) + ' g', 'média nos dias registrados'], [plural(ds.length, 'dia', 'dias'), 'com registro']])}</section>` : ''}`;
}
export const acoes = {
  async 'rec-salvar'() {
    const ant = D.recuperacao.find(x => x.data === hojeK()) || {}, r = { ...ant, id: hojeK(), data: hojeK() };
    ESCALAS.forEach(([k]) => { const v = Number(R['rec.' + k]); if (v) r[k] = v; });
    if (n0('rec.horas')) r.horas = Math.min(24, n0('rec.horas')); if (n0('rec.fc')) r.fc = n0('rec.fc');
    if (!prontidao(r)) return toast('Responda pelo menos três itens.');
    if (await guardar('recuperacao', r)) { limpar('rec.'); toast('Recuperação registrada'); }
  },
  async 'nut-salvar'(b) {
    const x = { nome: String(R['nut.nome'] || '').trim() || 'Refeição' }; NUT.forEach(([c]) => { x[c] = n0('nut.' + c); });
    if (!NUT.some(([c]) => x[c])) return toast('Informe calorias ou um macronutriente.');
    if (!x.kcal) x.kcal = Math.round(x.prot * 4 + x.carb * 4 + x.gord * 9);
    if (b.dataset.fav) await guardar('favoritos', { ...x, id: uid() });
    if (await guardar('nutricao', { ...x, id: uid(), data: hojeK() })) { limpar('nut.'); toast('Refeição registrada'); }
  },
  agua: b => guardar('nutricao', { id: uid(), data: hojeK(), nome: 'Água', agua: Number(b.dataset.ml) }),
  'fav-usar'(b) { const f = D.favoritos.find(x => x.id === b.dataset.id); toast(f.nome + ' adicionado'); return guardar('nutricao', { ...f, id: uid(), data: hojeK() }); },
  'fav-excluir': b => remover('favoritos', b.dataset.id),
  'nut-excluir': b => remover('nutricao', b.dataset.id),
};
