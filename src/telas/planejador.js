import { S, uid } from '../estado.js';
import { D, guardar, remover } from '../dados.js';
import { $, esc, icone, vazio, toast, confirmar, entrada, seletor } from '../ui.js';
import { EXERCICIOS, GRUPOS, infoEx } from '../catalogo.js';
import { num, plural, chaveDia, dia } from '../dominio.js';
import { planoTsv } from '../analise.js';
import { renomearNaAgenda } from '../local.js';

const ed = { id: null, antes: '' };
const DIVISOES = {
  'A/B (superior e inferior)': { Superior: ['Peito', 'Costas', 'Deltoides', 'Costas', 'Tríceps', 'Bíceps'], Inferior: ['Quadríceps', 'Posteriores', 'Glúteos', 'Quadríceps', 'Panturrilhas', 'Abdômen'] },
  'ABC (empurrar, puxar, pernas)': { Empurrar: ['Peito', 'Peito', 'Deltoides', 'Deltoides', 'Tríceps'], Puxar: ['Costas', 'Costas', 'Costas', 'Bíceps', 'Bíceps'], Pernas: ['Quadríceps', 'Posteriores', 'Glúteos', 'Quadríceps', 'Panturrilhas'] },
  'ABCD': { 'Superior 1': ['Peito', 'Costas', 'Deltoides', 'Tríceps', 'Bíceps'], 'Inferior 1': ['Quadríceps', 'Quadríceps', 'Posteriores', 'Panturrilhas', 'Abdômen'], 'Superior 2': ['Costas', 'Peito', 'Costas', 'Deltoides', 'Bíceps', 'Tríceps'], 'Inferior 2': ['Posteriores', 'Glúteos', 'Quadríceps', 'Posteriores', 'Panturrilhas'] },
};
const item = e => ({ nome: e.nome, series: 3, repsMin: e.repsMin, repsMax: e.repsMax, rirMin: e.rirMin, rirMax: e.rirMax, descanso: e.descanso, incr: e.incr });
// o nome identifica a ficha na agenda e nas sessões, então não se repete
const existe = (nome, id) => D.planos.some(p => p.id !== id && p.nome.toLowerCase() === nome.toLowerCase());
const livre = nome => { let n = nome, i = 2; while (existe(n)) n = nome + ' ' + i++; return n; };
const novo = (nome, itens) => ({ id: uid(), nome: livre(nome), itens, inicio: '', semanas: 8, versoes: [] });
const plano = () => D.planos.find(p => p.id === ed.id);

export function semanaBloco(p, hoje) {
  if (!p.inicio) return '';
  const n = Math.floor((dia(hoje) - dia(p.inicio)) / 6048e5) + 1;
  return n < 1 ? 'Bloco ainda não começou' : n > p.semanas ? 'Bloco concluído: hora de revisar o plano' : `Semana ${n} de ${p.semanas}${n === p.semanas ? ': boa semana para reduzir o volume' : ''}`;
}

export function telaPlanejador() {
  const p = plano();
  if (p) return editor(p);
  const hoje = chaveDia(new Date());
  return `<section class="card"><h3>${S.cfg ? 'Meus planos' : 'Minhas fichas'}</h3>${D.planos.length ? `<ul class="lista">${D.planos.map(x => `<li><span><b>${esc(x.nome)}</b><br><small class="mut">${plural(x.itens.length, 'exercício', 'exercícios')}${x.inicio ? '. ' + esc(semanaBloco(x, hoje)) : ''}</small></span><button class="link" data-acao="pl-abrir" data-id="${esc(x.id)}">Editar</button></li>`).join('')}</ul>` : vazio('halter', 'Nenhum plano criado', S.cfg ? 'Monte aqui e copie para a aba PLANOS da planilha.' : 'Crie do zero ou comece por um modelo.')}
    <button class="bt pri" data-acao="pl-novo">Novo plano</button></section>
  <section class="card"><h3>Criar a partir de um modelo</h3>${seletor('pl-div', 'Divisão', Object.keys(DIVISOES), '')}<button class="bt" data-acao="pl-divisao">Criar divisão</button>
    ${S.cfg && Object.keys(S.modelos).length ? seletor('pl-mod', 'Ficha atual da planilha', Object.keys(S.modelos), '') + '<button class="bt" data-acao="pl-modelo">Copiar ficha</button>' : ''}</section>`;
}
function editor(p) {
  const c = (i, k, r, v) => `<label><span>${r}</span><input inputmode="decimal" data-pl="${k}" data-i="${i}" value="${esc(String(v).replace('.', ','))}"></label>`;
  return `<section class="card"><button class="link" data-acao="pl-fechar">Voltar aos planos</button>
    ${entrada('pl-nome', 'Nome', p.nome, 'data-pl="nome"')}
    <div class="lado">${entrada('pl-ini', 'Início do bloco', p.inicio, 'type="date" data-pl="inicio"')}${seletor('pl-sem', 'Semanas', [4, 5, 6, 7, 8, 9, 10, 11, 12], p.semanas, 'data-pl="semanas"')}</div>
    ${p.inicio ? `<p class="alvo">${esc(semanaBloco(p, chaveDia(new Date())))}</p>` : ''}</section>
  ${p.itens.map((x, i) => `<section class="card item"><div class="meta"><b>${i + 1}. ${esc(x.nome)}</b><span class="mini"><button class="bi" data-acao="pl-mover" data-i="${i}" data-d="-1" aria-label="Subir ${esc(x.nome)}" ${i ? '' : 'disabled'}>${icone('cima')}</button><button class="bi" data-acao="pl-mover" data-i="${i}" data-d="1" aria-label="Descer ${esc(x.nome)}" ${i < p.itens.length - 1 ? '' : 'disabled'}>${icone('baixo')}</button><button class="bi" data-acao="pl-tirar" data-i="${i}" aria-label="Remover ${esc(x.nome)}">${icone('x')}</button></span></div>
    <div class="grade4">${c(i, 'series', 'Séries', x.series)}${c(i, 'repsMin', 'Reps mín.', x.repsMin)}${c(i, 'repsMax', 'Reps máx.', x.repsMax)}${c(i, 'descanso', 'Descanso (s)', x.descanso)}${c(i, 'rirMin', 'RIR mín.', x.rirMin)}${c(i, 'rirMax', 'RIR máx.', x.rirMax)}${c(i, 'incr', 'Aumento (kg)', x.incr)}</div></section>`).join('')}
  <section class="card"><label class="f" for="pl-add">Adicionar exercício</label><select id="pl-add"><option value="">Escolher</option>${GRUPOS.map(g => `<optgroup label="${g}">${EXERCICIOS.filter(e => e.grupo === g).map(e => `<option>${e.nome}</option>`).join('')}</optgroup>`).join('')}</select>
    ${S.cfg && p.itens.length > 8 ? `<p class="aviso">${icone('alerta')}<span>Cada bloco da aba PLANOS tem 8 linhas. Reduza para 8 exercícios antes de copiar.</span></p>` : ''}
    ${S.cfg ? `<button class="bt pri" data-acao="pl-copiar" ${p.itens.length ? '' : 'disabled'}>Copiar para a planilha</button><p class="mut">Na aba PLANOS, cole na primeira linha do bloco da ficha, na coluna #. As sessões usam sempre o que está na planilha.</p>` : '<p class="mut">As mudanças valem a partir do próximo treino iniciado. Escolha os dias em Semana.</p>'}
    <div class="lado"><button class="bt" data-acao="pl-duplicar">Duplicar</button><button class="bt perigo" data-acao="pl-excluir">Excluir</button></div></section>
  ${p.versoes.length ? `<section class="card"><h3>Versões anteriores</h3><ul class="lista">${p.versoes.map((v, i) => `<li><span>${esc(new Date(v.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }))}<br><small class="mut">${plural(v.itens.length, 'exercício', 'exercícios')}</small></span><button class="link" data-acao="pl-versao" data-i="${i}">Restaurar</button></li>`).reverse().join('')}</ul></section>` : ''}`;
}
const abrir = p => { ed.id = p.id; ed.antes = JSON.stringify(p.itens); };
// guarda a versão de antes da edição só se algo mudou
function fechar() {
  const p = plano();
  if (p && JSON.stringify(p.itens) !== ed.antes && ed.antes !== '[]') { p.versoes = p.versoes.concat({ quando: Date.now(), itens: JSON.parse(ed.antes) }).slice(-20); guardar('planos', p); }
  ed.id = null;
}
export function editarPlano(t) {
  const p = plano(); if (!p) return;
  const k = t.dataset.pl;
  if (k === 'nome') {
    const n = t.value.trim(); if (!n || existe(n, p.id)) { t.value = p.nome; return toast(n ? 'Já existe um plano com esse nome.' : 'Dê um nome ao plano.'); }
    if (!S.cfg) renomearNaAgenda(p.nome, n); p.nome = n;
  }
  else if (k === 'inicio') p.inicio = t.value;
  else if (k === 'semanas') p.semanas = Number(t.value);
  else { const v = num(t.value); if (!(v >= 0)) { t.value = p.itens[t.dataset.i][k]; return toast('Informe um número.'); } p.itens[t.dataset.i][k] = v; }
  guardar('planos', p);
}
export function adicionarEx(nome) { const p = plano(), e = infoEx('', nome); if (p && e) { p.itens.push(item(e)); guardar('planos', p); } }

export const acoes = {
  'pl-abrir'(b) { abrir(D.planos.find(p => p.id === b.dataset.id)); },
  'pl-fechar': fechar,
  'pl-novo'() { const p = novo('Novo plano', []); guardar('planos', p); abrir(p); },
  'pl-divisao'() {
    const usados = {};
    Object.entries(DIVISOES[$('#pl-div').value]).forEach(([n, gs]) => {
      const itens = gs.map(g => { const l = EXERCICIOS.filter(e => e.grupo === g); usados[g] = (usados[g] || 0) + 1; return item(l[(usados[g] - 1) % l.length]); });
      guardar('planos', novo(n, itens.filter((x, i) => itens.findIndex(y => y.nome === x.nome) === i)));
    });
    toast('Divisão criada');
  },
  'pl-modelo'() {
    const n = $('#pl-mod').value, p = novo(n + ' (cópia)', S.modelos[n].map(e => ({ ...item(infoEx(e.exId, e.nome) || { repsMin: 8, repsMax: 12, rirMin: 1, rirMax: 2 }), nome: e.nome, series: e.series, descanso: e.descanso, incr: e.incr || 2.5 })));
    guardar('planos', p); abrir(p);
  },
  'pl-mover'(b) { const p = plano(), i = Number(b.dataset.i), [x] = p.itens.splice(i, 1); p.itens.splice(i + Number(b.dataset.d), 0, x); guardar('planos', p); },
  'pl-tirar'(b) { const p = plano(); p.itens.splice(Number(b.dataset.i), 1); guardar('planos', p); },
  'pl-duplicar'() { const p = plano(); fechar(); const n = { ...structuredClone(p), id: uid(), nome: livre(p.nome + ' (cópia)'), versoes: [] }; guardar('planos', n); abrir(n); },
  async 'pl-excluir'() { const p = plano(); if (await confirmar('Excluir plano?', `"${p.nome}" e suas versões serão apagados deste aparelho.`, 'Excluir')) { ed.id = null; if (!S.cfg) renomearNaAgenda(p.nome, 'Descanso'); await remover('planos', p.id); } },
  'pl-versao'(b) { const p = plano(), v = p.versoes[b.dataset.i]; p.versoes.push({ quando: Date.now(), itens: p.itens }); p.itens = structuredClone(v.itens); ed.antes = JSON.stringify(p.itens); guardar('planos', p); toast('Versão restaurada'); },
  async 'pl-copiar'() { try { await navigator.clipboard.writeText(planoTsv(plano())); toast('Copiado. Cole na aba PLANOS.', 4000); } catch { toast('O navegador bloqueou a cópia.'); } },
};
