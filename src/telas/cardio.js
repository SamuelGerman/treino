import { S, ls, uid, enfileirar } from '../estado.js';
import { D, guardar, remover } from '../dados.js';
import { esc, icone, vazio, toast, confirmar, grafico, numeros, barra, entrada, seletor, sub, subabas } from '../ui.js';
import { num, fmt, mmss, plural, chaveDia, dia, somaDias } from '../dominio.js';
import { ritmo, zonaFc, calorias, corrida, treinoGuiado, corpo, segunda, normalAgenda } from '../analise.js';
import { perfil } from '../prefs.js';
import { comecar } from '../timer.js';

export const form = { v: { equip: 'Bicicleta ergométrica', rounds: 8, trab: 30, desc: 90, ...ls.get('cardioForm', {}) } };
const EQUIP = ['Bicicleta ergométrica', 'Esteira', 'Caminhada ao ar livre', 'Corrida ao ar livre', 'Elíptico', 'Remo', 'Pular corda', 'Outro'];
const GUIADOS = ['HIIT', 'Zona 2', 'Caminhada e corrida', 'Intervalado', 'Progressivo', 'Corrida contínua'];
const curto = k => k.slice(8) + '/' + k.slice(5, 7);
const inteiro = (v, padrao, max) => { const n = Math.round(num(v)); return isNaN(n) ? padrao : Math.min(max, Math.max(1, n)); };
const opc = () => ({ rounds: inteiro(form.v.rounds, 8, 12), trab: inteiro(form.v.trab, 30, 3600), desc: inteiro(form.v.desc, 90, 3600), min: inteiro(form.v.gmin, 30, 300) });
const peso = () => corpo(D.medidas, chaveDia(new Date())).peso;

// Offline desde ontem, estado.hoje fica velho: usa a data do aparelho se for mais nova.
export function hoje() {
  const h = S.estado && S.estado.hoje, local = chaveDia(new Date());
  return /^\d{4}-\d\d-\d\d$/.test(h) && local > h ? local : h || undefined;
}
const inp = (k, r, modo = 'decimal') => entrada('c-' + k, r, form.v[k], `data-cf="${k}" data-k="c-${k}" ${modo ? `inputmode="${modo}"` : ''}`);
const intervalos = () => `<div class="lado">${inp('rounds', 'Rodadas', 'numeric')}${inp('trab', 'Trabalho (s)', 'numeric')}${inp('desc', 'Descanso (s)', 'numeric')}</div>`;

export function telaCardio() {
  return `<h2 class="tit">Cardio</h2>${subabas('cardio', [['registrar', 'Registrar'], ['guiado', 'Guiado'], ['corrida', 'Corrida'], ['historico', 'Histórico']])}${{ registrar, guiado, corrida: telaCorrida, historico }[sub.cardio]()}`;
}
export function calculo() {
  const f = form.v;
  const dur = num(f.duracao), km = num(f.distancia), z = zonaFc(num(f.fcMedia), num(perfil.fcMax)), kc = calorias(f.equip, dur, peso());
  return [ritmo(dur, km) && `Ritmo ${ritmo(dur, km)}`, km > 0 && dur > 0 && `${fmt(Math.round(km / dur * 600) / 10)} km/h`, z && `Zona ${z}`, kc && `cerca de ${kc} kcal`].filter(Boolean).join(', ');
}
function registrar() {
  const pad = (S.estado && S.estado.cardioHoje) || {}, f = form.v;
  if (!f.tipo) { f.tipo = pad.tipo || 'Zona 2'; if (!f.duracao && pad.duracao) f.duracao = pad.duracao; }
  return `${normalAgenda(pad.texto) ? `<p class="alvo">${icone('pulso')}<span>Hoje: ${esc(pad.texto)}</span></p>` : ''}
  <section class="card"><fieldset class="abas3"><legend class="f">Tipo</legend>${['Zona 2', 'HIIT', 'Outro'].map(x => `<label><input type="radio" name="tipo" data-cf="tipo" value="${x}" ${f.tipo === x ? 'checked' : ''}><span>${x}</span></label>`).join('')}</fieldset>
    ${seletor('c-equip', 'Atividade', EQUIP, f.equip, 'data-cf="equip"')}
    <div class="lado">${inp('duracao', 'Duração (min)')}${inp('distancia', 'Distância (km)')}</div>
    ${/corrida|esteira/i.test(f.equip) ? inp('continua', 'Maior trecho correndo sem parar (km)') : ''}
    <div class="lado">${inp('fcMedia', 'FC média', 'numeric')}${inp('fcMax', 'FC máxima', 'numeric')}${inp('rpe', 'RPE (1 a 10)', 'numeric')}</div>
    <p class="mut" id="c-calc" role="status">${calculo()}</p>
    ${f.tipo === 'HIIT' ? intervalos() : ''}${inp('obs', 'Observação', '')}
    <button class="bt pri" data-acao="salvar-cardio">Salvar cardio</button>${!perfil.fcMax ? '<p class="mut">Informe sua FC máxima em Perfil, Ajustes para ver a zona de treino.</p>' : ''}</section>`;
}
function guiado() {
  const t = GUIADOS.includes(form.v.guiado) ? form.v.guiado : 'HIIT', fs = treinoGuiado(t, opc()), tot = fs.reduce((a, x) => a + x.seg, 0);
  return `<section class="card">${seletor('c-guiado', 'Treino', GUIADOS, t, 'data-cf="guiado"')}${t === 'HIIT' ? intervalos() : ['Zona 2', 'Progressivo', 'Corrida contínua'].includes(t) ? inp('gmin', 'Minutos da parte principal', 'numeric') : ''}
    <div class="destaque"><b class="num">${mmss(tot)}</b><span class="mut">no total</span></div><ol class="fases">${fs.filter((x, i) => i < 5 || i === fs.length - 1).map((x, i) => `${i === 5 && fs.length > 6 ? '<li class="mut">…</li>' : ''}<li><span>${esc(x.nome)}</span><b class="num">${mmss(x.seg)}</b></li>`).join('')}</ol>
    <button class="bt pri" data-acao="guiar">${icone('timer')}Iniciar</button><p class="mut">Som e vibração avisam cada troca de fase. Ao terminar, registre em Registrar.</p></section>`;
}
function telaCorrida() {
  const meta = Number(perfil.corrida) || 5, c = corrida(D.cardio, meta), sem = {};
  c.lista.forEach(x => { const s = segunda(x.data); sem[s] = (sem[s] || 0) + x.distancia; });
  const ks = []; if (c.lista.length) for (let d = dia(segunda(c.lista[0].data)); chaveDia(d) <= chaveDia(new Date()); d = somaDias(d, 7)) ks.push(chaveDia(d));
  const tempo = m => isNaN(m) ? '–' : mmss(m * 60);
  return `<section class="card"><h3>Rumo aos ${meta} km sem parar</h3><div class="destaque"><b class="num">${fmt(c.maior)} km</b><span class="mut">maior distância contínua</span></div>${barra(c.maior, meta, 'Distância contínua')}
    <p class="alvo">${icone('sobe')}<span>${c.maior >= meta ? `Meta de ${meta} km alcançada.` : `Próximo passo: ${fmt(c.proxima)} km em ritmo de conversa.`}</span></p><p class="mut">O próximo passo cresce no máximo 10%. Aumente a distância antes da velocidade.</p></section>
  ${c.cont.length > 1 ? `<section class="card"><h3>Distância contínua</h3>${grafico({ cor: 'cardio', tipo: 'linha', unidade: 'km', nome: 'Distância contínua', meta: 0, pontos: c.cont.map(x => ({ r: curto(x.data), v: x.continua })) })}</section>` : ''}
  ${c.lista.length ? `${numeros([[tempo(c.m5), 'melhor ritmo médio em 5 km'], [tempo(c.m10), 'melhor ritmo médio em 10 km']])}
  <section class="card"><h3>Quilômetros por semana</h3>${grafico({ cor: 'cardio', tipo: 'barra', unidade: 'km', nome: 'Quilômetros por semana', pontos: ks.slice(-12).map(k => ({ r: curto(k), v: Math.round((sem[k] || 0) * 10) / 10 })) })}</section>` : `<section class="card">${vazio('pulso', 'Nenhuma corrida registrada', 'Registre a distância e o maior trecho sem parar.')}</section>`}
  ${c.lista.length > 1 ? `<section class="card"><h3>Ritmo médio</h3>${grafico({ cor: 'cardio', tipo: 'linha', unidade: 'min/km', nome: 'Ritmo médio (menor é mais rápido)', pontos: c.lista.map(x => ({ r: curto(x.data), v: Math.round(x.duracao / x.distancia * 100) / 100 })) })}<p class="mut">Menor é mais rápido.</p></section>` : ''}`;
}
function historico() {
  const l = D.cardio.slice().reverse().slice(0, 40);
  return `<section class="card">${l.length ? `<ul class="lista">${l.map(x => `<li><span><b>${esc(x.equip || x.tipo)}</b><br><small class="mut">${curto(x.data)}, ${esc(x.tipo)}, ${fmt(x.duracao)} min${x.distancia ? `, ${fmt(x.distancia)} km (${ritmo(x.duracao, x.distancia)})` : ''}${x.fcMedia ? `, FC ${fmt(x.fcMedia)}` : ''}</small></span><button class="bi" data-acao="cardio-excluir" data-id="${esc(x.id)}" aria-label="Remover cardio de ${curto(x.data)}">${icone('x')}</button></li>`).join('')}</ul><p class="mut">${plural(D.cardio.length, 'atividade', 'atividades')} neste aparelho.</p>` : vazio('pulso', 'Nenhuma atividade neste aparelho', 'Registros antigos podem ser importados em Perfil, Ajustes.')}</section>`;
}
export const acoes = {
  guiar() { const f = treinoGuiado(GUIADOS.includes(form.v.guiado) ? form.v.guiado : 'HIIT', opc()); comecar(f); form.v.duracao = Math.round(f.reduce((a, x) => a + x.seg, 0) / 60); if (form.v.guiado === 'Zona 2') form.v.tipo = 'Zona 2'; ls.set('cardioForm', form.v); },
  'salvar-cardio'() {
    const f = form.v, n = k => Math.max(0, num(f[k]) || 0), dur = n('duracao');
    if (!dur) { toast('Informe a duração em minutos.'); return false; }
    if (n('continua') > n('distancia')) { toast('O trecho sem parar não pode ser maior que a distância.'); return false; }
    if (n('rpe') > 10) { toast('O RPE vai de 1 a 10.'); return false; }
    const fora = f.equip === 'Pular corda', cid = uid(), data = hoje(), continua = /corrida|esteira/i.test(f.equip) ? n('continua') : 0;
    // distância e afins também vão no texto: garante o registro mesmo se o script ignorar os campos
    const obs = [fora && f.equip, n('distancia') && fmt(n('distancia')) + ' km', continua && fmt(continua) + ' km sem parar', n('fcMax') && 'FC máx ' + n('fcMax'), f.obs].filter(Boolean).join('; ');
    const dados = { data, tipo: f.tipo, equip: fora ? 'Outro' : f.equip, duracao: dur, obs };
    [['fcMedia', 'fcMedia'], ['rpe', 'rpe'], ['distancia', 'distancia'], ['fcMax', 'fcMax']].forEach(([a, b]) => { if (n(a)) dados[b] = n(a); });
    if (f.tipo === 'HIIT') { const o = opc(); dados.intervalos = Array.from({ length: o.rounds }, (_, i) => ({ trabalho: o.trab, descanso: i === o.rounds - 1 ? '' : o.desc })); }
    guardar('cardio', { id: cid, data: data || chaveDia(new Date()), tipo: f.tipo, equip: f.equip, duracao: dur, distancia: n('distancia'), continua, fcMedia: n('fcMedia'), fcMax: n('fcMax'), rpe: n('rpe'), kcal: calorias(f.equip, dur, peso()), obs: f.obs || '', ...(dados.intervalos ? { intervalos: dados.intervalos } : {}) });
    form.v = { ...f, duracao: '', distancia: '', continua: '', fcMedia: '', fcMax: '', rpe: '', obs: '' }; ls.set('cardioForm', form.v);
    enfileirar('cardio', { action: 'cardio', cid, dados }); toast('Cardio registrado'); return true;
  },
  async 'cardio-excluir'(b) { if (await confirmar(S.cfg ? 'Remover do aparelho?' : 'Excluir este cardio?', S.cfg ? 'O registro continua na planilha.' : 'Os totais e o XP serão recalculados. Não dá para desfazer.', 'Remover')) await remover('cardio', b.dataset.id); },
};
