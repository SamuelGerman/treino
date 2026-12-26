// Valores digitados e ainda não salvos: sobrevivem a novas renderizações e ao fechamento do app
import { ls } from './estado.js';
import { num } from './dominio.js';
import { entrada } from './ui.js';
export const R = ls.get('rascunho', {});
export const digitar = (k, v) => { R[k] = v; ls.set('rascunho', R); };
export const limpar = pre => { Object.keys(R).filter(k => k.startsWith(pre)).forEach(k => delete R[k]); ls.set('rascunho', R); };
export const campo = (k, r, modo = 'decimal') => entrada('r-' + k.replace('.', '-'), r, R[k], `data-r="${k}" data-k="r-${k}" ${modo ? `inputmode="${modo}"` : ''}`);
// número positivo ou 0
export const n0 = k => Math.max(0, num(R[k]) || 0);
