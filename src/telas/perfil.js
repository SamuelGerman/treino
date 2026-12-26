import { S, ls } from '../estado.js';
import { esc, sub, subabas } from '../ui.js';
import { perfil } from '../prefs.js';
import { telaCorpo } from './corpo.js';
import { telaRecuperacao, telaNutricao } from './saude.js';
import { telaLembretes } from './lembretes.js';
import { telaAjustes } from './ajustes.js';

export const med = { v: ls.get('medForm', {}) };
export const MED = [['peso', 'Peso (kg)'], ['gordura', 'Gordura (%)'], ['peito', 'Peito (cm)'], ['cintura', 'Cintura (cm)'], ['quadril', 'Quadril (cm)'], ['bracoD', 'Braço D (cm)'], ['bracoE', 'Braço E (cm)'], ['coxaD', 'Coxa D (cm)'], ['coxaE', 'Coxa E (cm)'], ['panturrilha', 'Panturrilha (cm)'], ['fcRepouso', 'FC de repouso']];

export function telaPerfil() {
  if (!S.cfg) return `<h2 class="tit">Conectar à planilha</h2>${telaAjustes()}`;
  const p = S.estado && S.estado.painel;
  return `<div class="quem"><span class="avatar" data-av="${esc(perfil.avatar)}" aria-hidden="true">${esc((perfil.nome || 'A').trim().charAt(0).toUpperCase())}</span><div><h2 class="tit">${esc(perfil.nome || 'Perfil')}</h2>${p ? `<p class="mut">Nível ${p.nivel}: ${esc(p.titulo)}</p>` : ''}${perfil.objetivo ? `<p>${esc(perfil.objetivo)}</p>` : ''}</div></div>
  ${subabas('perfil', [['corpo', 'Corpo'], ['recuperacao', 'Recuperação'], ['nutricao', 'Nutrição'], ['lembretes', 'Lembretes'], ['ajustes', 'Ajustes']])}
  ${{ corpo: telaCorpo, recuperacao: telaRecuperacao, nutricao: telaNutricao, lembretes: telaLembretes, ajustes: telaAjustes }[sub.perfil]()}`;
}
