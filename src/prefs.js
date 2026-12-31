import { ls } from './estado.js';

// visual: 2 marca quem já passou para o amarelo. Antes dele, limão era o padrão e não uma escolha.
export const corDe = p => !p.visual && (!p.cor || p.cor === 'limao') ? 'amarelo' : p.cor;
const salvas = ls.get('prefs', {});
export const prefs = { tema: 'escuro', densidade: 'normal', unidade: 'kg', som: true, voz: true, vibrar: true, notificar: false, avisar: false, descanso: '', descansoAuto: true, lembrete: '18:00', ...salvas, cor: corDe(salvas), visual: 2 };
export const perfil = { nome: '', altura: '', objetivo: '', fcMax: '', metaSessoes: 4, metaCardio: 150, agenda: null, metaPeso: '', metaCintura: '', kcal: '', prot: 170, agua: 2500, corrida: 5, avatar: 'limao', estrategia: 'dupla', porEx: {}, deloadAte: '', programa: null, ...ls.get('perfil', {}) };
export const salvarPrefs = () => { ls.set('prefs', prefs); aplicarTema(); };
export const salvarPerfil = () => ls.set('perfil', perfil);
export function aplicarTema() {
  Object.assign(document.documentElement.dataset, { tema: prefs.tema, cor: prefs.cor, densidade: prefs.densidade });
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
}

// A planilha e o estado guardam sempre kg; libras só na tela.
const LB = 2.20462262;
export const un = () => prefs.unidade;
export const deKg = kg => prefs.unidade === 'lb' ? Math.round(kg * LB * 10) / 10 : kg;
export const paraKg = v => prefs.unidade === 'lb' ? Math.round(v / LB * 100) / 100 : v;
