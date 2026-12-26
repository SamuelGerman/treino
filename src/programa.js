// Periodização: gera blocos de semanas e responde "o que vale nesta data". Regras puras, cobertas por tests/programa.test.mjs.
import { chaveDia, dia, somaDias, analisarForca } from './dominio.js';

export const OBJETIVOS = {
  equilibrio: ['Força e físico', 'Alterna blocos de volume, que constroem músculo, com blocos de força, que elevam as cargas.'],
  hipertrofia: ['Ganho de massa', 'Dois blocos de volume para cada bloco de força.'],
  forca: ['Força máxima', 'Blocos de volume curtos e blocos de força mais longos.'],
};
export const NIVEIS = { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado' };
export const DURACOES = [[12, 'Cerca de 3 meses'], [16, 'Cerca de 4 meses'], [24, 'Cerca de 6 meses'], [48, 'Cerca de 1 ano']];
export const BLOCOS = {
  volume: ['Volume', 'Mais repetições, começando com folga e chegando perto da falha no fim do bloco.'],
  forca: ['Força', 'Uma série pesada no começo da faixa e as demais mais leves.'],
  leve: ['Semana leve', 'Carga 10% menor e metade das séries. Boa hora para medidas e fotos.'],
};
const ORDEM = { equilibrio: ['volume', 'forca'], hipertrofia: ['volume', 'volume', 'forca'], forca: ['volume', 'forca'] };
const TRABALHO = { equilibrio: { volume: 4, forca: 3 }, hipertrofia: { volume: 5, forca: 3 }, forca: { volume: 3, forca: 4 } };

export const nivelDe = sessoes => sessoes < 60 ? 'iniciante' : sessoes < 250 ? 'intermediario' : 'avancado';
// Cada bloco termina em semana leve; por isso o total pode passar um pouco do pedido.
export function gerar({ objetivo, nivel, semanas, inicio }) {
  const r = [], ordem = ORDEM[objetivo] || ORDEM.equilibrio, t = TRABALHO[objetivo] || TRABALHO.equilibrio;
  for (let b = 0; r.length < semanas; b++) {
    const tipo = ordem[b % ordem.length], n = t[tipo] + (nivel === 'iniciante' ? 1 : 0), de = tipo === 'volume' ? 3 : 2;
    for (let i = 0; i < n; i++) r.push({ bloco: b, tipo, n: i + 1, de: n, rir: Math.round(de - (de - 1) * i / Math.max(1, n - 1)) });
    r.push({ bloco: b, tipo: 'leve', n: 1, de: 1, rir: 4 });
  }
  return { objetivo, nivel, inicio, semanas: r };
}
export const inicioDe = (p, i) => chaveDia(somaDias(dia(p.inicio), i * 7));
export function semanaDe(p, hoje) {
  if (!p || !p.inicio || !(p.semanas || []).length) return null;
  const i = Math.floor((Math.round((dia(hoje) - dia(p.inicio)) / 864e5)) / 7);
  return i < 0 ? { antes: true, i } : i >= p.semanas.length ? { fim: true, i } : { ...p.semanas[i], i, ini: inicioDe(p, i) };
}
// Mudanças de rumo: tudo o que vem depois anda uma semana
const trocar = (p, f) => { const s = p.semanas.slice(); f(s); return { ...p, semanas: s }; };
export const inserirLeve = (p, i) => trocar(p, s => s.splice(i, 0, { bloco: s[i].bloco, tipo: 'leve', n: 1, de: 1, rir: 4 }));
export const repetir = (p, i) => trocar(p, s => s.splice(i, 0, { ...s[i] }));
export const tirarSemana = (p, i) => trocar(p, s => s.splice(i, 1));

// Ritmo mensal de referência do 1RM estimado. shortcut: valores fixos por nível; trocar pela tendência individual quando houver 6 meses de histórico.
const RITMO = { iniciante: .04, intermediario: .02, avancado: .01 };
export function metas(p, hist, nomes, hoje) {
  const meses = Math.max(0, (dia(inicioDe(p, p.semanas.length)) - dia(hoje)) / 864e5 / 30.4);
  return Object.entries(hist || {}).filter(([, h]) => h.length).map(([id, h]) => {
    const v = h.map(x => Number(x[1])), agora = Math.max(...v.slice(-3));
    return { id, nome: nomes[id] || id, agora, meta: agora * (1 + (RITMO[p.nivel] || .02) * meses) };
  }).sort((a, b) => b.agora - a.agora);
}
// O que fazer na passagem de bloco
export function revisao({ hist, aderencia }) {
  const a = Object.entries(hist || {}).filter(([, h]) => h.length >= 4).map(([id, h]) => [id, analisarForca(h)]), presos = a.filter(x => x[1].estagnado).map(x => x[0]);
  const txt = [];
  if (aderencia < 60) txt.push(`Plano cumprido em ${Math.round(aderencia)}%. Repita a semana antes de avançar, ou use menos dias de treino.`);
  if (a.length && presos.length / a.length >= .4) txt.push('Muitos exercícios parados: troque uma variação por grupo no próximo bloco.');
  else if (a.length) txt.push(`${a.length - presos.length} de ${a.length} exercícios evoluindo. Siga para o próximo bloco.`);
  return { presos, txt };
}
