// Timer de descanso e HIIT guiado. Começa num toque: no botão ou ao registrar a série. fases: [{ nome, seg, forte?, rotulo? }]
import { mmss, sonsDoFim } from './dominio.js';
import { $, vibrar, toast } from './ui.js';
import { ls } from './estado.js';
import { prefs, salvarPrefs } from './prefs.js';

let timer = null, ac, saida, notas = [];
function audio() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    saida = ac.createDynamicsCompressor(); saida.connect(ac.destination); // evita estouro em volume alto
    ac.onstatechange = () => { if (ac.state === 'running') agendar(); };
  }
  if (ac.state !== 'running') ac.resume(); return ac;
}
function calar() { notas.forEach(o => { try { o.stop(); } catch { /* já parou */ } }); notas = []; sessao('auto'); }
// iPhone: baixa a música enquanto o aviso toca. No Android quem faz isso é a notificação.
function sessao(t) { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch { /* sem suporte */ } }
// Marca os sons no relógio do áudio: tocam na hora mesmo com o app em segundo plano, quando o navegador atrasa o setInterval
function agendar() {
  calar(); if (!timer || !prefs.som) return;
  try {
    const c = audio(); if (c.state !== 'running') return; // agenda de novo quando o áudio ligar
    notas = sonsDoFim((timer.fim - Date.now()) / 1000, timer.idx === timer.fases.length - 1).map(x => {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + x.t;
      o.type = 'square'; o.frequency.value = x.f; o.connect(g); g.connect(saida);
      g.gain.setValueAtTime(x.vol, t); g.gain.setValueAtTime(x.vol, t + x.dur * .7); g.gain.linearRampToValueAtTime(0, t + x.dur);
      o.start(t); o.stop(t + x.dur + .02); return o;
    });
  } catch { /* sem áudio */ }
}
function falar(txt) {
  if (!prefs.som || !prefs.voz || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(txt); u.lang = 'pt-BR'; speechSynthesis.cancel(); speechSynthesis.speak(u);
}

export async function ligarNotificacao() {
  const r = 'Notification' in window ? await Notification.requestPermission() : 'denied';
  if (r !== 'granted') toast('Notificações bloqueadas neste navegador.');
  return r === 'granted';
}
async function avisar(txt) {
  if (!prefs.notificar || !document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
  try { const r = await navigator.serviceWorker.ready; await r.showNotification(txt, { tag: 'timer', renotify: true, requireInteraction: true, vibrate: PADRAO, icon: 'icons/icon.svg' }); } catch { /* sem suporte */ }
}
async function limparAviso() { try { const r = await navigator.serviceWorker.getRegistration(); (await r.getNotifications({ tag: 'timer' })).forEach(n => n.close()); } catch { /* sem suporte */ } }
const PADRAO = [600, 150, 600, 150, 900];

export function comecar(fases) {
  parar(); if (prefs.som) try { audio(); } catch { /* sem áudio */ }
  if (prefs.som && prefs.voz && window.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance('')); // o iPhone só libera a voz a partir de um toque
  timer = { fases, h: setInterval(tick, 250) }; fase(0); tick();
  if (!prefs.notificar && 'Notification' in window && Notification.permission !== 'denied' && !ls.get('ofereceuAviso', false)) {
    ls.set('ofereceuAviso', true);
    toast('Avisar também quando você estiver em outro app?', 10000, ['Ativar', async () => { prefs.notificar = await ligarNotificacao(); salvarPrefs(); }]);
  }
}
function fase(i) {
  const f = timer.fases[i];
  Object.assign(timer, { idx: i, fim: Date.now() + f.seg * 1000, total: f.seg }); correr();
  document.body.classList.add('com-timer');
}
function correr() {
  const f = timer.fases[timer.idx]; Object.assign(timer, { avisado: false, rodada: -1 });
  $('#t-nome').textContent = f.rotulo || f.nome; $('#t-parar').textContent = 'Pular'; $('#timer').hidden = false; $('#timer').className = f.forte ? 'forte' : ''; agendar();
}
export function parar() {
  if (timer) { clearInterval(timer.h); if (timer.avisado) { limparAviso(); vibrar(0); if (window.speechSynthesis) speechSynthesis.cancel(); } }
  timer = null; calar(); $('#timer').hidden = true; $('#timer').className = ''; document.body.classList.remove('com-timer');
}
export function tick() {
  if (!timer) return;
  const resta = (timer.fim - Date.now()) / 1000, ultima = timer.idx === timer.fases.length - 1;
  $('#t-tempo').textContent = resta > 0 ? mmss(Math.ceil(resta)) : '+' + mmss(-resta); $('#t-barra i').style.width = Math.max(0, resta * 100 / timer.total) + '%';
  if (resta <= 3 && !timer.avisado) sessao('transient');
  if (resta > 0) return;
  if (!ultima) { const n = timer.fases[timer.idx + 1].nome; vibrar([250, 100, 250]); const l = notas; notas = []; fase(timer.idx + 1); l.forEach(o => notas.push(o)); falar(n.replace(/ \d+\/\d+$/, '')); avisar(n); return tick(); }
  if (!timer.avisado) {
    timer.avisado = true; $('#timer').className = 'fim'; $('#t-parar').textContent = 'Parar aviso';
    $('#t-nome').textContent = timer.fases.length > 1 ? 'Cardio concluído' : 'Descanso acabou';
  }
  // insiste por 30 s; a tela continua mostrando há quanto tempo acabou
  const r = Math.floor(-resta / 5);
  if (r > timer.rodada && r < 6) { timer.rodada = r; vibrar(PADRAO); if (r % 3 === 0) avisar(timer.fases.length > 1 ? 'Cardio concluído' : 'Descanso acabou: ' + timer.fases[timer.idx].nome); if (r === 0) { const t = timer; setTimeout(() => { if (timer === t && t.avisado) falar($('#t-nome').textContent); }, 1700); } }
  else if (r === 6 && timer.rodada < 6) { timer.rodada = 6; sessao('auto'); }
  if (resta < -300) parar();
}
$('#t-parar').addEventListener('click', e => { e.stopPropagation(); if (timer && timer.idx < timer.fases.length - 1) { fase(timer.idx + 1); tick(); } else parar(); });
$('#timer').addEventListener('click', e => { if (timer && timer.avisado && !e.target.closest('[data-t]')) parar(); });
document.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => {
  if (!timer) return;
  const d = Number(b.dataset.t);
  if (timer.avisado) { if (d < 0) return; limparAviso(); timer.fim = Date.now(); timer.total = 0; }
  timer.fim += d * 1000; timer.total += Math.max(0, d); correr(); tick();
}));
