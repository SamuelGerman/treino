// App + Apps Script simulado, para testes manuais: node tests/servidor.mjs  ->  http://localhost:8123/#url=http://localhost:8123/exec&token=tok-teste
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const RAIZ = path.resolve(process.argv[2] || '.'), T = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
const k = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const now = new Date(), seg = new Date(now); seg.setDate(seg.getDate() - (seg.getDay() + 6) % 7);
const cal = {}; for (let i = 2; i < 60; i++) { const d = new Date(now); d.setDate(d.getDate() - i); const f = [0, 2, 1, 2, 0, 3, 1][d.getDay()]; if (f) cal[k(d)] = f; }
const mk = (ordem, exId, nome, n, kg) => ({ ordem, exId, nome, titulo: nome, prescricao: n + ' × 8–12 · RIR 1–2 · Descanso 90 s', anterior: 'Anterior: ' + kg + ' kg · 12/12/12 · RIR 2/2/2', meta: 'Próxima sessão: ' + (kg + 2.5) + ' kg · buscar 8 reps', series: n, descanso: 90, incr: 2.5, exec: 'Boa', sets: [...Array(n + 1)].map((_, i) => ({ n: i + 1, kg: i < n ? kg : '', reps: '', rir: '', ok: false, extra: i === n })) });
const h = (...v) => v.map((x, i) => [k(new Date(now - (v.length - i) * 7 * 864e5)), x]);
const E = { hoje: k(now), sessaoAtiva: false, sessaoId: null, planos: ['Superior A', 'Inferior A', 'Superior B', 'Inferior B'], catalogo: ['Supino Inclinado Halter', 'Crucifixo Polia', 'Supino Máquina'], exercicios: [], prsSessao: [],
  agenda: ['Superior A', 'Descanso', 'Inferior A', 'Descanso', 'Superior B', 'Inferior B', 'Descanso'].map((m, i) => ({ musculacao: m, cardio: i % 2 ? 'Zona 2 30 min' : '-' })), cardioHoje: { tipo: 'HIIT', duracao: 25, texto: 'HIIT 8 × 30/90' },
  hist: { EX007: h(70, 72, 74.5, 76, 79), EX029: h(60, 66, 65, 64, 65.5) },
  painel: { hoje: k(now), inicioSemana: k(seg), planoHoje: 'Superior A', cardioPlanoHoje: 'Zona 2 30 min', musculacaoHoje: false, cardioHoje: false, sequencia: 4, sequenciaViva: true, recorde: 9, semanasMeta: 3, mensagem: 'Bom ritmo.', sessoesSemana: 2, metaSessoes: 4, cardioSemana: 55, metaCardio: 120, nivel: 4, titulo: 'Constante', xp: 1430, xpInicioNivel: 1200, xpProximoNivel: 1700, sessoesTotal: 31, seriesTotal: 540, volumeTotal: 182400, prsTotal: 6, cardioMin: 700, aumentos: [{ exercicio: 'Supino reto', de: 60, para: 62.5 }], calendario: cal } };
E.painel.planoHoje = E.agenda[(now.getDay() + 6) % 7].musculacao; E.painel.cardioPlanoHoje = E.agenda[(now.getDay() + 6) % 7].cardio;
const log = []; let atraso = 0, recusa = '';
function agir(b) {
  if (b.sid && b.sid !== E.sessaoId) return { ok: false, erro: 'Sessão não encontrada.' };
  const a = b.action, ex = E.exercicios.find(x => x.ordem === b.ordem);
  if (b.token !== 'tok-teste') return { ok: false, erro: 'nao_autorizado' };
  if (recusa === a) return { ok: false, erro: 'recusado no teste' };
  if (a === 'carregar' && E.sessaoAtiva) return { ok: false, erro: 'Já existe uma sessão ativa.' };
  if (a !== 'estado') log.push(b);
  if (a === 'carregar') Object.assign(E, { sessaoAtiva: true, sessaoId: 's' + Date.now(), plano: b.plano, inicio: Date.now() - 12 * 6e4, exercicios: [mk(1, 'EX007', 'Supino Reto Halter', 3, 60), mk(2, 'EX029', 'Remada Curvada', 3, 50), mk(3, 'EX027', 'Desenvolvimento com Halteres', 2, 18)] });
  if (a === 'serie') Object.assign(ex.sets.find(s => s.n === b.n), { kg: b.kg, reps: b.reps, rir: b.rir, ok: true });
  if (a === 'execucao') ex.exec = b.exec;
  if (a === 'trocar') Object.assign(ex, { exId: 'n' + b.nome, nome: b.nome, titulo: b.nome });
  if (a === 'encerrar') { Object.assign(E, { sessaoAtiva: false, sessaoId: null, exercicios: [] }); E.painel.musculacaoHoje = true; E.painel.xp += 90; }
  return { ok: true, estado: E };
}
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/_log') { if (u.searchParams.has('atraso')) atraso = +u.searchParams.get('atraso'); if (u.searchParams.has('recusa')) recusa = u.searchParams.get('recusa'); return r.end(JSON.stringify(log)); }
  if (q.method === 'POST') { let s = ''; q.on('data', c => s += c).on('end', () => { const o = JSON.stringify(agir(JSON.parse(s))); setTimeout(() => r.end(o), atraso); }); return; }
  const f = path.join(RAIZ, u.pathname === '/' ? 'index.html' : u.pathname);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', T[path.extname(f)] || 'text/plain'); r.end(fs.readFileSync(f));
}).listen(8123, '127.0.0.1');
