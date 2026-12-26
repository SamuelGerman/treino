import { agendaEm } from '../plano.js';
import { S, uid } from '../estado.js';
import { D, guardar, remover, gravar, lerFoto } from '../dados.js';
import { $, esc, icone, vazio, toast, confirmar, grafico, numeros, seletor, entrada } from '../ui.js';
import { fmt, chaveDia, dia, somaDias } from '../dominio.js';
import { corpo, serieMedida, recomposicao, aderencia, entre } from '../analise.js';
import { med, MED } from './perfil.js';
import { perfil } from '../prefs.js';

export const fc = { metrica: 'peso', periodo: '90', de: '', ate: '', pose: 'Frente', a: '', b: '' };
const POSES = ['Frente', 'Lado', 'Costas'], curto = k => k.slice(8) + '/' + k.slice(5, 7) + '/' + k.slice(2, 4);
const sinal = v => isNaN(v) ? '–' : (v > 0 ? '+' : '') + fmt(Math.round(v * 10) / 10), val = (v, u) => isNaN(v) ? '–' : fmt(Math.round(v * 10) / 10) + u;

export function telaCorpo() {
  const hoje = chaveDia(new Date()), c = corpo(D.medidas, hoje), magra = c.magra.length ? c.magra[c.magra.length - 1].v : NaN;
  const de = fc.periodo === 'p' ? fc.de : fc.periodo === '0' ? '' : chaveDia(somaDias(dia(hoje), -fc.periodo)), ate = fc.periodo === 'p' && fc.ate ? fc.ate : hoje;
  const serie = entre(fc.metrica === 'magra' ? c.magra : serieMedida(D.medidas, fc.metrica), de, ate);
  const ops = [...MED, ['magra', 'Massa magra estimada (kg)']], nome = ops.find(o => o[0] === fc.metrica)[1], unidade = (/\((.+)\)/.exec(nome) || [0, 'bpm'])[1];
  const p = S.estado && S.estado.painel, ad = p ? aderencia(p.calendario, agendaEm, p.hoje, 28).pct : NaN, r = recomposicao(D.medidas, S.estado && S.estado.hist, ad, hoje);
  const metas = [[perfil.metaPeso, c.peso, 'Meta de peso', ' kg'], [perfil.metaCintura, c.cintura, 'Meta de cintura', ' cm']].filter(m => m[0] && !isNaN(m[1]));
  return `${D.medidas.length ? numeros([[val(c.peso, ' kg'), 'peso atual'], [val(c.media7, ' kg'), 'média de 7 dias'], [sinal(c.varMes) + (isNaN(c.varMes) ? '' : ' kg'), 'variação no mês'], [val(c.gordura, '%'), 'gordura corporal'], [val(magra, ' kg'), 'massa magra estimada'], [val(c.cintura, ' cm'), 'cintura']]) : ''}
  ${metas.length ? `<section class="card"><ul class="lista">${metas.map(m => `<li><span>${m[2]}: ${esc(m[0])}${m[3]}</span><b>${fmt(Math.abs(Math.round((m[1] - String(m[0]).replace(',', '.')) * 10) / 10))}${m[3]} de diferença</b></li>`).join('')}</ul></section>` : ''}
  <section class="card"><h3>Registrar medidas</h3><p class="mut">Preencha só o que medir hoje.</p><div class="duas">${MED.map(m => entrada('m-' + m[0], m[1], med.v[m[0]], `inputmode="decimal" data-mf="${m[0]}" data-k="m-${m[0]}"`)).join('')}</div>
    ${entrada('m-obs', 'Observação', med.v.obs, 'data-mf="obs" data-k="m-obs"')}<button class="bt pri" data-acao="salvar-med">Salvar medidas</button></section>
  <section class="card"><h3>Histórico</h3><div class="lado">${seletor('fc-metrica', 'Medida', ops, fc.metrica, 'data-fc="metrica"')}${seletor('fc-periodo', 'Período', [['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias'], ['180', '6 meses'], ['0', 'Tudo'], ['p', 'Personalizado']], fc.periodo, 'data-fc="periodo"')}</div>
    ${fc.periodo === 'p' ? `<div class="lado">${entrada('fc-de', 'De', fc.de, 'type="date" data-fc="de"')}${entrada('fc-ate', 'Até', fc.ate, 'type="date" data-fc="ate"')}</div>` : ''}
    ${serie.length ? `<div class="destaque"><b class="num">${fmt(Math.round(serie[serie.length - 1].v * 10) / 10)} ${esc(unidade)}</b>${serie.length > 1 ? `<span class="mut">${sinal(serie[serie.length - 1].v - serie[0].v)} no período</span>` : ''}</div>` : ''}
    ${serie.length > 1 ? grafico({ tipo: 'linha', unidade, nome, pontos: serie.map(x => ({ r: curto(x.data), v: x.v })) }) : vazio('sobe', 'Poucos registros no período', 'O gráfico aparece com duas medições.')}</section>
  <section class="card"><h3>Recomposição (90 dias)</h3><ul class="lista"><li><span>Peso</span><b>${sinal(r.peso)} kg</b></li><li><span>Cintura</span><b>${sinal(r.cintura)} cm</b></li><li><span>Massa magra estimada</span><b>${sinal(r.magra)} kg</b></li><li><span>Força (1RM estimado, todo o histórico)</span><b>${sinal(r.forca)}%</b></li><li><span>Plano cumprido em 4 semanas</span><b>${val(r.aderencia, '%')}</b></li></ul><p class="alvo">${icone('info')}<span>${r.leitura}</span></p><p class="mut">Leitura de tendência. Uma medição isolada não prova ganho ou perda de músculo.</p></section>
  ${fotos()}`;
}
function fotos() {
  const l = D.fotos.filter(f => f.pose === fc.pose), op = l.map(f => [f.id, curto(f.data)]), a = l.find(f => f.id === fc.a) || l[0], b = l.find(f => f.id === fc.b) || l[l.length - 1];
  const q = (f, k) => f ? `<figure class="foto">${seletor('foto-' + k, k === 'a' ? 'Antes' : 'Depois', op, f.id, `data-fc="${k}"`)}<img data-foto="${esc(f.id)}" alt="Foto de ${fc.pose.toLowerCase()} em ${curto(f.data)}"><button class="link" data-acao="foto-excluir" data-id="${esc(f.id)}">Excluir</button></figure>` : '';
  return `<section class="card"><h3>Fotos de evolução</h3><p class="mut">Ficam só neste aparelho; nunca vão para a planilha.</p>${seletor('foto-pose', 'Posição', POSES, fc.pose, 'data-fc="pose"')}
    ${l.length ? `<div class="lado">${q(a, 'a')}${l.length > 1 ? q(b, 'b') : ''}</div>` : vazio('info', 'Nenhuma foto nesta posição', 'Use sempre a mesma luz e distância.')}
    <label class="bt" tabindex="0">Adicionar foto<input type="file" accept="image/*" id="foto-nova" class="so-leitor"></label></section>`;
}
export function carregarFotos() { document.querySelectorAll('img[data-foto]').forEach(async i => { const s = await lerFoto(i.dataset.foto); if (s) i.src = s; }); }
export async function novaFoto(arq) {
  try {
    const bm = await createImageBitmap(arq), e = Math.min(1, 1280 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
    c.width = Math.round(bm.width * e); c.height = Math.round(bm.height * e); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); bm.close();
    const f = { id: uid(), data: chaveDia(new Date()), pose: fc.pose };
    if (await gravar('foto:' + f.id, c.toDataURL('image/jpeg', .82))) { await guardar('fotos', f); fc.b = f.id; toast('Foto salva'); }
  } catch { toast('Não consegui ler esta imagem.'); }
}
export const acoes = {
  async 'foto-excluir'(b) { if (await confirmar('Excluir foto?', 'Ela será apagada deste aparelho e não dá para recuperar.', 'Excluir')) { await gravar('foto:' + b.dataset.id, null); await remover('fotos', b.dataset.id); } },
};
