// 7Salah Scholar — معركة الوحوش والمعدات (v22.2). يُحمَّل بعد app.js.
// كل نشاط دراسي يكسب نقاطاً يوجّه ضربة للوحش الحالي. هزيمة الوحش تمنحك معدّة وعملات.
// لا يلمس أي شاشة قائمة: يلتفّ حول award() و render() ويضيف بطاقة في الرئيسية.
(function () {
  "use strict";
  var KEY = "7s_battle";
  var MON = [
    { e: "🦇", hp: 40, ar: "خفّاش التشتّت", en: "Distraction Bat", fr: "Chauve-souris de la distraction" },
    { e: "👻", hp: 70, ar: "شبح التأجيل", en: "Procrastination Ghost", fr: "Fantôme de la procrastination" },
    { e: "🐙", hp: 110, ar: "أخطبوط الفوضى", en: "Chaos Octopus", fr: "Pieuvre du chaos" },
    { e: "🗿", hp: 160, ar: "جولِم النسيان", en: "Forgetting Golem", fr: "Golem de l'oubli" },
    { e: "🐲", hp: 230, ar: "تنين الامتحان", en: "Exam Dragon", fr: "Dragon de l'examen" }
  ];
  var GEAR = [
    { e: "⚔️", ar: "سيف التركيز", en: "Sword of Focus", fr: "Épée de concentration", da: "يشتدّ حدّها كلما ركّزت أكثر في جلسة الدراسة.", de: "It sharpens the more you focus in a study session.", df: "Elle s'aiguise quand vous restez concentré." },
    { e: "🛡️", ar: "درع الصبر", en: "Shield of Patience", fr: "Bouclier de patience", da: "يحميك من الملل في المواد الصعبة.", de: "Protects you from boredom in hard subjects.", df: "Vous protège de l'ennui dans les matières difficiles." },
    { e: "📜", ar: "لفافة الحكمة", en: "Scroll of Wisdom", fr: "Parchemin de sagesse", da: "تحفظ ما تعلمته من المحاضرات.", de: "Keeps what you learned from lectures.", df: "Garde ce que vous avez appris en cours." },
    { e: "🥾", ar: "حذاء السرعة", en: "Boots of Speed", fr: "Bottes de vitesse", da: "تخطو بك سريعاً إلى مراجعة اليوم.", de: "Gets you quickly to today's review.", df: "Vous mène vite à la révision du jour." },
    { e: "💍", ar: "خاتم الذاكرة", en: "Ring of Memory", fr: "Anneau de mémoire", da: "يعيد إليك البطاقات التي كدتَ تنساها.", de: "Brings back the cards you almost forgot.", df: "Ramène les cartes presque oubliées." },
    { e: "👑", ar: "تاج المعرفة", en: "Crown of Knowledge", fr: "Couronne du savoir", da: "لا يلبسه إلا من هزم كل الوحوش الأولى.", de: "Worn only by those who beat the first monsters.", df: "Réservée à ceux qui ont vaincu les premiers monstres." }
  ];
  var TXT = {
    ar: { title: "معركة اليوم", hero: "البطل", dmg: "ضرر", kills: "وحوش مهزومة", coins: "عملات", gear: "المعدات", none: "لا معدات بعد. اهزم وحشاً لتحصل على أولها.", bonus: "زيادة الضرر", hit: "ضربة", win: "هزمتَ {m}!", drop: "حصلتَ على {g}", tip: "ادرس أو راجع بطاقاتك لتضرب الوحش.", gearBtn: "المعدات", gearTitle: "معداتك", owned: "مملوكة", need: "اهزم {n} وحش لتحصل عليها", effect: "+10% ضرر", total: "الزيادة الكلية", mons: "الوحوش", now: "الحالي", done: "مهزوم", close: "إغلاق" },
    en: { title: "Today's battle", hero: "Hero", dmg: "damage", kills: "Monsters defeated", coins: "Coins", gear: "Gear", none: "No gear yet. Defeat a monster to earn your first.", bonus: "Damage bonus", hit: "Hit", win: "You defeated {m}!", drop: "You got {g}", tip: "Study or review your cards to hit the monster.", gearBtn: "Gear", gearTitle: "Your gear", owned: "Owned", need: "Defeat {n} more monsters to get it", effect: "+10% damage", total: "Total bonus", mons: "Monsters", now: "Current", done: "Defeated", close: "Close" },
    fr: { title: "Bataille du jour", hero: "Héros", dmg: "dégâts", kills: "Monstres vaincus", coins: "Pièces", gear: "Équipement", none: "Pas encore d'équipement. Vainquez un monstre.", bonus: "Bonus de dégâts", hit: "Coup", win: "Vous avez vaincu {m} !", drop: "Vous obtenez {g}", tip: "Étudiez ou révisez vos cartes pour frapper le monstre.", gearBtn: "Équipement", gearTitle: "Votre équipement", owned: "Obtenu", need: "Vainquez {n} monstres pour l'obtenir", effect: "+10 % de dégâts", total: "Bonus total", mons: "Monstres", now: "Actuel", done: "Vaincu", close: "Fermer" }
  };
  function lang() { try { return (S && S.lang) || "ar"; } catch (e) { return "ar"; } }
  function T(k, o) { var s = (TXT[lang()] || TXT.en)[k] || TXT.en[k] || k; return o ? s.replace(/\{(\w+)\}/g, function (a, x) { return o[x]; }) : s; }
  function name(x) { return x[lang()] || x.en; }

  function maxHp(n) { return Math.round(MON[n % MON.length].hp * (1 + Math.floor(n / MON.length) * 0.5)); }
  function fresh() { return { n: 0, hp: maxHp(0), gear: [], kills: 0, coins: 0 }; }
  function load() {
    try {
      var x = JSON.parse(localStorage.getItem(KEY));
      if (x && typeof x.n === "number" && typeof x.hp === "number" && Array.isArray(x.gear)) return x;
    } catch (e) {}
    return fresh();
  }
  function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  var st = load();

  function bonus() { return 1 + 0.1 * st.gear.length; }
  // يطبّق ضربة وينتج قائمة أحداث (للاختبار والعرض)
  function applyHit(points) {
    var ev = [], dmg = Math.max(1, Math.round(points * bonus()));
    st.hp -= dmg; ev.push({ t: "hit", dmg: dmg });
    while (st.hp <= 0) {
      var mon = MON[st.n % MON.length], over = -st.hp;
      st.kills++; st.coins += Math.round(maxHp(st.n) / 5);
      var drop = null;
      if (st.gear.length < GEAR.length) { drop = st.gear.length; st.gear.push(drop); }
      ev.push({ t: "win", mon: mon, drop: drop });
      st.n++; st.hp = maxHp(st.n) - Math.min(over, Math.floor(maxHp(st.n) / 2));
    }
    save(st);
    return ev;
  }

  // ---------- العرض ----------
  function css() {
    if (document.getElementById("battle-css")) return;
    var s = document.createElement("style"); s.id = "battle-css";
    s.textContent = "#battle-card{padding:14px 16px;margin:12px 16px}#battle-card .bt-row{display:flex;align-items:center;gap:12px}" +
      "#battle-card .bt-mon{font-size:54px;line-height:1;transition:transform .15s}#battle-card.bt-hit .bt-mon{animation:btShake .4s}" +
      "#battle-card .bt-bar{height:10px;border-radius:6px;background:rgba(128,128,128,.25);overflow:hidden;margin:6px 0}" +
      "#battle-card .bt-bar i{display:block;height:100%;background:#d5a83e;transition:width .35s}" +
      "#battle-card .bt-meta{font-size:13px;opacity:.85;line-height:1.7}#battle-card .bt-gear{font-size:24px;letter-spacing:4px}" +
      "@keyframes btShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px) rotate(-4deg)}75%{transform:translateX(6px) rotate(4deg)}}" +
      "@media (prefers-reduced-motion:reduce){#battle-card.bt-hit .bt-mon{animation:none}}";
    document.head.appendChild(s);
  }
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function heroLevel() {
    try { return gt("lv")[lvIdx()]; } catch (e) { return ""; }
  }
  function build() {
    var mon = MON[st.n % MON.length], mx = maxHp(st.n);
    var c = el("div", "card"); c.id = "battle-card"; c.setAttribute("role", "group"); c.setAttribute("aria-label", T("title"));
    c.append(el("div", "bt-meta", T("title") + " · " + T("hero") + ": " + heroLevel()));
    var row = el("div", "bt-row");
    row.append(el("div", "bt-mon", mon.e));
    var side = el("div"); side.style.flex = "1";
    side.append(el("b", "", name(mon)));
    var bar = el("div", "bt-bar"); bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", String(mx)); bar.setAttribute("aria-valuenow", String(Math.max(0, st.hp)));
    var fill = el("i"); fill.style.width = Math.max(0, Math.round(st.hp / mx * 100)) + "%"; bar.append(fill);
    side.append(bar, el("div", "bt-meta", Math.max(0, st.hp) + " / " + mx + " · " + T("tip")));
    row.append(side); c.append(row);
    var g = el("div", "bt-meta");
    g.append(el("div", "", T("gear") + (st.gear.length ? " (" + T("bonus") + " +" + st.gear.length * 10 + "%)" : "")));
    if (st.gear.length) { var gl = el("div", "bt-gear", st.gear.map(function (i) { return GEAR[i].e; }).join(" ")); gl.title = st.gear.map(function (i) { return name(GEAR[i]); }).join(" · "); g.append(gl); }
    else g.append(el("div", "", T("none")));
    g.append(el("div", "", T("kills") + ": " + st.kills + " · " + T("coins") + ": " + st.coins));
    c.append(g);
    var gb = el("button", "btn", "🎒 " + T("gearBtn")); gb.type = "button"; gb.style.marginTop = "8px"; gb.addEventListener("click", openGear);
    c.append(gb);
    return c;
  }
  function mount(flash) {
    try {
      var v = document.getElementById("view");
      if (!v || S.tab !== "home") return;
      css();
      var old = document.getElementById("battle-card"), c = build();
      if (flash) c.classList.add("bt-hit");
      if (old) old.replaceWith(c);
      else if (v.firstElementChild && v.firstElementChild.nextSibling) v.insertBefore(c, v.firstElementChild.nextSibling);
      else v.appendChild(c);
    } catch (e) {}
  }

  // ---------- شاشة المعدات ----------
  var opener = null;
  function closeGear() {
    var o = document.getElementById("battle-gear");
    if (o && o.parentNode) o.parentNode.removeChild(o);
    document.removeEventListener("keydown", onKey);
    if (opener && opener.focus) { try { opener.focus(); } catch (e) {} }
    opener = null;
  }
  function onKey(e) { if (e.key === "Escape") closeGear(); }
  function openGear(ev) {
    try {
      closeGear();
      opener = ev && ev.currentTarget ? ev.currentTarget : null;
      var rtl = lang() === "ar";
      var ov = el("div"); ov.id = "battle-gear";
      ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", T("gearTitle")); ov.setAttribute("dir", rtl ? "rtl" : "ltr");
      ov.style.cssText = "position:fixed;inset:0;z-index:99998;background:rgba(0,12,40,.72);display:flex;align-items:center;justify-content:center;padding:16px;";
      ov.addEventListener("click", function (e) { if (e.target === ov) closeGear(); });
      var box = el("div", "card");
      box.style.cssText = "width:100%;max-width:420px;max-height:85vh;overflow:auto;padding:18px;";
      box.append(el("h2", "", "🎒 " + T("gearTitle")));
      box.append(el("div", "bt-meta", T("total") + ": +" + st.gear.length * 10 + "% · " + T("coins") + ": " + st.coins));
      GEAR.forEach(function (g, i) {
        var has = st.gear.indexOf(i) >= 0;
        var row = el("div", "bt-row"); row.style.cssText = "margin:12px 0;" + (has ? "" : "opacity:.55;");
        row.append(el("div", "bt-mon", has ? g.e : "🔒")); row.lastChild.style.fontSize = "34px";
        var side = el("div"); side.style.flex = "1";
        side.append(el("b", "", name(g)));
        side.append(el("div", "bt-meta", (g["d" + lang().charAt(0)] || g.de)));
        side.append(el("div", "bt-meta", has ? "✅ " + T("owned") + " · " + T("effect") : T("need", { n: Math.max(1, i + 1 - st.kills) })));
        row.append(side); box.append(row);
      });
      box.append(el("h3", "", T("mons")));
      for (var k = 0; k < MON.length; k++) {
        var m = MON[k], cur = (st.n % MON.length) === k, beaten = st.kills > k;
        var r = el("div", "bt-meta"); r.style.cssText = "margin:6px 0;";
        r.textContent = m.e + " " + name(m) + (cur ? " · " + T("now") : beaten ? " · ✅ " + T("done") : "");
        box.append(r);
      }
      var cl = el("button", "btn", T("close")); cl.type = "button"; cl.addEventListener("click", closeGear);
      cl.style.cssText = "display:block;margin:14px auto 0;";
      box.append(cl); ov.append(box); document.body.appendChild(ov);
      document.addEventListener("keydown", onKey);
      try { cl.focus(); } catch (e) {}
    } catch (e) { console.warn("[battle]", e); }
  }
  // يستبدل الحالة (تستعمله المزامنة) بعد التحقق من الشكل
  function replace(x) {
    if (!x || typeof x.n !== "number" || typeof x.hp !== "number" || !Array.isArray(x.gear)) return false;
    st = { n: Math.max(0, x.n | 0), hp: x.hp, gear: x.gear.filter(function (i) { return i >= 0 && i < GEAR.length; }).slice(0, GEAR.length), kills: Math.max(0, x.kills | 0), coins: Math.max(0, x.coins | 0) };
    save(st); mount(false); return true;
  }

  // ---------- الربط ----------
  var origAward = window.award;
  if (typeof origAward === "function") {
    window.award = function () {
      var gain = origAward.apply(this, arguments);
      try {
        if (gain > 0) {
          var ev = applyHit(gain), win = ev.filter(function (x) { return x.t === "win"; });
          win.forEach(function (w) {
            var msg = "⚔️ " + T("win", { m: name(w.mon) }) + (w.drop != null ? " " + T("drop", { g: GEAR[w.drop].e + " " + name(GEAR[w.drop]) }) : "");
            setTimeout(function () { try { toast(msg); } catch (e) {} }, 900);
          });
          mount(true);
        }
      } catch (e) { console.warn("[battle]", e); }
      return gain;
    };
  }
  var origRender = window.render;
  if (typeof origRender === "function") {
    window.render = function () { var r = origRender.apply(this, arguments); mount(false); return r; };
  }
  window.addEventListener("load", function () { setTimeout(function () { mount(false); }, 0); });
  window.__battle = { openGear: openGear, closeGear: closeGear, replace: replace, applyHit: applyHit, state: function () { return st; }, reset: function () { st = fresh(); save(st); }, maxHp: maxHp };
})();
