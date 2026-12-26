import { S, ls } from '../estado.js';
import { D, gravar, lerFoto } from '../dados.js';
import { esc, toast, confirmar, entrada, seletor, baixar } from '../ui.js';
import { plural, chaveDia } from '../dominio.js';
import { prefs, perfil, salvarPrefs, salvarPerfil } from '../prefs.js';
import { csv, daPlanilha, unir, ics } from '../analise.js';

const NOMES = { serie: 'Série', cardio: 'Cardio', medidas: 'Medidas', exec: 'Execução', trocar: 'Troca de exercício' };
export function telaAjustes() {
  const c = S.cfg, n = S.fila.length;
  const p = (k, r, a = '') => entrada('p-' + k, r, perfil[k], `data-perfil="${k}" data-k="p-${k}" ${a}`), num = 'inputmode="decimal"';
  const pf = (k, r, o) => seletor('pf-' + k, r, o, prefs[k], `data-pref="${k}"`), liga = (k, r) => `<label class="liga"><span>${r}</span><input type="checkbox" role="switch" data-pref="${k}" ${prefs[k] ? 'checked' : ''}></label>`;
  const detalhe = f => f.tipo === 'serie' ? `${f.body.kg} kg × ${f.body.reps}` : (f.body.dados && f.body.dados.data) || '';
  return `${S.falhas.length ? `<section class="card"><h3>Registros recusados</h3><p class="mut">A planilha não aceitou estes itens. Eles continuam guardados aqui.</p><ul class="lista">${S.falhas.map((f, i) => `<li><span>${NOMES[f.tipo] || esc(f.tipo)} ${esc(detalhe(f))}<br><small class="mut">${esc(f.erro)}</small></span><span>${f.body.dados ? `<button class="link" data-acao="reenviar" data-i="${i}">Reenviar</button> ` : ''}<button class="link" data-acao="descartar" data-i="${i}">Descartar</button></span></li>`).join('')}</ul></section>` : ''}
  ${c ? `<section class="card"><h3>Sincronização</h3><p>${n ? plural(n, 'item aguardando envio', 'itens aguardando envio') : 'Tudo enviado.'}</p><p class="mut">Sem conexão, os registros ficam neste aparelho e sobem sozinhos depois.</p><button class="bt" data-acao="atualizar">Sincronizar agora</button></section>
  <section class="card"><h3>Perfil</h3>${p('nome', 'Nome')}${p('objetivo', 'Objetivo')}<div class="lado">${p('altura', 'Altura (cm)', num)}${p('fcMax', 'FC máxima (bpm)', num)}</div>${seletor('p-avatar', 'Cor do avatar', [['limao', 'Limão'], ['azul', 'Azul'], ['laranja', 'Laranja'], ['rosa', 'Rosa']], perfil.avatar, 'data-perfil="avatar"')}</section>
  <section class="card"><h3>Metas</h3><div class="duas">${p('metaPeso', 'Peso (kg)', num)}${p('metaCintura', 'Cintura (cm)', num)}${p('prot', 'Proteína (g/dia)', num)}${p('kcal', 'Calorias (kcal/dia)', num)}${p('agua', 'Água (ml/dia)', num)}${seletor('p-corrida', 'Corrida contínua', [[5, '5 km'], [10, '10 km']], perfil.corrida, 'data-perfil="corrida"')}</div><p class="mut">As metas de treinos e cardio por semana vêm da planilha.</p></section>
  <section class="card"><h3>Aparência</h3><div class="duas">${pf('tema', 'Tema', [['escuro', 'Escuro'], ['claro', 'Claro'], ['sistema', 'Do sistema']])}${pf('cor', 'Cor', [['limao', 'Limão'], ['azul', 'Azul'], ['laranja', 'Laranja']])}${pf('densidade', 'Densidade', [['normal', 'Confortável'], ['compacta', 'Compacta']])}${pf('unidade', 'Unidade de carga', [['kg', 'Quilos (kg)'], ['lb', 'Libras (lb)']])}</div>${prefs.unidade === 'lb' ? '<p class="mut">A planilha continua em kg. Textos de meta e última sessão, que vêm dela, aparecem em kg.</p>' : ''}</section>
  <section class="card"><h3>Timer, sons e lembretes</h3>${pf('descanso', 'Descanso', [['', 'O da ficha'], [45, '45 s'], [60, '60 s'], [90, '90 s'], [120, '2 min'], [180, '3 min']])}${liga('som', 'Sons')}${liga('vibrar', 'Vibração')}${liga('notificar', 'Notificar o fim do timer')}
    ${entrada('pf-lembrete', 'Horário do lembrete de treino', prefs.lembrete, 'type="time" data-pref="lembrete"')}<button class="bt" data-acao="lembretes">Baixar lembretes para a agenda</button><p class="mut">Gera um arquivo .ics com seus dias de treino. O app não envia alertas quando está fechado.</p></section>
  <section class="card"><h3>Dados</h3><p class="mut">Fotos, nutrição, recuperação, planos e notas existem só neste aparelho. Faça backup de vez em quando.</p>
    <button class="bt pri" data-acao="backup">Baixar backup</button><label class="bt" tabindex="0">Restaurar backup ou importar CSV<input type="file" id="importar" accept=".json,.csv" multiple class="so-leitor"></label>
    <p class="mut">Para trazer o histórico antigo, baixe em CSV as abas DB_SESSOES, DB_SERIES, DB_CARDIO e DB_MEDIDAS da planilha e importe aqui.</p>
    ${seletor('csv-col', 'Exportar em CSV', Object.keys(CSV), '')}<button class="bt" data-acao="csv">Baixar CSV</button></section>` : ''}
  <section class="card"><h3>Conexão com a planilha</h3><p class="mut">Cole a URL do Apps Script e o token, ou abra o link de configuração.</p>
    ${entrada('c-url', 'URL do Apps Script (termina em /exec)', c ? c.url : '', 'type="url" autocapitalize="off" data-k="c-url"')}${entrada('c-tok', 'Token', c ? c.token : '', 'type="password" autocapitalize="off" data-k="c-tok"')}
    <button class="bt ${c ? '' : 'pri'}" data-acao="salvar-cfg">Salvar e testar</button></section>
  ${c ? `<section class="card"><h3>Privacidade</h3><p class="mut">O token fica guardado neste aparelho e só é enviado à planilha. Ele não entra no backup. Se perder o celular, troque o token na planilha.</p><button class="bt perigo" data-acao="desconectar">Desconectar este aparelho</button><button class="bt perigo" data-acao="limpar-cache">Limpar cópia local da planilha</button></section>` : ''}
  <p class="mut centro">Training OS, versão 4</p>`;
}

const CSV = {
  'Sessões': ['sessoes', [['data', 'data'], ['plano', 'plano'], ['series', 'series'], ['volume_kg', 'vol'], ['duracao_min', 'min'], ['observacao', 'obs']]],
  'Séries': ['series', [['data', 'data'], ['plano', 'plano'], ['exercicio', 'nome'], ['serie', 'n'], ['kg', 'kg'], ['reps', 'reps'], ['rir', 'rir']]],
  Cardio: ['cardio', [['data', 'data'], ['tipo', 'tipo'], ['equipamento', 'equip'], ['duracao_min', 'duracao'], ['distancia_km', 'distancia'], ['continua_km', 'continua'], ['fc_media', 'fcMedia'], ['fc_max', 'fcMax'], ['rpe', 'rpe'], ['calorias', 'kcal'], ['observacao', 'obs']]],
  Medidas: ['medidas', ['data', 'peso', 'gordura', 'peito', 'cintura', 'quadril', 'bracoD', 'bracoE', 'coxaD', 'coxaE', 'panturrilha', 'fcRepouso', 'obs'].map(k => [k, k])],
  'Recuperação': ['recuperacao', ['data', 'horas', 'qualidade', 'fadiga', 'dor', 'motivacao', 'percepcao', 'fc'].map(k => [k, k])],
  'Nutrição': ['nutricao', ['data', 'nome', 'kcal', 'prot', 'carb', 'gord', 'agua'].map(k => [k, k])],
};
async function restaurar(b) {
  if (b.app !== 'training-os' || typeof b.dados !== 'object') throw new Error('formato');
  let n = 0;
  for (const [id, src] of Object.entries(b.fotos || {})) if (/^data:image\/jpeg;base64,[\w+/=]+$/.test(src)) await gravar('foto:' + id, src);
  for (const k of Object.keys(D)) if (Array.isArray(b.dados[k])) { const l = b.dados[k].filter(x => x && typeof x === 'object' && x.id); n += l.length; D[k] = unir(k, D[k], l); await gravar(k); }
  Object.keys(perfil).forEach(k => { if (b.perfil && k in b.perfil) perfil[k] = b.perfil[k]; }); salvarPerfil();
  Object.keys(prefs).forEach(k => { if (b.prefs && k in b.prefs) prefs[k] = b.prefs[k]; }); salvarPrefs();
  return n;
}
export async function importar(arqs) {
  let n = 0;
  for (const a of arqs) {
    try {
      const t = await a.text();
      if (/\.json$/i.test(a.name)) n += await restaurar(JSON.parse(t));
      else { const r = daPlanilha(t); if (!Object.keys(r).length) throw new Error('colunas'); for (const [k, l] of Object.entries(r)) { n += l.length; D[k] = unir(k, D[k], l); await gravar(k); } }
    } catch { toast('Não reconheci o arquivo ' + a.name + '.', 5000); return; }
  }
  toast(plural(n, 'registro importado', 'registros importados'));
}
export const acoes = {
  async backup() {
    const fotos = {}; for (const f of D.fotos) fotos[f.id] = await lerFoto(f.id);
    baixar(`training-os-${chaveDia(new Date())}.json`, JSON.stringify({ app: 'training-os', versao: 1, dados: D, fotos, perfil, prefs }), 'application/json');
    ls.set('backupEm', Date.now());
  },
  csv() {
    const n = document.querySelector('#csv-col').value, [k, cols] = CSV[n];
    const l = k === 'series' ? D.sessoes.flatMap(s => (s.sets || []).map(x => ({ ...x, data: s.data, plano: s.plano }))) : D[k];
    if (!l.length) return toast('Nada para exportar em ' + n + '.');
    baixar(`training-os-${k}.csv`, csv(cols, l), 'text/csv');
  },
  lembretes() { const a = S.estado && S.estado.agenda; if (!a || !a.length) return toast('Agenda ainda não carregada.'); baixar('treinos.ics', ics(a, prefs.lembrete || '18:00', chaveDia(new Date())), 'text/calendar'); },
  async desconectar() {
    if (S.fila.length) return toast('Há itens na fila. Sincronize antes de desconectar.');
    if (await confirmar('Desconectar este aparelho?', 'O endereço e o token serão apagados daqui. Guarde-os para conectar de novo.', 'Desconectar')) { S.cfg = null; ls.set('cfg', null); }
  },
};
