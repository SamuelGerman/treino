import { S, ls } from '../estado.js';
import { D, gravar, lerFoto } from '../dados.js';
import { esc, icone, toast, confirmar, entrada, seletor, baixar } from '../ui.js';
import { plural, chaveDia } from '../dominio.js';
import { prefs, perfil, salvarPrefs, salvarPerfil, corDe } from '../prefs.js';
import { csv, daPlanilha, unir, unirFichas, normalAgenda } from '../analise.js';
import { calcular, fichas } from '../local.js';

const NOMES = { serie: 'Série', cardio: 'Cardio', medidas: 'Medidas', exec: 'Execução', trocar: 'Troca de exercício' };
// ===== saída da planilha =====
const TOTAIS = [['sessoesTotal', 'Sessões'], ['seriesTotal', 'Séries'], ['volumeTotal', 'Volume (kg)'], ['prsTotal', 'Recordes'], ['cardioMin', 'Cardio (min)'], ['xp', 'XP'], ['nivel', 'Nível']];
function conferir() {
  const pl = (S.estado && S.estado.painel) || {}, ap = calcular().p, tem = fichas().map(x => x.nome);
  const linhas = TOTAIS.map(([k, r]) => ({ r, a: pl[k], b: ap[k], ok: Math.abs(pl[k] - ap[k]) < .5 }));
  const faltam = [...new Set(((S.estado && S.estado.planos) || []).concat(((S.estado && S.estado.agenda) || []).map(a => normalAgenda(a.musculacao)).filter(Boolean)))].filter(n => !tem.includes(n));
  return { linhas, faltam, tudo: !faltam.length && linhas.every(l => l.ok) };
}
function migracao() {
  const c = conferir(), n = v => v === undefined ? '–' : Math.round(v * 10) / 10;
  return `<section class="card"><h3>Deixar de usar a planilha</h3><p class="mut">1. Na planilha, baixe em CSV as abas DB_SESSOES, DB_SERIES, DB_CARDIO, DB_MEDIDAS e PLANOS. 2. Importe os arquivos em Dados. 3. Confira os totais e troque. A planilha não é alterada e dá para voltar.</p>
    <table class="rel"><thead><tr><th></th><th>Planilha</th><th>Aparelho</th></tr></thead><tbody>${c.linhas.map(l => `<tr><th scope="row">${l.r}</th><td>${n(l.a)}</td><td>${n(l.b)}${l.ok ? '' : ' <em>difere</em>'}</td></tr>`).join('')}</tbody></table>
    ${c.faltam.length ? `<p class="aviso">${icone('alerta')}<span>Fichas que ainda não estão no aparelho: ${esc(c.faltam.join(', '))}.</span></p>` : ''}
    <button class="bt ${c.tudo ? 'pri' : ''}" data-acao="so-aparelho">Usar só este aparelho</button></section>`;
}
export function telaAjustes() {
  const c = S.cfg, n = S.fila.length, guardada = !c && ls.get('cfgPlanilha', null);
  const p = (k, r, a = '') => entrada('p-' + k, r, perfil[k], `data-perfil="${k}" data-k="p-${k}" ${a}`), num = 'inputmode="decimal"';
  const pf = (k, r, o) => seletor('pf-' + k, r, o, prefs[k], `data-pref="${k}"`), liga = (k, r) => `<label class="liga"><span>${r}</span><input type="checkbox" role="switch" data-pref="${k}" ${prefs[k] ? 'checked' : ''}></label>`;
  const detalhe = f => f.tipo === 'serie' ? `${f.body.kg} kg × ${f.body.reps}` : (f.body.dados && f.body.dados.data) || '';
  return `${S.falhas.length ? `<section class="card"><h3>Registros recusados</h3><p class="mut">A planilha não aceitou estes itens. Eles continuam guardados aqui.</p><ul class="lista">${S.falhas.map((f, i) => `<li><span>${NOMES[f.tipo] || esc(f.tipo)} ${esc(detalhe(f))}<br><small class="mut">${esc(f.erro)}</small></span><span>${f.body.dados ? `<button class="link" data-acao="reenviar" data-i="${i}">Reenviar</button> ` : ''}<button class="link" data-acao="descartar" data-i="${i}">Descartar</button></span></li>`).join('')}</ul></section>` : ''}
  ${c ? `<section class="card"><h3>Sincronização</h3><p>${n ? plural(n, 'item aguardando envio', 'itens aguardando envio') : 'Tudo enviado.'}</p><p class="mut">Sem conexão, os registros ficam neste aparelho e sobem sozinhos depois.</p><button class="bt" data-acao="atualizar">Sincronizar agora</button></section>${migracao()}` : ''}
  <section class="card"><h3>Perfil</h3>${p('nome', 'Nome')}${p('objetivo', 'Objetivo')}<div class="lado">${p('altura', 'Altura (cm)', num)}${p('fcMax', 'FC máxima (bpm)', num)}</div>${seletor('p-avatar', 'Cor do avatar', [['limao', 'Limão'], ['azul', 'Azul'], ['laranja', 'Laranja'], ['rosa', 'Rosa']], perfil.avatar, 'data-perfil="avatar"')}</section>
  <section class="card"><h3>Metas</h3><div class="duas">${c ? '' : p('metaSessoes', 'Treinos de força por semana', num) + p('metaCardio', 'Cardio por semana (min)', num)}${p('metaPeso', 'Peso (kg)', num)}${p('metaCintura', 'Cintura (cm)', num)}${p('prot', 'Proteína (g/dia)', num)}${p('kcal', 'Calorias (kcal/dia)', num)}${p('agua', 'Água (ml/dia)', num)}${seletor('p-corrida', 'Corrida contínua', [[5, '5 km'], [10, '10 km']], perfil.corrida, 'data-perfil="corrida"')}</div>${c ? '<p class="mut">As metas de treinos e cardio por semana vêm da planilha.</p>' : ''}</section>
  <section class="card"><h3>Aparência</h3><div class="duas">${pf('tema', 'Tema', [['escuro', 'Escuro'], ['claro', 'Claro'], ['sistema', 'Do sistema']])}${pf('cor', 'Cor', [['amarelo', 'Amarelo'], ['limao', 'Limão'], ['azul', 'Azul'], ['laranja', 'Laranja']])}${pf('densidade', 'Densidade', [['normal', 'Confortável'], ['compacta', 'Compacta']])}${pf('unidade', 'Unidade de carga', [['kg', 'Quilos (kg)'], ['lb', 'Libras (lb)']])}</div>${c && prefs.unidade === 'lb' ? '<p class="mut">A planilha continua em kg. Textos de meta e última sessão, que vêm dela, aparecem em kg.</p>' : ''}</section>
  <section class="card"><h3>Timer, sons e lembretes</h3>${pf('descanso', 'Descanso', [['', 'O da ficha'], [45, '45 s'], [60, '60 s'], [90, '90 s'], [120, '2 min'], [180, '3 min']])}${liga('descansoAuto', 'Começar ao registrar a série')}${liga('som', 'Sons')}${liga('voz', 'Voz no fim do descanso')}${liga('vibrar', 'Vibração')}${liga('notificar', 'Avisar também fora do app')}<p class="mut">O som sai junto com a sua música e segue o volume de mídia. Teste com a música tocando.</p><button class="bt" data-acao="testar-aviso">Testar aviso</button><button class="bt" data-acao="ir" data-aba="perfil" data-sub="lembretes">Lembretes de treino, suplementos e refeições</button></section>
  <section class="card"><h3>Dados</h3><p class="mut">${c ? 'Fotos, nutrição, recuperação, planos, notas, lembretes e mudanças da semana existem só neste aparelho. Faça backup de vez em quando.' : 'Tudo fica só neste aparelho. Sem backup, perder o celular ou limpar os dados do navegador apaga seus treinos. Guarde o arquivo fora dele.'}</p>
    <button class="bt pri" data-acao="backup">Guardar backup</button><button class="bt" data-acao="backup" data-modo="baixar">Baixar o arquivo neste aparelho</button><label class="bt" tabindex="0">Restaurar backup ou importar CSV<input type="file" id="importar" accept=".json,.txt,.csv" multiple class="so-leitor"></label>
    <p class="mut">Para trazer o histórico antigo, baixe em CSV as abas DB_SESSOES, DB_SERIES, DB_CARDIO, DB_MEDIDAS e PLANOS da planilha e importe aqui. Importar de novo não duplica.</p>
    ${seletor('csv-col', 'Exportar em CSV', Object.keys(CSV), '')}<button class="bt" data-acao="csv">Baixar CSV</button></section>
  ${guardada ? `<section class="card"><h3>Planilha antiga</h3><p class="mut">A conexão continua guardada. Se voltar, os treinos feitos só no aparelho não vão para a planilha, mas continuam aqui.</p><button class="bt" data-acao="voltar-planilha">Voltar a usar a planilha</button><button class="bt perigo" data-acao="esquecer-planilha">Esquecer a planilha</button></section>` : ''}
  <details class="card mais" data-d="conexao"><summary>${c ? 'Conexão com a planilha' : 'Usar com uma planilha (opcional)'}</summary><p class="mut">Cole a URL do Apps Script e o token, ou abra o link de configuração.</p>
    ${entrada('c-url', 'URL do Apps Script (termina em /exec)', c ? c.url : '', 'type="url" autocapitalize="off" data-k="c-url"')}${entrada('c-tok', 'Token', c ? c.token : '', 'type="password" autocapitalize="off" data-k="c-tok"')}
    <button class="bt" data-acao="salvar-cfg">Salvar e testar</button></details>
  ${c ? `<section class="card"><h3>Privacidade</h3><p class="mut">O token fica guardado neste aparelho e só é enviado à planilha. Ele não entra no backup. Se perder o celular, troque o token na planilha.</p><button class="bt perigo" data-acao="desconectar">Desconectar este aparelho</button><button class="bt perigo" data-acao="limpar-cache">Limpar cópia local da planilha</button></section>` : ''}
  <p class="mut centro">Training OS, versão 5</p>`;
}

const CSV = {
  'Sessões': ['sessoes', [['data', 'data'], ['plano', 'plano'], ['series', 'series'], ['volume_kg', 'vol'], ['duracao_min', 'min'], ['observacao', 'obs']]],
  'Séries': ['series', [['data', 'data'], ['plano', 'plano'], ['exercicio', 'nome'], ['serie', 'n'], ['kg', 'kg'], ['reps', 'reps'], ['rir', 'rir'], ['no_lugar_de', 'noLugarDe']]],
  Cardio: ['cardio', [['data', 'data'], ['tipo', 'tipo'], ['equipamento', 'equip'], ['duracao_min', 'duracao'], ['distancia_km', 'distancia'], ['continua_km', 'continua'], ['fc_media', 'fcMedia'], ['fc_max', 'fcMax'], ['rpe', 'rpe'], ['calorias', 'kcal'], ['observacao', 'obs']]],
  Medidas: ['medidas', ['data', 'peso', 'gordura', 'peito', 'cintura', 'quadril', 'bracoD', 'bracoE', 'coxaD', 'coxaE', 'panturrilha', 'fcRepouso', 'obs'].map(k => [k, k])],
  'Recuperação': ['recuperacao', ['data', 'horas', 'qualidade', 'fadiga', 'dor', 'motivacao', 'percepcao', 'fc'].map(k => [k, k])],
  'Nutrição': ['nutricao', ['data', 'nome', 'kcal', 'prot', 'carb', 'gord', 'agua'].map(k => [k, k])],
};
async function restaurar(b) {
  if (b.app !== 'training-os' || typeof b.dados !== 'object') throw new Error('formato');
  let n = 0;
  for (const [id, src] of Object.entries(b.fotos || {})) if (/^data:image\/jpeg;base64,[\w+/=]+$/.test(src)) await gravar('foto:' + id, src);
  for (const k of Object.keys(D)) if (Array.isArray(b.dados[k])) { const l = b.dados[k].filter(x => x && typeof x === 'object' && x.id).map(x => k === 'planos' && D.planos.some(y => y.id !== x.id && y.nome === x.nome) ? { ...x, nome: x.nome + ' (backup)' } : x); n += l.length; D[k] = unir(k, D[k], l); await gravar(k); }
  Object.keys(perfil).forEach(k => { if (b.perfil && k in b.perfil) perfil[k] = b.perfil[k]; }); salvarPerfil();
  Object.keys(prefs).forEach(k => { if (b.prefs && k in b.prefs) prefs[k] = b.prefs[k]; }); if (b.prefs) prefs.cor = corDe(b.prefs); prefs.visual = 2; salvarPrefs();
  return n;
}
export async function importar(arqs) {
  let n = 0;
  for (const a of arqs) {
    try {
      const t = await a.text();
      if (/^\s*\{/.test(t)) n += await restaurar(JSON.parse(t));
      else { const r = daPlanilha(t); if (!Object.keys(r).length) throw new Error('colunas'); for (const [k, l] of Object.entries(r)) { n += l.length; if (k === 'agenda') { perfil.agenda = l; salvarPerfil(); continue; } D[k] = k === 'planos' ? unirFichas(D[k], l) : unir(k, D[k], l); if (!await gravar(k)) return; } }
    } catch { toast('Não reconheci o arquivo ' + a.name + '.', 5000); return; }
  }
  toast(plural(n, 'registro importado', 'registros importados'));
}
export const acoes = {
  async backup(b) {
    const fotos = {}; for (const f of D.fotos) fotos[f.id] = await lerFoto(f.id);
    const nome = 'training-os-' + chaveDia(new Date()), txt = JSON.stringify({ app: 'training-os', versao: 1, dados: D, fotos, perfil, prefs });
    // No celular, o menu de compartilhar leva o arquivo para o Drive ou o WhatsApp. O Chrome recusa .json ali, então vai como .txt.
    const arq = new File([txt], nome + '.txt', { type: 'text/plain' });
    if (b.dataset.modo !== 'baixar' && matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [arq] })) {
      try { await navigator.share({ files: [arq], title: nome }); ls.set('backupEm', Date.now()); toast('Backup enviado'); return; }
      catch (e) { if (e.name === 'AbortError') { toast('Backup não enviado.'); return; } }
    }
    baixar(nome + '.json', txt, 'application/json'); ls.set('backupEm', Date.now()); toast('Backup baixado');
  },
  csv() {
    const n = document.querySelector('#csv-col').value, [k, cols] = CSV[n];
    const l = k === 'series' ? D.sessoes.flatMap(s => (s.sets || []).map(x => ({ ...x, data: s.data, plano: s.plano }))) : D[k];
    if (!l.length) return toast('Nada para exportar em ' + n + '.');
    baixar(`training-os-${k}.csv`, csv(cols, l), 'text/csv');
  },
  async desconectar() {
    if (S.fila.length) return toast('Há itens na fila. Sincronize antes de desconectar.');
    if (await confirmar('Desconectar este aparelho?', 'O endereço e o token serão apagados daqui e o app passa a usar só os dados deste aparelho. Guarde-os para conectar de novo.', 'Desconectar')) { S.cfg = null; ls.set('cfg', null); }
  },
  async 'so-aparelho'() {
    if (S.fila.length || S.falhas.length) return toast('Há registros não enviados. Resolva-os antes de trocar.', 4000);
    if (!S.estado || S.estado.sessaoAtiva) return toast('Encerre a sessão antes de trocar.', 4000);
    const c = conferir();
    if (!await confirmar('Usar só este aparelho?', (c.tudo ? 'Os totais batem com os da planilha.' : 'Os totais ou as fichas não batem com a planilha: o que falta não aparecerá no app até ser importado.') + ' O endereço fica guardado para você voltar, se precisar.', c.tudo ? 'Trocar' : 'Trocar mesmo assim')) return;
    const p = S.estado.painel || {}, ag = S.estado.agenda || [];
    if (ag.length === 7) perfil.agenda = ag.map((a, i) => ({ musculacao: a.musculacao || 'Descanso', cardio: a.cardio || '-', obs: ((perfil.agenda || [])[i] || {}).obs || '' }));
    if (p.metaSessoes) perfil.metaSessoes = p.metaSessoes; if (p.metaCardio) perfil.metaCardio = p.metaCardio;
    salvarPerfil(); ls.set('cfgPlanilha', S.cfg); S.cfg = null; ls.set('cfg', null); toast('Pronto. Faça um backup agora.', 5000);
  },
  async 'esquecer-planilha'() { if (await confirmar('Esquecer a planilha?', 'O endereço e o token serão apagados deste aparelho. A planilha em si não muda.', 'Esquecer')) ls.set('cfgPlanilha', null); },
};
