// 7Salah Scholar — مزامنة الحزم والتقدم مع Supabase (v22.1). يُحمَّل بعد app.js و tabs-more.js.
// لا يغيّر أي شاشة: يقرأ الحزم من S.decks ويدمج نسخة السحابة معها، فلا يضيع تقدم أي جهاز.
(function () {
  "use strict";
  var META_KEY = "7s_sync_meta", DAY = 864e5, TOMB_TTL = 120 * DAY, MAX_BYTES = 5500000;
  var MSG = {
    ar: { ok: "☁️ تمت مزامنة حزمك", mix: "هذا الجهاز يحتوي حزماً من حساب آخر.\nموافق = دمجها مع هذا الحساب.\nإلغاء = استخدام بيانات هذا الحساب فقط.", big: "حزمك كبيرة جداً للمزامنة السحابية." },
    en: { ok: "☁️ Your decks are synced", mix: "This device has decks from another account.\nOK = merge them into this account.\nCancel = use this account's data only.", big: "Your decks are too large to sync." },
    fr: { ok: "☁️ Paquets synchronisés", mix: "Cet appareil contient des paquets d'un autre compte.\nOK = les fusionner avec ce compte.\nAnnuler = utiliser uniquement les données de ce compte.", big: "Vos paquets sont trop volumineux pour la synchronisation." }
  };
  function m(k) { var L = MSG[(typeof S !== "undefined" && S.lang) || "ar"] || MSG.en; return L[k]; }

  function stable(o) {
    if (Array.isArray(o)) return "[" + o.map(stable).join(",") + "]";
    if (o && typeof o === "object") return "{" + Object.keys(o).sort().map(function (k) { return JSON.stringify(k) + ":" + stable(o[k]); }).join(",") + "}";
    return JSON.stringify(o === undefined ? null : o);
  }

  // ---------- الدمج (دوال نقية) ----------
  function pickCard(a, b) {
    if (!a.sr && !b.sr) return a;
    if (!a.sr) return Object.assign({}, a, { sr: b.sr });
    if (!b.sr) return a;
    var an = a.sr.n || 0, bn = b.sr.n || 0, w;
    if (an !== bn) w = an > bn ? a : b; else w = (a.sr.due || 0) >= (b.sr.due || 0) ? a : b;
    return Object.assign({}, a, { sr: w.sr });
  }
  function mergeDecks(L, R, tomb) {
    var td = (tomb && tomb.d) || {}, tc = (tomb && tomb.c) || {}, out = [], idx = new Map();
    (L || []).concat(R || []).forEach(function (d) {
      if (!d || !d.id || td[d.id] || !Array.isArray(d.cards)) return;
      var cards = d.cards.filter(function (c) { return c && c.id && !tc[c.id]; });
      if (!idx.has(d.id)) { idx.set(d.id, out.length); out.push(Object.assign({}, d, { cards: cards.slice() })); return; }
      var cur = out[idx.get(d.id)], cm = new Map(cur.cards.map(function (c, i) { return [c.id, i]; }));
      cards.forEach(function (c) {
        if (cm.has(c.id)) { var i = cm.get(c.id); cur.cards[i] = pickCard(cur.cards[i], c); }
        else { cm.set(c.id, cur.cards.length); cur.cards.push(c); }
      });
      cur.best = Math.max(cur.best || 0, d.best || 0);
      if (!cur.exam && d.exam) cur.exam = d.exam;
    });
    return out;
  }
  function mergeTomb(a, b) {
    var now = Date.now(), out = { d: {}, c: {} };
    [a, b].forEach(function (t) {
      ["d", "c"].forEach(function (k) {
        var src = (t && t[k]) || {};
        Object.keys(src).forEach(function (id) {
          var ts = +src[id] || 0;
          if (now - ts < TOMB_TTL && ts > (out[k][id] || 0)) out[k][id] = ts;
        });
      });
    });
    return out;
  }
  function mergeProf(local, remote) {
    var out = Object.assign({}, remote || {}, local || {});
    if ((!local || !local.name) && remote && remote.name) out.name = remote.name;
    return out;
  }
  function validBattle(b) { return b && typeof b.n === "number" && typeof b.hp === "number" && Array.isArray(b.gear); }
  // الأكثر تقدماً يفوز: وحوش مهزومة أكثر، ثم مرحلة أعلى، ثم حياة وحش أقل
  function mergeBattle(a, b) {
    if (!validBattle(a)) return validBattle(b) ? b : null;
    if (!validBattle(b)) return a;
    var ka = a.kills || 0, kb = b.kills || 0;
    if (ka !== kb) return ka > kb ? a : b;
    if (a.n !== b.n) return a.n > b.n ? a : b;
    return a.hp <= b.hp ? a : b;
  }
  function idsOf(decks) {
    var d = [], c = [];
    (decks || []).forEach(function (x) { if (x && x.id) { d.push(x.id); (x.cards || []).forEach(function (y) { if (y && y.id) c.push(y.id); }); } });
    return { d: d, c: c };
  }
  function trackRemovals(meta, decks) {
    var cur = idsOf(decks), now = Date.now(), prev = meta.ids || { d: [], c: [] };
    var sd = new Set(cur.d), sc = new Set(cur.c);
    meta.tomb = meta.tomb || { d: {}, c: {} };
    prev.d.forEach(function (id) { if (!sd.has(id)) meta.tomb.d[id] = now; });
    prev.c.forEach(function (id) { if (!sc.has(id)) meta.tomb.c[id] = now; });
    meta.ids = cur;
  }

  // ---------- التخزين المحلي للحالة ----------
  function loadMeta() { try { var x = JSON.parse(localStorage.getItem(META_KEY)); if (x && typeof x === "object") return x; } catch (e) {} return { uid: null, ids: { d: [], c: [] }, tomb: { d: {}, c: {} }, last: "" }; }
  function saveMeta(x) { try { localStorage.setItem(META_KEY, JSON.stringify(x)); } catch (e) {} }
  function sigNow() { try { return (localStorage.getItem("7s_decks") || "") + "|" + (localStorage.getItem("7s_prof") || "") + "|" + (localStorage.getItem("7s_battle") || ""); } catch (e) { return ""; } }

  var busy = false, lastErr = 0;
  async function syncNow() {
    if (busy) return;
    var u = window.ScholarAuth && window.ScholarAuth.getUser && window.ScholarAuth.getUser();
    if (!u || !u.id) return;
    if (S.study || S.quiz) return; // لا نبدّل الحزم أثناء الدراسة
    busy = true;
    try {
      await loadSb();
      var c = SC && SC.sb;
      if (!c) return;
      var meta = loadMeta(), sameUser = meta.uid === u.id;
      if (sameUser) trackRemovals(meta, S.decks);
      var r = await c.from("user_backup").select("decks,prof,tomb,battle").eq("user_id", u.id).maybeSingle();
      if (r.error) throw r.error;
      var remote = r.data || { decks: [], prof: {}, tomb: {} };
      var localDecks = S.decks, tomb;
      if (meta.uid && !sameUser) {
        if (localDecks.length && !confirm(m("mix"))) localDecks = [];
        tomb = mergeTomb({}, remote.tomb);
      } else tomb = mergeTomb(meta.tomb, remote.tomb);
      var B = window.__battle, declined = meta.uid && !sameUser && localDecks !== S.decks;
      var localBattle = B && !declined ? B.state() : null;
      var battle = mergeBattle(localBattle, remote.battle);
      var merged = mergeDecks(localDecks, remote.decks, tomb);
      var prof = mergeProf(S.prof, remote.prof);
      var changedLocal = stable(merged) !== stable(S.decks) || stable(prof) !== stable(S.prof);
      var changedBattle = !!(B && ((battle && stable(battle) !== stable(B.state())) || (declined && !battle)));
      if (changedBattle) { if (battle) B.replace(battle); else B.reset(); }
      if (changedLocal) { S.decks = merged; S.prof = prof; persist(); }
      var changedRemote = stable(merged) !== stable(remote.decks || []) || stable(prof) !== stable(remote.prof || {}) || stable(tomb) !== stable(remote.tomb || {}) || (battle && stable(battle) !== stable(remote.battle || {}));
      if (changedRemote) {
        if (JSON.stringify(merged).length > MAX_BYTES) { toast(m("big")); return; }
        var w = await c.from("user_backup").upsert({ user_id: u.id, decks: merged, prof: S.prof, tomb: tomb, battle: battle || {}, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
        if (w.error) throw w.error;
      }
      saveMeta({ uid: u.id, ids: idsOf(S.decks), tomb: tomb, last: sigNow() });
      if (changedLocal || changedBattle) { toast(m("ok")); try { render(); } catch (e) {} }
    } catch (e) {
      if (Date.now() - lastErr > 6e4) console.warn("[sync]", e && e.message || e);
      lastErr = Date.now();
    } finally { busy = false; }
  }

  var lastSeen = null, lastPull = 0;
  function isStale() { var u = window.ScholarAuth && window.ScholarAuth.getUser && window.ScholarAuth.getUser(); if (!u) return false; var mt = loadMeta(); return mt.uid !== u.id || sigNow() !== mt.last; }
  function tick() {
    try {
      if (document.hidden) return;
      var u = window.ScholarAuth && window.ScholarAuth.getUser && window.ScholarAuth.getUser();
      if (!u) return;
      if (isStale()) { var sg = sigNow(); if (sg === lastSeen) syncNow(); lastSeen = sg; }
      else if (Date.now() - lastPull > 9e4) { lastPull = Date.now(); syncNow(); }
    } catch (e) {}
  }
  window.addEventListener("load", function () {
    try { if (window.ScholarAuth && window.ScholarAuth.onChange) window.ScholarAuth.onChange(function (u) { if (u) setTimeout(syncNow, 1500); }); } catch (e) {}
    setTimeout(syncNow, 3000);
    setInterval(tick, 8000);
    document.addEventListener("visibilitychange", function () { if (document.hidden) { try { if (isStale()) syncNow(); } catch (e) {} } else lastPull = 0; });
  });
  window.__sync = { mergeDecks: mergeDecks, mergeTomb: mergeTomb, mergeProf: mergeProf, mergeBattle: mergeBattle, pickCard: pickCard, trackRemovals: trackRemovals, idsOf: idsOf, syncNow: syncNow };
})();
