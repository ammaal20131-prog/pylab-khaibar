// لوحة تحكم المعلمة: تختار ما يظهر للطالبات (الدروس، الأنشطة، الأسئلة) وطريقة أسئلة الكود (ترتيب / اختيار / كتابة)
'use strict';
let CTL = { off: {}, mode: {}, defMode: 'order' };
const CTL_KEY = () => 'khaibar-ctl-' + ((window.LABCFG && window.LABCFG.lab) || 'khaibar-pylab-g3');
function ctlSet(d) { CTL = { off: (d && d.off) || {}, mode: (d && d.mode) || {}, defMode: (d && d.defMode) || 'order' }; }
try { ctlSet(JSON.parse(localStorage.getItem(CTL_KEY()) || 'null')); } catch (e) {}
// مفاتيح: الدرس «t1» · النشاط «t1:3» · السؤال «t1:3:2»
const offL = L => !!CTL.off[L.id];
const offA = (L, ai) => !!CTL.off[L.id + ':' + ai];
const offI = (L, ai, i) => !!CTL.off[L.id + ':' + ai + ':' + i];
const ITEMIZED = { quiz: 1, run: 1, book: 1 };
function codeMode(L, ai, i) {
  const k = L.id + ':' + ai + (i == null ? '' : ':' + i);
  return CTL.mode[k] || CTL.defMode || 'order';
}
// البرنامج الكامل لتحدي الكود (إن وُجد) لتحويله إلى ترتيب أو اختيار
function codeSol(x) {
  if (x.sol) return x.sol.replace(/\s+$/, '');
  if (x.hint && !/\.\.\.|…/.test(x.hint)) return ((x.starter || '') + x.hint).replace(/\s+$/, '');
  return null;
}
function visItems(L, ai) { const a = L.acts[ai]; return a.items.map((_, i) => i).filter(i => !offI(L, ai, i)); }
function maxV(L, ai) {
  const a = L.acts[ai]; if (offA(L, ai)) return 0;
  if (!ITEMIZED[a.t]) return maxOf(a);
  const v = visItems(L, ai);
  if (a.t === 'run') return v.reduce((x, i) => x + 2 + (a.items[i].predict ? 3 : 0), 0);
  return v.length * 10;
}
function scoreV(L, ai) {
  const a = L.acts[ai], it = S.p[L.id]?.[ai]?.it || {};
  return Object.entries(it).reduce((x, [k, v]) => { if (ITEMIZED[a.t]) { const m = k.match(/^[a-z]+(\d+)/); if (m && offI(L, ai, +m[1])) return x; } return x + (v.s || 0); }, 0);
}
async function ctlFetch() {
  try {
    const d = await rpc('klab_get_cfg', { p_lab: LAB });
    if (d && typeof d === 'object') { const before = JSON.stringify(CTL); ctlSet(d); try { localStorage.setItem(CTL_KEY(), JSON.stringify(CTL)); } catch (e) {} return before !== JSON.stringify(CTL); }
  } catch (e) {}
  return false;
}

/* ---------- أسئلة الكود بدون كتابة: ترتيب الأسطر أو اختيار السطر الناقص ---------- */
const MUTS = [
  s => s.replace(/>=/, '>'), s => s.replace(/<=/, '<'), s => s.replace(/(?<![<>=!])>(?!=)/, '>='), s => s.replace(/(?<![<>=!])<(?!=)/, '<='),
  s => s.replace(/==/, '='), s => s.replace(/(?<![<>=!])=(?!=)/, '=='), s => s.replace(/!=/, '=='),
  s => s.replace(/\band\b/, 'or'), s => s.replace(/\bor\b/, 'and'),
  s => s.replace(/:\s*$/, ''), s => s.replace(/\(([^()]*)\)\s*$/, '$1'),
  s => s.replace(/\bprint\(/, 'Print('), s => s.replace(/\bprint\((.*)\)\s*$/, 'print $1'),
  s => s.replace(/\belif\b/, 'else if'), s => s.replace(/\belse\s*:/, 'else if:'),
  s => s.replace(/\bwhile\b/, 'if'), s => s.replace(/\bfor (\w+) in\b/, 'for $1 ='),
  s => s.replace(/\brange\((\d+)\)/, (m, n) => `range(${+n + 1})`), s => s.replace(/(?<![\w.])(\d+)(?![\w.])/, (m, n) => String(+n + 1)),
  s => s.replace(/"([^"]*)"/, '$1'), s => s.replace(/\bint\(input/, 'input(int'), s => s.replace(/\+=/, '=+'),
  s => s.replace(/\bappend\(/, 'add('), s => s.replace(/\bdef (\w+)\(/, 'def $1 ('), s => s.replace(/\breturn\b/, 'print'),
];
function lineMuts(line) {
  const ind = line.match(/^ */)[0], body = line.slice(ind.length), out = new Set();
  MUTS.forEach(f => { let m; try { m = f(body); } catch (e) { return; } if (m && m !== body) out.add(ind + m); });
  return shuffle([...out]);
}
function codeAlt(host, { sol, starter, files, mode, mx, rec, got, title }) {
  const all = sol.split('\n').filter(l => l.trim());
  let fixed = 0; const st = (starter || '').replace(/\s+$/, '').split('\n').filter(x => x.length);
  while (fixed < st.length && fixed < all.length - 2 && all[fixed] === st[fixed]) fixed++;
  const head = all.slice(0, fixed), rest = all.slice(fixed);
  const done = got('alt') || got('done');
  const showRun = () => {
    const w = h(`<div style="margin-top:14px"><p style="margin:0 0 6px;font-weight:700">▶ شغّلي البرنامج وشاهدي النتيجة:</p><div class="ed"></div></div>`); host.appendChild(w);
    ide($('.ed', w), sol + '\n', { files });
  };
  if (done) { host.appendChild(h('<div class="fb ok">✔ أنجزتِ هذا السؤال. يمكنكِ تشغيل البرنامج وتجربته.</div>')); return showRun(); }
  if (mode === 'order') {
    host.appendChild(h(`<div class="fb info" style="font-size:15px">🧩 رتّبي أسطر البرنامج بالترتيب الصحيح${head.length ? ' (الأسطر الأولى جاهزة)' : ''}.</div>`));
    if (head.length) host.appendChild(h(`<pre class="mono" style="background:#f7f7f7;color:#000;border:1px solid #ccc;border-radius:6px;padding:6px 10px;margin:8px 0 0;opacity:.8">${esc(head.join('\n'))}</pre>`));
    const box = h('<div style="margin-top:8px"></div>'); host.appendChild(box);
    orderTask(box, rest, tries => { const s = Math.max(Math.round(mx / 2), mx - tries * Math.round(mx / 6)); if (rec('alt', s, { tries, mode })) { confetti(); toast(`🎉 +${ar(s)} ⭐`); } showRun(); });
    return;
  }
  // اختيار: يُخفى سطر أو سطران مهمّان وتختار الطالبة الصحيح
  const score = l => /^\s*(if|elif|else|while|for|def|return)\b/.test(l) ? 3 : /[<>=!]=|[<>]|\band\b|\bor\b|\+=|range|print\(/.test(l) ? 2 : 1;
  const cand = rest.map((l, i) => ({ i: i + fixed, l })).filter(o => o.l.trim() && !/^\s*#/.test(o.l) && lineMuts(o.l).length >= 3).sort((a, b) => score(b.l) - score(a.l) || Math.random() - .5);
  if (!cand.length) return codeAlt(host, { sol, starter, files, mode: 'order', mx, rec, got, title });
  const nb = Math.min(all.length > 6 ? 2 : 1, cand.length), picks = cand.slice(0, nb).sort((a, b) => a.i - b.i);
  host.appendChild(h(`<div class="fb info" style="font-size:15px">☑️ في البرنامج ${nb > 1 ? 'سطران ناقصان' : 'سطر ناقص'}. اختاري السطر الصحيح ${nb > 1 ? 'لكل فراغ' : ''}.</div>`));
  const pre = h(`<pre class="mono" style="background:#fff;color:#000;border:1px solid #ccc;border-radius:6px;padding:8px 10px;margin:8px 0"></pre>`); host.appendChild(pre);
  const filled = {};
  const paint = () => { pre.innerHTML = all.map((l, i) => { const p = picks.findIndex(x => x.i === i); return p < 0 ? esc(l) : filled[p] ? `<span style="background:#dcf5e3">${esc(l)}</span>` : `<span style="background:#ffe9a8;padding:0 4px;border-radius:4px">${esc(l.match(/^ */)[0])}❓ (${ar(p + 1)})</span>`; }).join('\n'); };
  paint();
  let pts = 0, n = 0; const per = Math.round(mx / nb);
  picks.forEach((p, j) => {
    const right = all[p.i].trim(), wrong = [...new Set(lineMuts(all[p.i]).map(x => x.trim()))].filter(x => x && x !== right).slice(0, 3);
    mcq(host, { q: `الفراغ (${ar(j + 1)}): أي سطر يكمل البرنامج؟`, o: [right, ...wrong], a: 0, hint: 'انتبهي للعلامات والنقطتين والأقواس.' }, {
      ctx: { rec, got }, mono: 1,
      onDone: (ok, prev, tries) => { filled[j] = 1; paint(); pts += tries ? Math.round(per / 2) : per; if (++n === nb) { if (rec('alt', Math.min(mx, pts), { mode })) { confetti(); toast(`🎉 +${ar(Math.min(mx, pts))} ⭐`); } showRun(); } }
    });
  });
}

/* ---------- صفحة التحكم ---------- */
let CTLD = null, CTLDIRTY = false;
const MODE_N = { order: '🧩 ترتيب', choose: '☑️ اختيار', write: '✍️ كتابة' };
function ctlItemText(a, it) {
  if (a.t === 'quiz') return { t: it.q, c: it.code };
  if (a.t === 'run') return { t: '▶ ' + (it.h || '') + (it.predict ? ' · 🔮 ' + it.predict.q : ''), c: it.code };
  if (a.t === 'book') return { t: (it.n || '') + ': ' + (it.q || '') + (it.kind === 'code' ? ' (كود)' : ''), c: it.code };
  return { t: '' };
}
async function vControl() {
  let tok = null; try { tok = sessionStorage.getItem('ttok'); } catch (e) {}
  if (!tok) {
    main().innerHTML = `<div class="card" style="max-width:420px;margin:40px auto;text-align:center"><div style="width:110px;margin:auto">${koda('think')}</div><h1 class="h1">⚙️ التحكم بالمحتوى</h1><p class="mute">أدخلي الرقم السري للمعلمة</p><input class="in" id="pin" type="password" inputmode="numeric" style="text-align:center;font-size:22px"><div class="row" style="justify-content:center;margin-top:12px"><button class="btn plum" id="go">دخول</button></div><p id="pm" class="mute"></p></div>`;
    const goin = async () => { $('#pm').textContent = '…'; try { const r = await rpc('klab_t_login', { p_pin: $('#pin').value }); if (r.error) return $('#pm').textContent = r.error; try { sessionStorage.setItem('ttok', r.token); } catch (e) {} vControl(); } catch (e) { $('#pm').textContent = 'تعذّر الاتصال'; } };
    $('#go').onclick = goin; $('#pin').onkeydown = e => { if (e.key === 'Enter') goin(); }; return;
  }
  if (!CTLD) { main().innerHTML = '<p class="mute">جارٍ التحميل…</p>'; await ctlFetch(); CTLD = JSON.parse(JSON.stringify(CTL)); CTLDIRTY = false; }
  const D = CTLD, on = k => !D.off[k];
  const sw = (k, lbl) => `<label class="ctlsw"><input type="checkbox" data-k="${k}" ${on(k) ? 'checked' : ''}><span></span>${lbl || ''}</label>`;
  const modeSel = (k) => `<div class="ctlseg" data-mk="${k}">${Object.entries(MODE_N).map(([m, n]) => `<button class="${(D.mode[k] || D.defMode || 'order') === m ? 'on' : ''}" data-m="${m}">${n}</button>`).join('')}</div>`;
  const vis = LESSONS.filter(L => on(L.id)).length;
  main().innerHTML = `<div class="ctlwrap"><h1 class="h1" style="margin-bottom:4px">⚙️ التحكم بالمحتوى · ${esc(CFG.gname)}</h1>
  <p class="mute" style="margin:0 0 10px">اختاري ما يظهر للطالبات. الدرس المُخفى <b>لا يُطلب</b> للشهادة، والسؤال المُخفى لا يُحسب في النسبة. اضغطي 👁 لتري النشاط كما تراه الطالبة.</p>
  <div class="ctlbar"><button class="btn plum" id="csave">💾 حفظ ونشر للطالبات</button><span id="cst" class="mute" style="font-size:14px">${CTLDIRTY ? '● تغييرات غير محفوظة' : `ظاهر: ${ar(vis)} من ${ar(LESSONS.length)} دروس`}</span></div>
  <div class="card" style="margin:10px 0"><b>طريقة أسئلة الكود (للكل):</b> ${modeSel('*')}<p class="mute" style="font-size:13px;margin:6px 0 0">🧩 ترتيب: ترتّب الطالبة أسطر البرنامج · ☑️ اختيار: تختار السطر الناقص · ✍️ كتابة: تكتب البرنامج بنفسها. ويمكن تغيير كل سؤال وحده بالأسفل.</p></div>
  ${LESSONS.map((L, li) => `<details class="ctll ${on(L.id) ? '' : 'off'}" data-li="${li}"><summary>${sw(L.id)}<b>${L.extra ? (L.badge || '⚡') : L.exam ? '⭐' : L.project ? '🏆' : 'م' + ar(L.n)}</b> ${esc(L.title)} <span class="mute" style="font-size:12px">(${ar(L.acts.filter((_, ai) => on(L.id + ':' + ai)).length)}/${ar(L.acts.length)})</span></summary>
    ${L.acts.map((a, ai) => { const k = L.id + ':' + ai, sol = a.t === 'code' && codeSol(a);
      return `<div class="ctla ${on(k) ? '' : 'off'}"><div class="row" style="gap:6px;flex-wrap:nowrap">${sw(k)}<span class="tag" style="font-size:11px">${TYPE[a.t] ? TYPE[a.t][0] : a.t}</span><span style="flex:1;font-size:14px">${esc(a.title || (a.t === 'master' ? 'بطاقة الإتقان' : ''))}</span><button class="iconbtn ctlpv" data-pv="${li},${ai}" title="معاينة" style="font-size:16px;width:34px;height:34px">👁</button></div>
      ${a.t === 'code' ? `<div class="ctlsub">${sol ? modeSel(k) : '<span class="mute" style="font-size:13px">✍️ كتابة فقط (لا يوجد حل جاهز للتحويل)</span>'}<div class="mute ctltask">${a.task || ''}</div></div>` : ''}
      ${ITEMIZED[a.t] ? `<div class="ctlsub">${a.items.map((it, i) => { const t = ctlItemText(a, it), ik = k + ':' + i, bs = a.t === 'book' && it.kind === 'code' && codeSol(it); return `<div class="ctli ${on(ik) ? '' : 'off'}">${sw(ik, `<span>${ar(i + 1)}. ${rich(String(t.t).slice(0, 160))}</span>`)}${t.c ? `<pre class="mono">${esc(t.c)}</pre>` : ''}${bs ? modeSel(ik) : ''}</div>`; }).join('')}</div>` : ''}</div>`; }).join('')}
  </details>`).join('')}</div>`;
  const dirty = () => { CTLDIRTY = true; $('#cst').textContent = '● تغييرات غير محفوظة'; };
  $$('.ctlsw input', main()).forEach(c => { c.onclick = e => e.stopPropagation(); c.onchange = () => { if (c.checked) delete D.off[c.dataset.k]; else D.off[c.dataset.k] = 1; const row = c.closest('.ctli,.ctla,.ctll'); if (row) row.classList.toggle('off', !c.checked); dirty(); }; });
  $$('.ctlsw', main()).forEach(l => l.onclick = e => e.stopPropagation());
  $$('.ctlseg', main()).forEach(g => $$('button', g).forEach(b => b.onclick = e => {
    e.preventDefault(); const k = g.dataset.mk;
    if (k === '*') { D.defMode = b.dataset.m; D.mode = {}; return (dirty(), vControlKeep()); }
    D.mode[k] = b.dataset.m; $$('button', g).forEach(x => x.classList.toggle('on', x === b)); dirty();
  }));
  $$('.ctlpv', main()).forEach(b => b.onclick = e => { e.preventDefault(); const [li, ai] = b.dataset.pv.split(',').map(Number); ctlPreview(li, ai); });
  $('#csave').onclick = async () => {
    const b = $('#csave'); b.disabled = true; b.textContent = '⏳ جارٍ الحفظ…';
    let r; try { r = await rpc('klab_set_cfg', { p_token: tok, p_lab: LAB, p_data: D }); } catch (e) { r = { error: 'تعذّر الاتصال' }; }
    b.disabled = false; b.textContent = '💾 حفظ ونشر للطالبات';
    if (r && r.error === 'relogin') { try { sessionStorage.removeItem('ttok'); } catch (e) {} toast('انتهت الجلسة، أدخلي رقمكِ مرة ثانية'); return vControl(); }
    if (!r || !r.ok) return toast('لم يُحفظ: ' + ((r && r.error) || ''));
    ctlSet(D); try { localStorage.setItem(CTL_KEY(), JSON.stringify(CTL)); } catch (e) {} CTLDIRTY = false;
    $('#cst').textContent = '✔ حُفظ ووصل للطالبات'; toast('✔ تم الحفظ، يظهر للطالبات عند فتح المعمل');
  };
}
function vControlKeep() { const open = $$('details.ctll[open]').map(d => d.dataset.li), y = scrollY; vControl().then(() => { open.forEach(i => { const d = $(`details.ctll[data-li="${i}"]`); if (d) d.open = true; }); scrollTo(0, y); }); }
function ctlPreview(li, ai) {
  const keep = CTL; ctlSet(JSON.parse(JSON.stringify(CTLD))); // المعاينة بإعداداتكِ الحالية حتى قبل الحفظ
  const L = LESSONS[li], a = L.acts[ai];
  const md = h(`<div class="modal"><div class="card" style="max-width:900px;width:100%;max-height:92vh;overflow:auto"><div class="row" style="justify-content:space-between"><b>👁 معاينة كما تراها الطالبة · ${esc(a.title || TYPE[a.t]?.[0] || '')}</b><button class="btn ghost" id="pvx" style="padding:4px 12px">✕ إغلاق</button></div>${offA(L, ai) || offL(L) ? '<div class="fb no">هذا النشاط مُخفى عن الطالبات حاليًا.</div>' : ''}<div id="pvb" style="margin-top:8px"></div></div></div>`);
  document.body.appendChild(md);
  const saveP = JSON.stringify(S.p[L.id]?.[ai] || null);
  const ctx = { L, ai, a, body: $('#pvb', md), rec: (k, s, d) => rec(L.id, ai, k, s, d), got: k => null };
  const prevCUR = CUR; CUR = { view: 'lesson', L: li, ai };
  try { R[a.t](ctx); } catch (e) { $('#pvb', md).innerHTML = '<p class="mute">لا تتوفر معاينة لهذا النشاط.</p>'; }
  $('#pvx', md).onclick = () => { md.remove(); CUR = prevCUR; ctlSet(keep); const sp = JSON.parse(saveP); if (sp) ((S.p[L.id] ||= {})[ai] = sp); else if (S.p[L.id]) delete S.p[L.id][ai]; try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) {} };
}
// منع نسخ التلميحات والأكواد للطالبات (يبقى النسخ داخل المحرر فقط)
if (!['#teacher', '#students', '#wheel', '#teams', '#board', '#films', '#control'].includes(location.hash)) {
  document.documentElement.classList.add('nocopy');
  ['copy', 'cut'].forEach(ev => document.addEventListener(ev, e => { const t = e.target; if (!(t && t.closest && t.closest('textarea,input'))) e.preventDefault(); }));
  document.addEventListener('contextmenu', e => { const t = e.target; if (!(t && t.closest && t.closest('textarea,input'))) e.preventDefault(); });
  document.addEventListener('dragstart', e => e.preventDefault());
}
