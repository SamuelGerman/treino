import { S, ls, uid } from '../estado.js';
import { D, guardar, remover, gravar } from '../dados.js';
import { $, esc, toast, confirmar, entrada, seletor, vazio, baixar } from '../ui.js';
import { prefs } from '../prefs.js';
import { TIPOS, SIGLAS, doDia, aAvisar, textoDias, ics } from '../lembretes.js';
import { agendaEm, hojeK, maisDias } from '../plano.js';

const f = { tipo: 'suplemento', dias: 'todos', quais: [] };
export const lembretesHoje = () => doDia(D.lembretes, D.marcas, hojeK(), agendaEm(hojeK()));
const linhaHoje = l => `<li class="${l.feito ? 'ok' : ''}"><label class="liga"><span>${esc(l.hora)} <b>${esc(l.titulo)}</b></span><input type="checkbox" data-marca="${esc(l.id)}" ${l.feito ? 'checked' : ''}></label></li>`;
export const cartaoHoje = () => { const l = lembretesHoje(); return l.length ? `<section class="card"><h3>Lembretes de hoje <small>${l.filter(x => x.feito).length} de ${l.length}</small></h3><ul class="lemb">${l.map(linhaHoje).join('')}</ul></section>` : ''; };

export function telaLembretes() {
  return `${cartaoHoje()}<section class="card"><h3>Meus lembretes</h3>${D.lembretes.length ? `<ul class="lista">${D.lembretes.map(l => `<li><span><b>${esc(l.titulo)}</b><br><small class="mut">${esc(l.hora)}, ${esc(textoDias(l))}${l.ativo ? '' : '. Desligado'}</small></span><span><button class="link" data-acao="lb-ligar" data-id="${esc(l.id)}">${l.ativo ? 'Desligar' : 'Ligar'}</button><button class="link" data-acao="lb-excluir" data-id="${esc(l.id)}">Excluir</button></span></li>`).join('')}</ul>` : vazio('timer', 'Nenhum lembrete', 'Crie para treino, creatina, refeições ou água.')}</section>
  <section class="card"><h3>Novo lembrete</h3><div class="lado">${seletor('lb-tipo', 'Tipo', Object.entries(TIPOS), f.tipo, 'data-lb="tipo"')}${entrada('lb-hora', 'Horário', f.tipo === 'treino' ? prefs.lembrete : '08:00', 'type="time"')}</div>
    ${entrada('lb-tit', 'Nome', { treino: 'Treino', suplemento: 'Creatina', refeicao: 'Almoço', agua: 'Beber água', outro: '' }[f.tipo], 'maxlength="60"')}
    ${seletor('lb-dias', 'Dias', [['todos', 'Todos os dias'], ['treino', 'Dias de treino'], ['escolher', 'Escolher dias']], f.dias, 'data-lb="dias"')}
    ${f.dias === 'escolher' ? `<div class="dias">${SIGLAS.map((s, i) => `<label><input type="checkbox" data-lbdia="${i}" ${f.quais.includes(i) ? 'checked' : ''}><span>${s}</span></label>`).join('')}</div>` : ''}
    <button class="bt pri" data-acao="lb-criar">Adicionar lembrete</button></section>
  <section class="card"><h3>Avisos</h3><label class="liga"><span>Notificar com o app aberto ou em segundo plano</span><input type="checkbox" role="switch" data-pref="avisar" ${prefs.avisar ? 'checked' : ''}></label>
    <p class="mut">O celular pode suspender o app em segundo plano. Para receber sempre, coloque os lembretes na agenda do aparelho.</p><button class="bt" data-acao="lembretes">Baixar lembretes para a agenda</button><p class="mut">Gera um arquivo .ics. Ao mudar lembretes, apague os antigos da agenda e importe de novo. Usa a agenda de treinos da planilha, sem as mudanças feitas em Semana.</p></section>`;
}
export function mudarForm(t) { f[t.dataset.lb] = t.value; if (t.dataset.lb === 'tipo' && t.value === 'treino') f.dias = 'treino'; }
export function mudarDiaForm(i, on) { f.quais = f.quais.filter(x => x !== i).concat(on ? i : []).sort(); }
export function marcar(id, on) { const h = hojeK(), k = id + '|' + h; D.marcas = D.marcas.filter(m => m.data >= maisDias(h, -60)); return on ? guardar('marcas', { id: k, data: h }) : remover('marcas', k); }

export async function avisar() {
  if (!S.estado || !D.lembretes.length) return;
  const h = hojeK(), agora = new Date().toTimeString().slice(0, 5); let v = ls.get('avisados', {}); if (v.data !== h) v = { data: h, ids: [] };
  const l = aAvisar(lembretesHoje(), v.ids, agora); if (!l.length) return;
  ls.set('avisados', { data: h, ids: v.ids.concat(l.map(x => x.id)) });
  const txt = l.map(x => x.titulo).join(', ');
  if (!document.hidden) toast('Lembrete: ' + txt, 6000);
  else if (prefs.avisar && 'Notification' in window && Notification.permission === 'granted') try { await (await navigator.serviceWorker.ready).showNotification(txt, { tag: 'lembrete', icon: 'icons/icon.svg' }); } catch { /* sem suporte */ }
}
export const acoes = {
  async 'lb-criar'() {
    const titulo = $('#lb-tit').value.trim(), hora = $('#lb-hora').value, dias = f.dias === 'escolher' ? f.quais.slice() : f.dias;
    if (!titulo || !/^\d\d:\d\d$/.test(hora)) return toast('Informe nome e horário.');
    if (!dias.length) return toast('Escolha pelo menos um dia.');
    await guardar('lembretes', { id: uid(), tipo: f.tipo, titulo, hora, dias, ativo: true }); toast('Lembrete adicionado');
  },
  'lb-ligar'(b) { const l = D.lembretes.find(x => x.id === b.dataset.id); l.ativo = !l.ativo; return gravar('lembretes').then(() => {}); },
  async 'lb-excluir'(b) { if (await confirmar('Excluir lembrete?', 'Se ele já está na agenda do celular, apague lá também.', 'Excluir')) await remover('lembretes', b.dataset.id); },
  lembretes() { if (!D.lembretes.some(l => l.ativo)) return toast('Crie um lembrete antes.'); baixar('lembretes.ics', ics(D.lembretes, S.estado && S.estado.agenda, hojeK()), 'text/calendar'); },
};
