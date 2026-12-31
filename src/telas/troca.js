// Fazer outro exercício hoje. Antes da primeira série, e se ele existe no catálogo, a planilha troca o exercício.
// Senão as séries ficam só no aparelho: a planilha não aceita trocar com séries registradas nem nomes fora do catálogo.
// Sem planilha, a troca é sempre um exercício normal da sessão (trocarLocal).
import { S, cron, salvar, salvarCron, enfileirar } from '../estado.js';
import { trocarLocal, idDe } from '../local.js';
import { D } from '../dados.js';
import { esc, entrada, toast, icone } from '../ui.js';
import { infoEx, substitutos } from '../catalogo.js';
import { subDe, grupo, alvoSeries, feitasHoje } from '../plano.js';

export const t = { motivo: 'Máquina ocupada', nome: '', outro: '' };
const MOTIVOS = ['Máquina ocupada', 'Sem o equipamento', 'Dor ou desconforto', 'Preferência'];
export function faixaTroca(ex) {
  const s = subDe(ex); if (!s) return '';
  const g = s.grupo ? ` As séries contam para ${s.grupo}, não para a progressão de ${s.de.nome}.` : ` As séries não contam para a progressão de ${s.de.nome}.`;
  return `<div class="card"><p><b>${esc(s.local ? s.nome : ex.nome)} no lugar de ${esc(s.de.nome)}</b></p><p class="mut">${esc(s.motivo)}.${esc(g)}${s.local ? ' Ficam neste aparelho e vão para a planilha na observação da sessão.' : ''}</p>${s.local ? `<button class="bt" data-acao="destrocar" data-o="${ex.ordem}">Voltar para ${esc(s.de.nome)}</button>` : ''}</div>`;
}
export function formTroca(ex) {
  if (subDe(ex)) return '';
  const i = infoEx(ex.exId, ex.nome), rec = substitutos(i).map(x => x.nome), cat = (S.estado.catalogo || []).filter(n => n !== ex.nome && !rec.includes(n)), op = l => l.map(n => `<option ${n === t.nome ? 'selected' : ''}>${esc(n)}</option>`).join('');
  return `<h2>Trocar ${esc(ex.nome)} só hoje</h2>
    <fieldset class="abas3 motivos"><legend class="f">Motivo</legend>${MOTIVOS.map(m => `<label><input type="radio" name="tr-motivo" data-tr="motivo" value="${m}" ${m === t.motivo ? 'checked' : ''}><span>${m}</span></label>`).join('')}</fieldset>
    ${rec.length ? `<p class="f">Mesmo grupo: ${esc(i.grupo)}</p><div class="opcoes">${rec.map(n => `<button data-acao="trocar" data-o="${ex.ordem}" data-nome="${esc(n)}"><span>${esc(n)}</span>${icone('ir')}</button>`).join('')}</div>` : ''}
    <details class="mais" data-d="troca"><summary>Outro exercício</summary>${cat.length ? `<label class="f" for="tr-nome">Do catálogo</label><select id="tr-nome" data-tr="nome"><option value="">Escolher</option>${op(cat)}</select>` : ''}
    ${entrada('tr-outro', 'Ou digite o nome', t.outro, 'data-tr="outro" data-k="tr-outro" maxlength="60"')}<button class="bt pri" data-acao="trocar" data-o="${ex.ordem}">Trocar só hoje</button></details>`;
}
// Devolve false se não trocou e a nova ordem quando ela muda
export function trocar(ex, nome = t.outro.trim() || t.nome) {
  if (!nome) return toast('Escolha ou digite o exercício.'), false;
  const i = infoEx('', nome), n = Math.max(1, alvoSeries(ex) - feitasHoje(ex)), c = cron(); c.subs ||= {};
  const s = { de: { exId: ex.exId, nome: ex.nome }, motivo: t.motivo, grupo: (i && i.grupo) || grupo(ex) };
  if (!S.cfg) {
    if (idDe(nome) === ex.exId) return toast('Este já é o exercício.'), false;
    const o = trocarLocal(ex, nome, n); c.subs[o] = s; salvarCron(); salvar(); t.nome = t.outro = ''; toast('Hoje: ' + nome); return o;
  }
  if ((S.estado.catalogo || []).includes(nome) && !ex.sets.some(x => x.ok || x.editando)) {
    c.subs[ex.ordem] = s; salvarCron(); enfileirar('trocar', { action: 'trocar', sid: S.estado.sessaoId, ordem: ex.ordem, nome });
  } else {
    const id = i ? i.id : 'livre:' + nome.toLowerCase(), u = D.sessoes.flatMap(x => (x.sets || []).filter(y => y.exId === id)).pop();
    c.subs[ex.ordem] = { ...s, local: true, exId: id, nome: i ? i.nome : nome, sets: Array.from({ length: n }, (_, k) => ({ n: 101 + k, kg: u ? u.kg : '', reps: '', rir: '', ok: false, sub: true })) }; salvarCron();
  }
  t.nome = t.outro = ''; toast('Hoje: ' + nome);
}
export function destrocar(ex) {
  const c = cron(), s = c.subs[ex.ordem], feitas = s.sets.filter(x => x.ok);
  if (feitas.length) { c.subs[ex.ordem] = { ...s, sets: feitas, fim: true }; } else delete c.subs[ex.ordem];
  salvarCron();
}
// Texto que vai para a planilha com a observação da sessão
export function obsTrocas() {
  return Object.entries(cron().subs || {}).map(([o, s]) => {
    const ex = S.estado.exercicios.find(e => e.ordem === Number(o)); if (!ex || (!s.local && ex.exId === s.de.exId)) return '';
    const l = s.local ? s.sets.filter(x => x.ok) : []; if (s.local && !l.length) return '';
    return `${s.de.nome} trocado por ${s.local ? s.nome : ex.nome} (${s.motivo.toLowerCase()})${l.length ? ': ' + l.map(x => `${x.kg} kg x ${x.reps}, RIR ${x.rir}`).join('; ') : ''}.`;
  }).filter(Boolean).join(' ');
}
