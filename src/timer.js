// Timer de descanso e HIIT guiado. Só inicia quando o usuário toca.
import { mmss } from './dominio.js';
import { $, vibrar } from './ui.js';
import { prefs } from './prefs.js';

let timer = null, ac;
function audio() { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; }
function bip(freq, quando, dur) {
  const c = audio(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + quando;
  o.frequency.value = freq; o.connect(g); g.connect(c.destination);
  g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.start(t); o.stop(t + dur + .02);
}
const som = f => { if (prefs.som) try { f(); } catch { /* sem áudio */ } };

async function avisar(txt) {
  if (!prefs.notificar || !document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
  try { const r = await navigator.serviceWorker.ready; await r.showNotification(txt, { tag: 'timer', icon: 'icons/icon.svg' }); } catch { /* sem suporte */ }
}
export function comecar(fases) {
  parar(); som(audio);
  timer = { fases, h: setInterval(tick, 250) }; fase(0); tick();
}
export const iniciarDescanso = (seg, nome) => comecar([{ nome, seg }]);
function fase(i) {
  const f = timer.fases[i];
  Object.assign(timer, { idx: i, fim: Date.now() + f.seg * 1000, total: f.seg, avisado: false });
  $('#t-nome').textContent = f.nome; $('#timer').hidden = false; $('#timer').className = f.forte ? 'forte' : '';
  document.body.classList.add('com-timer');
}
export function parar() { if (timer) clearInterval(timer.h); timer = null; $('#timer').hidden = true; document.body.classList.remove('com-timer'); }
export function tick() {
  if (!timer) return;
  const resta = (timer.fim - Date.now()) / 1000;
  $('#t-tempo').textContent = mmss(Math.ceil(resta)); $('#t-barra i').style.width = Math.max(0, resta * 100 / timer.total) + '%';
  if (resta > 0) return;
  if (timer.idx < timer.fases.length - 1) { vibrar([250, 100, 250]); som(() => bip(1100, 0, .3)); fase(timer.idx + 1); avisar(timer.fases[timer.idx].nome); return tick(); }
  if (timer.avisado) return;
  timer.avisado = true; $('#timer').className = 'fim'; avisar('Tempo encerrado: ' + timer.fases[timer.idx].nome);
  vibrar([400, 150, 400, 150, 600]); som(() => [0, .25, .5].forEach(t => bip(880, t, .2)));
  const este = timer; setTimeout(() => { if (timer === este && este.avisado) parar(); }, 15000);
}
$('#t-parar').addEventListener('click', () => { if (timer && timer.idx < timer.fases.length - 1) { fase(timer.idx + 1); tick(); } else parar(); });
document.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => {
  if (!timer) return;
  const d = Number(b.dataset.t);
  if (timer.avisado) { if (d < 0) return; timer.fim = Date.now(); timer.avisado = false; $('#timer').className = ''; }
  timer.fim += d * 1000; timer.total += Math.max(0, d); tick();
}));
