'use strict';
// Extras: gamificação, adesão e qualidade de vida (carrega depois de app.js)
(function () {
  const css = document.createElement('style');
  css.textContent = `
.badges{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;text-align:center}
.badges div{background:var(--card2);border-radius:12px;padding:8px 2px;font-size:11px;line-height:1.2}
.badges div b{display:block;font-size:26px;filter:grayscale(1);opacity:.35}
.badges div.on b{filter:none;opacity:1}.badges div.on{outline:1px solid var(--ok)}
.aviso{border-radius:14px;padding:12px;margin-bottom:12px;font-size:14px}
.aviso.risco{background:#7c2d12;border:1px solid #fb923c}.aviso.missao{background:#0c4a6e;border:1px solid #38bdf8}.aviso.feito{background:#14532d;border:1px solid #22c55e}
.aviso b{font-size:15px}
.spark{display:block;margin:6px 0}
.pr{background:#713f12!important;color:#fde68a!important}
#resumo{position:fixed;inset:0;z-index:20;background:#000c;display:flex;align-items:center;justify-content:center;padding:18px}
#resumo .box{background:var(--card);border-radius:18px;padding:20px;width:100%;max-width:380px;text-align:center;position:relative;z-index:2}
#resumo h1{margin:0 0 4px;font-size:24px}.rs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}.rs div{background:var(--card2);border-radius:12px;padding:10px}.rs b{font-size:22px;display:block}
.conf{position:fixed;top:-30px;font-size:24px;z-index:21;animation:cai linear forwards;pointer-events:none}
@keyframes cai{to{transform:translateY(110vh) rotate(540deg)}}
`;
  document.head.appendChild(css);

  const P = () => estado && estado.painel;
  const wd = d => (new Date(d + 'T12:00:00').getDay() + 6) % 7;
  const BADGES = [
    ['🥇', 'Primeiro treino', p => p.sessoesTotal >= 1],
    ['🔟', '10 sessões', p => p.sessoesTotal >= 10],
    ['💪', '50 sessões', p => p.sessoesTotal >= 50],
    ['💯', '100 séries', p => p.seriesTotal >= 100],
    ['🏋️', '1 tonelada', p => p.volumeTotal >= 1000],
    ['🐘', '10 toneladas', p => p.volumeTotal >= 10000],
    ['🏆', 'Primeiro PR', p => p.prsTotal >= 1],
    ['👑', '5 PRs', p => p.prsTotal >= 5],
    ['🔥', 'Streak 3 dias', p => Math.max(p.sequencia, p.recorde) >= 3],
    ['⚡', 'Streak 7 dias', p => Math.max(p.sequencia, p.recorde) >= 7],
    ['🌋', 'Streak 30 dias', p => Math.max(p.sequencia, p.recorde) >= 30],
    ['🎯', 'Semana perfeita', p => p.semanasMeta >= 1],
    ['📆', '4 semanas com meta', p => p.semanasMeta >= 4],
    ['🏃', 'Cardio 150 min', p => p.cardioMin >= 150],
    ['🚴', 'Cardio 600 min', p => p.cardioMin >= 600],
    ['⭐', 'Nível 5', p => p.nivel >= 5],
  ];
  const ganhas = p => BADGES.filter(b => b[2](p));

  function confete(n) {
    const em = ['🎉', '✨', '🏆', '🔥', '💪', '⭐'];
    for (let i = 0; i < (n || 30); i++) {
      const s = document.createElement('span'); s.className = 'conf'; s.textContent = em[i % em.length];
      s.style.left = Math.random() * 100 + 'vw'; s.style.animationDuration = 2 + Math.random() * 2.5 + 's'; s.style.animationDelay = Math.random() * 0.6 + 's';
      document.body.appendChild(s); setTimeout(() => s.remove(), 5500);
    }
  }

  function checarBadges() {
    const p = P(); if (!p) return;
    const ids = ganhas(p).map(b => b[1]);
    const antes = ls.get('badges', null);
    if (antes === null) { ls.set('badges', ids); return; }
    const novas = ids.filter(x => antes.indexOf(x) < 0);
    if (novas.length) {
      ls.set('badges', antes.concat(novas));
      const b = BADGES.find(x => x[1] === novas[0]);
      toast('🏅 Nova conquista: ' + b[0] + ' ' + b[1] + (novas.length > 1 ? ' (+' + (novas.length - 1) + ')' : ''), 5000); confete(40);
      if (navigator.vibrate) navigator.vibrate([80, 60, 80, 60, 200]);
    }
  }

  function amanha(p) {
    if (!estado.agenda) return '';
    const a = estado.agenda[(wd(p.hoje) + 1) % 7];
    if (!a) return '';
    const partes = []; if (a.musculacao && a.musculacao !== 'Descanso') partes.push(a.musculacao); if (a.cardio) partes.push(a.cardio);
    return partes.length ? partes.join(' + ') : 'descanso 😴';
  }

  function avisos() {
    const p = P(); if (!p) return '';
    let h = '';
    const feitoMusc = p.musculacaoHoje || !p.planoHoje, feitoCardio = p.cardioHoje || !p.cardioPlanoHoje;
    const hora = new Date().getHours();
    if (!(estado && estado.sessaoAtiva)) {
      if (feitoMusc && feitoCardio) {
        h += `<div class="aviso feito"><b>✅ Missão de hoje cumprida!</b><div class="mut">Amanhã: ${esc(amanha(p))}. Streak: ${p.sequencia} dia${p.sequencia === 1 ? '' : 's'} 🔥</div></div>`;
      } else {
        const t = []; if (!feitoMusc) t.push('treino ' + p.planoHoje); if (!feitoCardio) t.push('cardio (' + p.cardioPlanoHoje + ')');
        h += `<div class="aviso missao"><b>🎯 Missão de hoje</b><div>${esc(t.join(' + '))}</div></div>`;
        if (p.sequencia > 0 && p.sequenciaViva && !p.musculacaoHoje && !p.cardioHoje && hora >= 16) {
          h += `<div class="aviso risco"><b>⚠️ Seu streak de ${p.sequencia} dia${p.sequencia === 1 ? '' : 's'} está em risco</b><div>Qualquer treino ou cardio de hoje mantém a chama acesa.</div></div>`;
        }
      }
    }
    const fm = Math.max(0, p.metaSessoes - p.sessoesSemana), fc = Math.max(0, p.metaCardio - p.cardioSemana);
    if (fm || fc) h += `<div class="aviso missao"><b>📅 Meta da semana</b><div>Faltam ${fm} treino${fm === 1 ? '' : 's'} de força e ${fc} min de cardio.</div></div>`;
    else h += `<div class="aviso feito"><b>🎯 Meta da semana batida!</b></div>`;
    return h;
  }

  function conquistasHtml() {
    const p = P(); if (!p) return '';
    const g = ganhas(p).map(b => b[1]);
    return `<div class="card"><h2>Conquistas <span class="pill">${g.length}/${BADGES.length}</span></h2><div class="badges">${BADGES.map(b => `<div class="${g.indexOf(b[1]) >= 0 ? 'on' : ''}"><b>${b[0]}</b>${esc(b[1])}</div>`).join('')}</div></div>`;
  }

  function spark(h) {
    if (!h || h.length < 2) return '';
    const v = h.map(x => x[1]), mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), W = 150, H = 36;
    const pts = v.map((y, i) => (i * W / (v.length - 1)).toFixed(1) + ',' + (H - 4 - (mx === mn ? 0.5 : (y - mn) / (mx - mn)) * (H - 8)).toFixed(1));
    const up = v[v.length - 1] >= v[0];
    return `<svg class="spark" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><polyline fill="none" stroke="${up ? '#22c55e' : '#f59e0b'}" stroke-width="2.5" points="${pts.join(' ')}"/></svg><div class="mut">1RM estimado: ${fmt(v[0])} → ${fmt(v[v.length - 1])} kg (${v.length} sessões)</div>`;
  }

  // --- encadeia no render original ---
  const _render = render;
  render = function () {
    _render();
    try { decorar(); verificar(); } catch (e) { /* extras nunca devem quebrar o app */ }
  };

  function decorar() {
    const t = $('#tela'); if (!t || !cfg || !estado) return;
    if (aba === 'treino') {
      if (!estado.sessaoAtiva) { t.insertAdjacentHTML('afterbegin', avisos()); return; }
      const card = t.querySelector('.card'); if (card) card.insertAdjacentHTML('beforeend', '<div class="mut" id="clk"></div>');
      relogio();
      t.querySelectorAll('details.exe').forEach(d => {
        const ex = exDe(Number(d.dataset.ord)); if (!ex) return;
        const corpo = d.querySelector('.corpo'); if (!corpo) return;
        const cab = corpo.querySelector('.linha.cab');
        if (cab) cab.insertAdjacentHTML('beforebegin', spark(estado.hist && estado.hist[ex.exId]));
        const ac = corpo.querySelector('.acoes');
        if (ac) ac.insertAdjacentHTML('beforebegin', `<div class="acoes"><button data-acao="kgmenos" data-o="${ex.ordem}">− ${fmt(ex.incr || 2.5)} kg nas restantes</button><button data-acao="kgmais" data-o="${ex.ordem}">+ ${fmt(ex.incr || 2.5)} kg nas restantes</button></div>`);
        if ((estado.prsSessao || []).indexOf(ex.nome) >= 0) { const b = d.querySelector('.badge'); if (b) { b.classList.add('pr'); b.textContent = '🏆 PR! ' + b.textContent; } }
      });
    } else if (aba === 'painel') {
      t.insertAdjacentHTML('afterbegin', avisos());
      const bt = t.querySelector('[data-acao="atualizar"]'); if (bt) bt.insertAdjacentHTML('beforebegin', conquistasHtml());
    }
  }

  function relogio() {
    const el = $('#clk'); if (!el || !estado || !estado.inicio) return;
    const m = Math.max(0, Math.round((Date.now() - estado.inicio) / 60000));
    el.textContent = '⏱ ' + m + ' min de treino';
  }
  setInterval(relogio, 30000);

  // --- resumo ao encerrar ---
  function verificar() {
    const p = P(); if (!p) return;
    checarBadges();
    let snap = ls.get('snap', null);
    if (estado.sessaoAtiva) {
      let series = 0, vol = 0;
      estado.exercicios.forEach(e => e.sets.forEach(s => { if (s.ok) { series++; vol += (num(s.kg) || 0) * (num(s.reps) || 0); } }));
      ls.set('snap', { sid: estado.sessaoId, plano: estado.plano, inicio: estado.inicio, series, vol, xp: p.xp, prs: p.prsTotal, nivel: p.nivel, prsNomes: estado.prsSessao || [], fim: 0 });
    } else if (snap && !snap.mostrado) {
      ls.set('snap', Object.assign(snap, { mostrado: true }));
      if (snap.series > 0 && !$('#resumo')) resumo(snap, p);
    }
  }

  function resumo(s, p) {
    const dur = s.inicio ? Math.max(1, Math.round((Date.now() - s.inicio) / 60000)) : 0;
    const xp = Math.max(0, p.xp - s.xp), prs = Math.max(0, p.prsTotal - s.prs);
    const sub = p.nivel > s.nivel ? `<div style="font-size:18px;margin:6px 0">🆙 Subiu para o nível ${p.nivel} · ${esc(p.titulo)}!</div>` : '';
    const d = document.createElement('div'); d.id = 'resumo';
    d.innerHTML = `<div class="box"><h1>🏁 ${esc(s.plano)} concluído!</h1><div class="mut">${esc(estado.painel.mensagem)}</div>${sub}
      <div class="rs"><div><b>${s.series}</b>séries</div><div><b>${fmt(s.vol / 1000)} t</b>volume</div><div><b>+${xp}</b>XP</div><div><b>${dur ? dur + ' min' : '—'}</b>duração</div></div>
      ${prs ? `<div style="font-size:18px">🏆 ${prs} novo${prs > 1 ? 's' : ''} recorde${prs > 1 ? 's' : ''}${s.prsNomes.length ? ': ' + esc(s.prsNomes.join(', ')) : ''}</div>` : ''}
      <div style="margin:10px 0">🔥 Streak: <b>${p.sequencia}</b> dia${p.sequencia === 1 ? '' : 's'} · Amanhã: ${esc(amanha(p))}</div>
      <button class="grande" data-acao="fechar-resumo">Fechar</button></div>`;
    document.body.appendChild(d); confete(prs ? 60 : 35);
    if (navigator.vibrate) navigator.vibrate([100, 60, 100, 60, 300]);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-acao]'); if (!b) return;
    const a = b.dataset.acao;
    if (a === 'fechar-resumo') { const r = $('#resumo'); if (r) r.remove(); }
    else if (a === 'kgmenos' || a === 'kgmais') {
      const ex = exDe(Number(b.dataset.o)); if (!ex) return;
      const passo = (a === 'kgmais' ? 1 : -1) * (ex.incr || 2.5);
      ex.sets.forEach(s => { if (!s.ok) { const v = num(s.kg); const base = isNaN(v) ? 0 : v; s.kg = String(Math.max(0, Math.round((base + passo) * 100) / 100)); s.tocado = true; } });
      salvarLocal(); render();
    }
  });

  render();
})();
