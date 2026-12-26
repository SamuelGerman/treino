// Lembretes: { id, tipo, titulo, hora: 'HH:MM', dias: 'todos' | 'treino' | [0..6] (0 = segunda), ativo }. Feito = marca `id|data`.
import { chaveDia, dia, somaDias, diaSemana } from './dominio.js';
import { normalAgenda, segunda } from './analise.js';

export const TIPOS = { treino: 'Treino', suplemento: 'Suplemento', refeicao: 'Refeição', agua: 'Água', outro: 'Outro' };
export const SIGLAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const vale = (l, k, plano) => l.dias === 'todos' || (l.dias === 'treino' ? !!(plano.musculacao || plano.cardio) : (l.dias || []).includes(diaSemana(dia(k))));
export function doDia(lembretes, marcas, k, plano) {
  return lembretes.filter(l => l.ativo && vale(l, k, plano)).map(l => ({ ...l, feito: marcas.some(m => m.id === l.id + '|' + k) })).sort((a, b) => a.hora.localeCompare(b.hora));
}
const min = h => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
// Vencidos há no máximo uma hora, ainda sem marca e sem aviso
export const aAvisar = (lista, avisados, agora) => lista.filter(l => { const d = min(agora) - min(l.hora); return !l.feito && !avisados.includes(l.id) && d >= 0 && d <= 60; });
export const textoDias = l => l.dias === 'todos' ? 'todos os dias' : l.dias === 'treino' ? 'dias de treino' : (l.dias || []).map(i => SIGLAS[i]).join(', ');

// Calendário: o celular avisa mesmo com o app fechado. Horário flutuante, no fuso do aparelho.
export function ics(lembretes, agenda, hoje) {
  const D = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], z = k => k.replace(/-/g, ''), txt = s => String(s).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, ' ');
  const planos = (agenda || []).map(a => [normalAgenda(a.musculacao), normalAgenda(a.cardio)].filter(Boolean).join(' + '));
  const evento = (uid, dias, hora, titulo) => {
    let k = segunda(hoje); while (k < hoje || !dias.includes(diaSemana(dia(k)))) k = chaveDia(somaDias(dia(k), 1));
    return ['BEGIN:VEVENT', `UID:training-os-${uid}`, `DTSTAMP:${z(hoje)}T000000Z`, `DTSTART:${z(k)}T${hora.replace(':', '')}00`, 'DURATION:PT15M', `RRULE:FREQ=WEEKLY;BYDAY=${dias.map(i => D[i]).join(',')}`, 'SUMMARY:' + txt(titulo), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + txt(titulo), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'].join('\r\n');
  };
  const ev = lembretes.filter(l => l.ativo).flatMap(l => {
    const dias = l.dias === 'todos' ? [0, 1, 2, 3, 4, 5, 6] : l.dias === 'treino' ? planos.map((p, i) => p ? i : -1).filter(i => i >= 0) : l.dias || [];
    if (l.tipo === 'treino') return dias.map(i => evento(l.id + '-' + i, [i], l.hora, planos[i] ? `${l.titulo}: ${planos[i]}` : l.titulo));
    return dias.length ? [evento(l.id, dias, l.hora, l.titulo)] : [];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Training OS//PT', ...ev, 'END:VCALENDAR', ''].join('\r\n');
}
