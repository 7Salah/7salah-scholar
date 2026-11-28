// 7Salah Scholar — معركة الوحوش والمعدات والمتجر وبطل متحرك (v22.5). يُحمَّل بعد app.js وبعد hero-assets.js.
// كل نشاط دراسي يكسب نقاطاً يوجّه ضربة للوحش الحالي. هزيمة الوحش تمنحك معدّة وعملات تنفقها في المتجر.
// لا يلمس أي شاشة قائمة: يلتفّ حول award() و render() ويضيف بطاقة في الرئيسية.
(function () {
  "use strict";
  var KEY = "7s_battle";
  var A = window.HERO_ASSETS || null; // صور البطل (اختيارية: بدونها تظهر أيقونة بديلة)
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
  // المتجر: ثلاث فئات. العنصر الأول في كل فئة مجاني ومملوك دائماً.
  var SHOP = {
    a: [ // الساحة
      { id: "a0", p: 0, bg: "linear-gradient(160deg,#0b1f4d,#1c3a78)", ar: "ساحة الفجر", en: "Dawn Arena", fr: "Arène de l'aube" },
      { id: "a1", p: 30, bg: "linear-gradient(160deg,#0f3d2e,#2f7a4f)", ar: "غابة الدراسة", en: "Study Forest", fr: "Forêt d'étude" },
      { id: "a2", p: 60, bg: "linear-gradient(160deg,#3a2a6b,#d98a4a)", ar: "قمة الغروب", en: "Sunset Peak", fr: "Sommet du couchant" },
      { id: "a3", p: 90, bg: "radial-gradient(circle at 30% 20%,#5b3fb0,#0a0f2e)", ar: "مجرّة الأفكار", en: "Idea Galaxy", fr: "Galaxie d'idées" }
    ],
    i: [ // الهالة
      { id: "i0", p: 0, f: "none", ar: "بلا هالة", en: "No aura", fr: "Sans aura" },
      { id: "i1", p: 40, f: "drop-shadow(0 0 10px #ffd34d)", ar: "هالة ذهبية", en: "Golden aura", fr: "Aura dorée" },
      { id: "i2", p: 70, f: "drop-shadow(0 0 10px #4de1ff)", ar: "هالة سماوية", en: "Sky aura", fr: "Aura céleste" },
      { id: "i3", p: 100, f: "drop-shadow(0 0 12px #b77bff)", ar: "هالة بنفسجية", en: "Violet aura", fr: "Aura violette" }
    ],
    t: [ // اللقب
      { id: "t0", p: 0, ar: "طالب مجتهد", en: "Diligent student", fr: "Étudiant assidu" },
      { id: "t1", p: 20, ar: "قاهر التشتّت", en: "Distraction slayer", fr: "Vainqueur de la distraction" },
      { id: "t2", p: 50, ar: "حارس الذاكرة", en: "Memory keeper", fr: "Gardien de la mémoire" },
      { id: "t3", p: 80, ar: "سيّد الامتحان", en: "Exam master", fr: "Maître de l'examen" }
    ]
  };
  var CAT = ["a", "i", "t"];
  var TXT = {
    ar: { title: "معركة اليوم", hero: "البطل", kills: "وحوش مهزومة", coins: "العملات", gear: "المعدات", none: "لا معدات بعد. اهزم وحشاً لتحصل على أولها.", bonus: "زيادة الضرر", win: "هزمتَ {m}!", drop: "حصلتَ على {g}", tip: "ادرس أو راجع بطاقاتك لتضرب الوحش.", gearBtn: "المعدات والمتجر", gearTitle: "معداتك ومتجرك", owned: "مملوكة", need: "اهزم {n} وحش لتحصل عليها", effect: "+10% ضرر", total: "الزيادة الكلية", mons: "الوحوش", now: "الحالي", done: "مهزوم", close: "إغلاق", shop: "المتجر", cat_a: "الساحات", cat_i: "الهالات", cat_t: "الألقاب", buy: "اشترِ", use: "استخدم", used: "مستخدم", cost: "ثمنه {p} عملة", notEnough: "عملاتك لا تكفي.", bought: "اشتريتَ {n} ✅", hero2: "اضغط على البطل", due: "عندك {n} بطاقة جاهزة للمراجعة!", startNow: "ابدأ المراجعة", heroBtn: "تفاعل مع البطل", goalDone: "🎉 أنجزت هدف اليوم! أحسنت!", lines: ["هيا! بطاقة واحدة تكفي لتضرب الوحش.", "التركيز سلاحك الأقوى 💪", "كل مراجعة تقرّبك من الإتقان.", "لا بأس إن نسيت، سنراجعها مجدداً."] },
    en: { title: "Today's battle", hero: "Hero", kills: "Monsters defeated", coins: "Coins", gear: "Gear", none: "No gear yet. Defeat a monster to earn your first.", bonus: "Damage bonus", win: "You defeated {m}!", drop: "You got {g}", tip: "Study or review your cards to hit the monster.", gearBtn: "Gear & shop", gearTitle: "Your gear and shop", owned: "Owned", need: "Defeat {n} more monsters to get it", effect: "+10% damage", total: "Total bonus", mons: "Monsters", now: "Current", done: "Defeated", close: "Close", shop: "Shop", cat_a: "Arenas", cat_i: "Auras", cat_t: "Titles", buy: "Buy", use: "Use", used: "In use", cost: "Costs {p} coins", notEnough: "Not enough coins.", bought: "You bought {n} ✅", hero2: "Tap the hero", due: "You have {n} cards ready to review!", startNow: "Start reviewing", heroBtn: "Interact with the hero", goalDone: "🎉 Daily goal reached! Great job!", lines: ["Come on! One card is enough to hit the monster.", "Focus is your strongest weapon 💪", "Every review brings you closer to mastery.", "It's fine to forget. We'll review it again."] },
    fr: { title: "Bataille du jour", hero: "Héros", kills: "Monstres vaincus", coins: "Pièces", gear: "Équipement", none: "Pas encore d'équipement. Vainquez un monstre.", bonus: "Bonus de dégâts", win: "Vous avez vaincu {m} !", drop: "Vous obtenez {g}", tip: "Étudiez ou révisez vos cartes pour frapper le monstre.", gearBtn: "Équipement et boutique", gearTitle: "Équipement et boutique", owned: "Obtenu", need: "Vainquez {n} monstres pour l'obtenir", effect: "+10 % de dégâts", total: "Bonus total", mons: "Monstres", now: "Actuel", done: "Vaincu", close: "Fermer", shop: "Boutique", cat_a: "Arènes", cat_i: "Auras", cat_t: "Titres", buy: "Acheter", use: "Utiliser", used: "Utilisé", cost: "Coûte {p} pièces", notEnough: "Pas assez de pièces.", bought: "Acheté : {n} ✅", hero2: "Touchez le héros", due: "{n} cartes sont prêtes à réviser !", startNow: "Commencer", heroBtn: "Interagir avec le héros", goalDone: "🎉 Objectif du jour atteint ! Bravo !", lines: ["Allez ! Une carte suffit pour frapper le monstre.", "La concentration est votre meilleure arme 💪", "Chaque révision vous rapproche de la maîtrise.", "Pas grave si vous oubliez, on révisera encore."] }
  };
  function lang() { try { return (S && S.lang) || "ar"; } catch (e) { return "ar"; } }
  function T(k, o) { var s = (TXT[lang()] || TXT.en)[k] || TXT.en[k] || k; return o ? s.replace(/\{(\w+)\}/g, function (a, x) { return o[x]; }) : s; }
  function name(x) { return x[lang()] || x.en; }
  function item(id) { var l = SHOP[id.charAt(0)]; if (!l) return null; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }

  function maxHp(n) { return Math.round(MON[n % MON.length].hp * (1 + Math.floor(n / MON.length) * 0.5)); }
  function defSel() { return { a: "a0", i: "i0", t: "t0" }; }
  function fresh() { return { n: 0, hp: maxHp(0), gear: [], kills: 0, coins: 0, own: [], sel: defSel() }; }
  // يوحّد الشكل ويحذف أي معرّفات غير معروفة (حالات قديمة أو قادمة من السحابة)
  function norm(x) {
    if (!x || typeof x.n !== "number" || typeof x.hp !== "number" || !Array.isArray(x.gear)) return null;
    var own = [], seen = {};
    (Array.isArray(x.own) ? x.own : []).forEach(function (id) { var it = typeof id === "string" && item(id); if (it && it.p > 0 && !seen[id]) { seen[id] = 1; own.push(id); } });
    var sel = defSel(), xs = x.sel || {};
    CAT.forEach(function (c) { var id = xs[c], it = typeof id === "string" && item(id); if (it && id.charAt(0) === c && (it.p === 0 || seen[id])) sel[c] = id; });
    return {
      n: Math.max(0, x.n | 0), hp: x.hp,
      gear: x.gear.filter(function (i) { return i >= 0 && i < GEAR.length; }).slice(0, GEAR.length),
      kills: Math.max(0, x.kills | 0), coins: Math.max(0, x.coins | 0), own: own, sel: sel
    };
  }
  function load() { try { var x = norm(JSON.parse(localStorage.getItem(KEY))); if (x) return x; } catch (e) {} return fresh(); }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  var st = load();

  function spent() { return st.own.reduce(function (n, id) { var it = item(id); return n + (it ? it.p : 0); }, 0); }
  function balance() { return Math.max(0, st.coins - spent()); } // coins = إجمالي ما كُسب، والرصيد = الكسب - المصروف
  function bonus() { return 1 + 0.1 * st.gear.length; }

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
  function buy(id) {
    var it = item(id);
    if (!it || it.p <= 0 || st.own.indexOf(id) >= 0) return false;
    if (balance() < it.p) return false;
    st.own.push(id); st.sel[id.charAt(0)] = id; save(st); return true;
  }
  function use(id) {
    var it = item(id);
    if (!it || (it.p > 0 && st.own.indexOf(id) < 0)) return false;
    st.sel[id.charAt(0)] = id; save(st); return true;
  }

  // ---------- العرض ----------
  function css() {
    if (document.getElementById("battle-css")) return;
    var s = document.createElement("style"); s.id = "battle-css";
    s.textContent = "#battle-card{padding:12px 14px;margin:12px 16px}" +
      "#battle-card .bt-scene{display:flex;align-items:flex-end;justify-content:space-between;gap:8px;min-height:150px;border-radius:14px;padding:10px 12px;color:#fff;position:relative;overflow:hidden}" +
      "#battle-card .bt-herobtn{border:0;background:none;padding:0;margin:0;cursor:pointer;align-self:flex-end;-webkit-tap-highlight-color:transparent;position:relative;z-index:1}" +
      "#battle-card .bt-hero{display:block;width:auto;transform-origin:50% 100%;animation:btBreath 3.2s ease-in-out infinite}" +
      "#battle-card .bt-hero.bt-sp{animation:none;transform-origin:50% 100%}#battle-card .bt-spr{display:block;background-repeat:no-repeat;image-rendering:auto;pointer-events:none;transform-origin:50% 100%}#battle-card .bt-mon[role=button]{cursor:pointer;-webkit-tap-highlight-color:transparent}" +
      "#battle-card .bt-slash{position:absolute;width:64px;height:64px;pointer-events:none;z-index:3;border-radius:50%;background:radial-gradient(circle,#fff 0,#ffe28a 38%,rgba(255,226,138,0) 70%);animation:btSlash .35s ease-out forwards}" +
      "#battle-card .bt-slash:after{content:\"\";position:absolute;left:-10%;top:46%;width:120%;height:5px;border-radius:3px;background:linear-gradient(90deg,transparent,#fff,transparent);transform:rotate(-35deg)}" +
      "#battle-card .bt-mon.bt-flash{filter:brightness(2.4) saturate(.4)}@keyframes btSlash{0%{opacity:1;transform:scale(.3)}100%{opacity:0;transform:scale(1.5)}}" +
      "#battle-card .bt-hero.bt-lunge{animation:btLunge .6s ease}#battle-card .bt-hero.bt-hop{animation:btHop 1s ease}#battle-card .bt-hero.bt-wave{animation:btWave .9s ease}" +
      "#battle-card .bt-bubble{position:absolute;top:8px;inset-inline-start:86px;max-width:56%;background:#fff;color:#001449;border-radius:12px;padding:6px 10px;font-size:13px;line-height:1.5;box-shadow:0 2px 8px rgba(0,0,0,.35);z-index:3}" +
      "#battle-card .bt-bubble .btn{display:block;margin-top:6px;padding:4px 10px;font-size:12.5px}" +
      "#battle-card .bt-dmg,#battle-card .bt-spark{position:absolute;pointer-events:none;animation:btFloat 1s ease-out forwards;z-index:3}#battle-card .bt-dmg{font-weight:800;font-size:22px;color:#ffd34d;text-shadow:0 1px 3px #000}" +
      "#battle-card .bt-herobtn{transform-origin:50% 100%;transition:transform .18s ease-out}" +
      "#battle-card .bt-hero.bt-enter{animation:btEnter .8s cubic-bezier(.2,.9,.3,1.2)}" +
      "#battle-card .bt-conf{position:absolute;top:-8%;pointer-events:none;font-size:18px;animation:btFall 1.8s linear forwards;z-index:3}" +
      "@keyframes btEnter{0%{opacity:0;transform:translateX(calc(var(--bt-dir,-1)*-70px)) scale(.9)}100%{opacity:1;transform:translateX(0) scale(1)}}" +
      "@keyframes btFall{0%{opacity:1;transform:translateY(0) rotate(0)}100%{opacity:0;transform:translateY(170px) rotate(260deg)}}" +
      "@keyframes btBreath{0%,100%{transform:translateY(0) scaleY(1)}50%{transform:translateY(-2px) scaleY(1.012)}}" +
      "@keyframes btLunge{0%{transform:translateX(0)}40%{transform:translateX(calc(var(--bt-dir,-1)*34px)) scale(1.06)}100%{transform:translateX(0)}}" +
      "@keyframes btHop{0%,100%{transform:translateY(0)}30%{transform:translateY(-22px)}60%{transform:translateY(0)}75%{transform:translateY(-10px)}}" +
      "@keyframes btWave{0%,100%{transform:rotate(0)}25%{transform:rotate(-5deg)}75%{transform:rotate(5deg)}}" +
      "@keyframes btFloat{0%{opacity:0;transform:translateY(8px)}15%{opacity:1}100%{opacity:0;transform:translateY(-34px)}}" +
      "#battle-card .bt-face{position:absolute;top:8px;inset-inline-end:8px;height:40px;width:auto;border-radius:10px;background:rgba(0,0,0,.28);padding:2px}" +
      "#battle-card .bt-mcol{flex:1;text-align:center;min-width:0}#battle-card .bt-mon{font-size:56px;line-height:1.1;display:inline-block}" +
      "#battle-card.bt-hit .bt-mon{animation:btShake .4s}" +
      "#battle-card .bt-bar{height:10px;border-radius:6px;background:rgba(255,255,255,.28);overflow:hidden;margin:6px 0}" +
      "#battle-card .bt-bar i{display:block;height:100%;background:#ffd34d;transition:width .35s}" +
      "#battle-card .bt-meta,#battle-gear .bt-meta{font-size:13px;opacity:.88;line-height:1.7}#battle-card .bt-gear{font-size:24px;letter-spacing:4px}" +
      "#battle-gear .bt-row{display:flex;align-items:center;gap:12px}" +
      "@keyframes btShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px) rotate(-4deg)}75%{transform:translateX(6px) rotate(4deg)}}" +
      "@media (prefers-reduced-motion:reduce){#battle-card .bt-slash{display:none}#battle-card.bt-hit .bt-mon,#battle-card .bt-hero,#battle-card .bt-dmg,#battle-card .bt-spark,#battle-card .bt-conf{animation:none !important}#battle-card .bt-herobtn{transition:none;transform:none !important}#battle-card .bt-bar i{transition:none}}";
    document.head.appendChild(s);
  }
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function heroLevel() { try { return gt("lv")[lvIdx()] || ""; } catch (e) { return ""; } }

  // تعابير الوجه: 0 مبتسم، 1 غامز (فوز)، 2 جادّ (ضربة)، 3 متفاجئ (لمس البطل)
  var mood = 0, moodTimer = null;
  function faceSrc() { return A && A.faces ? A.faces[mood] : null; }
  function refreshFace() { var f = document.getElementById("battle-face"); if (f && faceSrc()) f.src = faceSrc(); }
  function setMood(m, ms) {
    mood = m; refreshFace();
    if (moodTimer) clearTimeout(moodTimer);
    moodTimer = setTimeout(function () { mood = 0; refreshFace(); }, ms);
  }


  // ---------- الصوت (مولَّد بالكود، بلا ملفات) ----------
  TXT.ar.sfx = "المؤثرات"; TXT.en.sfx = "Sound effects"; TXT.fr.sfx = "Effets sonores";
  TXT.ar.mus = "موسيقى القتال"; TXT.en.mus = "Battle music"; TXT.fr.mus = "Musique de combat";
  var snd = { sfx: 1, mus: 0 };
  try { var sv = JSON.parse(localStorage.getItem("7s_snd") || "null"); if (sv) snd = { sfx: sv.sfx ? 1 : 0, mus: sv.mus ? 1 : 0 }; } catch (e) {}
  function sndSave() { try { localStorage.setItem("7s_snd", JSON.stringify(snd)); } catch (e) {} }
  var AC = null, master = null, noiseBuf = null, musT = null, musStep = 0, musNext = 0;
  function ctx() {
    try {
      if (!AC) {
        var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
        AC = new C(); master = AC.createGain(); master.gain.value = 0.5; master.connect(AC.destination);
        noiseBuf = AC.createBuffer(1, AC.sampleRate * 0.5, AC.sampleRate);
        var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (AC.state === "suspended") AC.resume();
      return AC;
    } catch (e) { return null; }
  }
  function tone(type, f0, f1, t, dur, vol, dest) {
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t, dur, vol, ftype, f0, f1, dest) {
    var n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    n.buffer = noiseBuf; f.type = ftype; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(dest || master); n.start(t); n.stop(t + dur + 0.02);
  }
  var NOTE = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
  function sfx(name, delay) {
    if (!snd.sfx) return;
    setTimeout(function () {
      if (!snd.sfx || !ctx()) return;
      var t = AC.currentTime + 0.01, i;
      if (name === "swing") { noise(t, 0.16, 0.35, "bandpass", 500, 3200); tone("triangle", 220, 520, t, 0.14, 0.12); }
      else if (name === "hit") { noise(t, 0.1, 0.6, "lowpass", 2600, 300); tone("sine", 190, 45, t, 0.2, 0.9); tone("square", 1100, 1500, t, 0.06, 0.12); }
      else if (name === "hurt") { tone("sawtooth", 360, 110, t, 0.24, 0.3); noise(t, 0.08, 0.3, "lowpass", 1500, 400); }
      else if (name === "win") { [72, 76, 79, 84].forEach(function (m, k) { tone("square", NOTE(m), NOTE(m), t + k * 0.09, 0.16, 0.16); tone("triangle", NOTE(m - 12), NOTE(m - 12), t + k * 0.09, 0.16, 0.25); }); }
      else if (name === "fanfare") { [67, 72, 76, 79, 76, 79, 84].forEach(function (m, k) { var d = k * 0.11; tone("square", NOTE(m), NOTE(m), t + d, k === 6 ? 0.5 : 0.14, 0.15); tone("triangle", NOTE(m - 12), NOTE(m - 12), t + d, k === 6 ? 0.5 : 0.14, 0.25); }); }
      else if (name === "tap") { tone("sine", 900, 1500, t, 0.09, 0.25); }
    }, delay || 0);
  }
  // موسيقى قتال بسيطة: طبل + قاع + لحن بنتاتوني، 150 نبضة بالدقيقة
  var BASS = [33, 33, 36, 33, 31, 31, 36, 38], LEAD = [69, 0, 72, 0, 76, 74, 0, 72, 69, 0, 67, 0, 64, 67, 69, 0];
  function musTick() {
    if (!snd.mus || !AC || document.hidden) return;
    var spd = 60 / 150 / 2;
    while (musNext < AC.currentTime + 0.25) {
      var k = musStep % 16, t = musNext;
      if (k % 4 === 0) { tone("sine", 150, 40, t, 0.16, 0.55, musG); }
      if (k % 4 === 2) noise(t, 0.06, 0.12, "highpass", 6000, 6000, musG);
      if (k % 8 === 4) noise(t, 0.12, 0.2, "bandpass", 1800, 1200, musG);
      if (k % 2 === 0) tone("sawtooth", NOTE(BASS[(k / 2) | 0]), NOTE(BASS[(k / 2) | 0]), t, spd * 1.7, 0.16, musG);
      if (LEAD[k]) tone("square", NOTE(LEAD[k]), NOTE(LEAD[k]), t, spd * 1.4, 0.07, musG);
      musNext += spd; musStep++;
    }
  }
  var musG = null;
  function musSync() {
    if (musT) { clearInterval(musT); musT = null; }
    if (!snd.mus) return;
    if (!ctx()) return;
    if (!musG) { musG = AC.createGain(); musG.gain.value = 0.16; musG.connect(master); }
    musNext = AC.currentTime + 0.05; musStep = 0; musT = setInterval(musTick, 80);
  }
  document.addEventListener("pointerdown", function () { if (snd.mus && !musT && ctx()) musSync(); }, true);
  function toggleSnd(k) { snd[k] = snd[k] ? 0 : 1; sndSave(); if (k === "mus") musSync(); else if (snd.sfx) sfx("tap"); mount(false); }

  // ---------- حركة البطل وتفاعله ----------
  var pose = "idle", poseTimer = null, lastAct = Date.now(), lastNudge = 0, bubbleTimer = null, tapN = 0;
  function poseData() {
    var p = A && A.poses && A.poses[pose];
    return p ? p : { s: A.body, h: 132 };
  }
  // ---------- محرك الإطارات (Sprite) ----------
  var SP = window.HERO_SPRITES || null, SK = 0.72, spAnim = "idle", spF = 0, spTimer = null, seqT = [], spX = 0, spFace = 1;
  function dirv() { return lang() === "ar" ? -1 : 1; }
  var spReady = false;
  function spOn() { return !!(SP && spReady); }
  // نتحقق أن صورة الحركة موجودة فعلاً قبل استعمالها، وإلا نعود للشكل البسيط
  (function () {
    if (!SP) return;
    var tries = [SP.src], alt = SP.src.replace(/\.(png|webp)$/i, function (m, e) { return e.toLowerCase() === "png" ? ".webp" : ".png"; });
    if (alt !== SP.src) tries.push(alt);
    (function next() {
      if (!tries.length) { SP = null; try { mount(false); } catch (e) {} return; }
      var u = tries.shift(), im = new Image();
      im.onload = function () { SP.src = u; spReady = true; try { mount(false); } catch (e) {} };
      im.onerror = next;
      im.src = u;
    })();
  })();
  function spDraw() {
    var h = document.getElementById("battle-hero"); if (!h || !SP) return;
    var d = h.firstChild, a = SP.anims[spAnim] || SP.anims.idle;
    d.style.backgroundPosition = (-spF * SP.cw * SK) + "px " + (-a.row * SP.ch * SK) + "px";
    d.style.transform = "scaleX(" + (dirv() * spFace) + ")";
  }
  function spStop() { if (spTimer) { clearInterval(spTimer); spTimer = null; } }
  function spPlay(name, done) {
    var a = SP.anims[name] || SP.anims.idle; spStop(); spAnim = name; spF = 0; spDraw();
    if (reduced()) { spF = Math.min(a.n - 1, a.loop ? 0 : Math.floor(a.n / 2)); spDraw(); if (done) seqT.push(setTimeout(done, 400)); return; }
    spTimer = setInterval(function () {
      if (document.hidden) return;
      spF++;
      if (spF >= a.n) { if (a.loop) spF = 0; else { spF = a.n - 1; spStop(); spDraw(); if (done) done(); return; } }
      spDraw();
    }, 1000 / a.fps);
  }
  function seqClear() { seqT.forEach(clearTimeout); seqT = []; }
  function at(ms, fn) { seqT.push(setTimeout(fn, ms)); }
  function spMove(px, ms) {
    spX = px; var h = document.getElementById("battle-hero"); if (!h || reduced()) return;
    h.style.transition = "transform " + ms + "ms ease-out"; h.style.transform = "translateX(" + (dirv() * px) + "px)";
  }
  // يعيد رسم الحركة الحالية بعد إعادة بناء البطاقة
  function spResume() {
    var h = document.getElementById("battle-hero"); if (!h || !SP) return;
    h.style.transition = "none"; h.style.transform = spX && !reduced() ? "translateX(" + (dirv() * spX) + "px)" : ""; spDraw();
  }
  function spIdle() { spFace = 1; spMove(0, 220); spPlay("idle"); }
  // يشغّل مشهداً متعدد الخطوات ويعيد مدته بالمللي ثانية
  function impact() {
    var sc = scene(), m = sc && sc.querySelector(".bt-mon"); if (!m || reduced()) return;
    var r = m.getBoundingClientRect(), q = sc.getBoundingClientRect();
    var n = el("span", "bt-slash"); n.setAttribute("aria-hidden", "true");
    n.style.left = Math.round(r.left - q.left + r.width / 2 - 32) + "px"; n.style.top = Math.round(r.top - q.top + r.height / 2 - 32) + "px";
    sc.append(n); m.classList.add("bt-flash");
    setTimeout(function () { m.classList.remove("bt-flash"); }, 140);
    setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 400);
  }
  function spScene(p) {
    seqClear();
    if (p === "strike") {
      spPlay("run"); spMove(36, 300); sfx("swing"); sfx("hit", 550);
      at(300, function () { spPlay("attack"); });
      at(300 + 250, impact);
      at(300 + 520, function () { spFace = 1; spMove(0, 240); spPlay("walk"); });
      at(300 + 520 + 260, spIdle); return 1100;
    }
    if (p === "jump") { spMove(0, 150); spPlay("victory"); return 1000; }
    if (p === "point") { spPlay("point"); return 1000; }
    if (p === "think") { spPlay("think"); return 5000; }
    if (p === "hurt") {
      spPlay("hurt"); spMove(-14, 140); at(450, function () { spMove(0, 250); }); at(700, spIdle); return 750;
    }
    if (p === "pace") {
      spPlay("walk"); spMove(24, 800);
      at(800, function () { spPlay("idle"); });
      at(1100, function () { spFace = -1; spPlay("walk"); spMove(0, 800); });
      at(1900, spIdle); return 1950;
    }
    spIdle(); return 0;
  }
  function applyPose(cls) {
    var i = document.getElementById("battle-hero");
    if (!i) return;
    if (spOn()) { spResume(); return; }
    if (!A) return;
    var d = poseData();
    i.src = d.s; i.style.height = d.h + "px";
    i.classList.remove("bt-lunge", "bt-hop", "bt-wave");
    if (cls) { void i.offsetWidth; i.classList.add(cls); }
  }
  function setPose(p, ms, cls) {
    pose = p;
    if (poseTimer) clearTimeout(poseTimer);
    if (spOn()) {
      if (!document.getElementById("battle-hero")) return;
      var dur = spScene(p);
      if (p !== "idle") poseTimer = setTimeout(function () { pose = "idle"; seqClear(); spIdle(); }, Math.max(ms || 0, dur));
      return;
    }
    applyPose(cls);
    if (p !== "idle") poseTimer = setTimeout(function () { pose = "idle"; applyPose(null); }, ms);
  }
  function scene() { return document.querySelector("#battle-card .bt-scene"); }
  function floatText(txt, cls, left, top) {
    var sc = scene(); if (!sc) return;
    var n = el("span", cls, txt); n.style.insetInlineStart = left; n.style.top = top; n.style.direction = "ltr"; n.setAttribute("aria-hidden", "true");
    sc.append(n); setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 1100);
  }
  function sparks() { ["38%", "50%", "62%"].forEach(function (l, i) { floatText("✨", "bt-spark", l, (20 + i * 12) + "%"); }); }
  function say(text, label, fn, ms) {
    var sc = scene(); if (!sc) return;
    var old = sc.querySelector(".bt-bubble"); if (old) old.remove();
    if (bubbleTimer) clearTimeout(bubbleTimer);
    var b = el("div", "bt-bubble"); b.setAttribute("role", "status"); b.append(el("span", "", text));
    if (label && fn) { var bt = el("button", "btn fill", label); bt.type = "button"; bt.addEventListener("click", function () { try { b.remove(); fn(); } catch (e) {} }); b.append(bt); }
    sc.append(b);
    bubbleTimer = setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, ms || 5000);
  }
  function dueCount() { try { return typeof dueTotal === "function" ? dueTotal() : 0; } catch (e) { return 0; } }
  function startReview() { try { if (typeof startStudy === "function") startStudy(null); } catch (e) {} }
  function reduced() { try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
  function confetti() {
    var sc = scene(); if (!sc) return;
    var E = ["🎉", "✨", "⭐", "🎊", "🌟"];
    for (var i = 0; i < 16; i++) {
      (function (i) {
        var n = el("span", "bt-conf", E[i % E.length]); n.setAttribute("aria-hidden", "true");
        n.style.insetInlineStart = (4 + Math.round(Math.random() * 90)) + "%"; n.style.animationDelay = (Math.random() * 0.6).toFixed(2) + "s";
        sc.append(n); setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 2600);
      })(i);
    }
  }
  function today() { try { return new Date().toDateString(); } catch (e) { return ""; } }
  function checkGoal() {
    try {
      var goal = (S.prof && S.prof.goal) || 20;
      if (typeof todayN !== "function" || todayN("review") < goal) return false;
      if (localStorage.getItem("7s_goaldone") === today()) return false;
      localStorage.setItem("7s_goaldone", today());
      return true;
    } catch (e) { return false; }
  }
  function celebrate(delay) {
    setTimeout(function () {
      setPose("jump", 1500, "bt-hop"); confetti(); sfx("fanfare"); setMood(1, 3500); say(T("goalDone"), null, null, 5500);
      setTimeout(function () { setPose("point", 1600, "bt-wave"); }, 1450);
    }, delay || 0);
  }
  // يميل البطل نحو إصبعك أو مؤشر الفأرة
  function bindLean(sc) {
    if (reduced()) return;
    var busy = false;
    function lean(e) {
      if (busy) return; busy = true;
      requestAnimationFrame(function () {
        busy = false;
        var hb = sc.querySelector(".bt-herobtn"); if (!hb) return;
        var r = hb.getBoundingClientRect(), sr = sc.getBoundingClientRect();
        var dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (sr.width * 0.6)));
        hb.style.transform = "rotate(" + (dx * 9).toFixed(1) + "deg)";
      });
    }
    sc.addEventListener("pointermove", lean);
    sc.addEventListener("pointerleave", function () { var hb = sc.querySelector(".bt-herobtn"); if (hb) hb.style.transform = ""; });
  }
  var entered = false;
  function lively() {
    try {
      if (reduced() || document.hidden || S.tab !== "home" || pose !== "idle" || document.getElementById("battle-gear")) return;
      var sc = scene(); if (!sc || sc.querySelector(".bt-bubble") || Math.random() > 0.3) return;
      if (spOn()) { setPose("pace", 1950); return; }
      applyPose("bt-wave");
      setTimeout(function () { var i = document.getElementById("battle-hero"); if (i && pose === "idle") i.classList.remove("bt-wave"); }, 1000);
    } catch (e) {}
  }

  function onHeroTap() {
    lastAct = Date.now(); setPose("point", 1600, "bt-wave"); sfx("tap");
    var n = dueCount();
    if (n > 0) say(T("due", { n: n }), T("startNow"), startReview, 6000);
    else { var L = (TXT[lang()] || TXT.en).lines; say(L[tapN++ % L.length], null, null, 4000); }
  }
  function nudge() {
    try {
      if (document.hidden || S.tab !== "home" || document.getElementById("battle-gear")) return;
      var now = Date.now(), n = dueCount();
      if (n > 0 && now - lastAct > 40000 && now - lastNudge > 180000) {
        lastNudge = now; setPose("think", 5000, null); say(T("due", { n: n }), T("startNow"), startReview, 7000);
      }
    } catch (e) {}
  }

  function build() {
    var mon = MON[st.n % MON.length], mx = maxHp(st.n), arena = item(st.sel.a) || SHOP.a[0], aura = item(st.sel.i) || SHOP.i[0], ttl = item(st.sel.t) || SHOP.t[0];
    var c = el("div", "card"); c.id = "battle-card"; c.setAttribute("role", "group"); c.setAttribute("aria-label", T("title")); c.style.setProperty("--bt-dir", lang() === "ar" ? "-1" : "1");
    c.append(el("div", "bt-meta", T("title") + " · " + T("hero") + ": " + heroLevel() + " · " + name(ttl)));
    var sc = el("div", "bt-scene"); sc.style.cssText = "background:" + arena.bg + ";";
    if (spOn() || (A && A.body)) {
      var hb = el("button", "bt-herobtn"); hb.type = "button"; hb.setAttribute("aria-label", T("heroBtn")); hb.addEventListener("click", onHeroTap);
      var img;
      if (spOn()) {
        img = el("div", "bt-hero bt-sp"); img.id = "battle-hero"; img.setAttribute("aria-hidden", "true");
        var spr = el("div", "bt-spr"); spr.style.cssText = "width:" + Math.round(SP.cw * SK) + "px;height:" + Math.round(SP.ch * SK) + "px;background-image:url(" + SP.src + ");background-size:" + Math.round(SP.cols * SP.cw * SK) + "px " + Math.round(SP.rows * SP.ch * SK) + "px";
        img.append(spr);
      } else { var pd = poseData(); img = el("img", "bt-hero"); img.id = "battle-hero"; img.src = pd.s; img.style.height = pd.h + "px"; img.alt = ""; img.draggable = false; }
      if (aura.f !== "none") img.style.filter = aura.f;
      hb.append(img); sc.append(hb);
      if (!entered && !reduced()) { entered = true; img.classList.add("bt-enter"); setTimeout(function () { img.classList.remove("bt-enter"); }, 900); }
      bindLean(sc);
      // تمت إزالة صورة الوجه الصغيرة: نعرض الشخصية المتحركة فقط
//      var face = el("img", "bt-face"); face.id = "battle-face"; face.src = faceSrc(); face.alt = ""; face.setAttribute("aria-hidden", "true"); sc.append(face);
    } else sc.append(el("div", "bt-mon", "🧑‍🎓"));
    var mc = el("div", "bt-mcol");
    var mm = el("div", "bt-mon", mon.e);
    if (spOn()) {
      mm.setAttribute("role", "button"); mm.tabIndex = 0; mm.setAttribute("aria-label", name(mon));
      var poke = function () {
        lastAct = Date.now(); var cd = document.getElementById("battle-card"); if (!cd) return;
        cd.classList.remove("bt-hit"); void cd.offsetWidth; cd.classList.add("bt-hit"); setTimeout(function () { cd.classList.remove("bt-hit"); }, 500);
        setTimeout(function () { setPose("hurt", 750); }, 200); sfx("hurt", 200);
      };
      mm.addEventListener("click", poke);
      mm.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); poke(); } });
    }
    mc.append(mm, el("div", "", name(mon)));
    var bar = el("div", "bt-bar"); bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", String(mx)); bar.setAttribute("aria-valuenow", String(Math.max(0, st.hp)));
    var fill = el("i"); fill.style.width = Math.max(0, Math.round(st.hp / mx * 100)) + "%"; bar.append(fill);
    mc.append(bar, el("div", "", Math.max(0, st.hp) + " / " + mx));
    sc.append(mc); c.append(sc);
    var g = el("div", "bt-meta"); g.style.marginTop = "8px";
    g.append(el("div", "", T("tip")));
    if (st.gear.length) g.append(el("div", "bt-gear", st.gear.map(function (i) { return GEAR[i].e; }).join(" ")));
    g.append(el("div", "", T("bonus") + ": +" + st.gear.length * 10 + "% · " + T("kills") + ": " + st.kills + " · " + T("coins") + ": " + balance()));
    c.append(g);
    var gb = el("button", "btn", "🎒 " + T("gearBtn")); gb.type = "button"; gb.style.marginTop = "8px"; gb.addEventListener("click", openGear);
    var row = el("div", ""); row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px";
    gb.style.marginTop = "0"; row.append(gb);
    [["sfx", snd.sfx ? "🔊" : "🔇"], ["mus", snd.mus ? "🎵" : "🎶"]].forEach(function (x) {
      var b2 = el("button", "btn", x[1] + " " + T(x[0])); b2.type = "button"; b2.setAttribute("aria-pressed", snd[x[0]] ? "true" : "false");
      if (!snd[x[0]]) b2.style.opacity = ".6";
      b2.addEventListener("click", function () { toggleSnd(x[0]); }); row.append(b2);
    });
    c.append(row);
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
      if (spOn()) { spResume(); if (!spTimer) spPlay(spAnim, null); }
    } catch (e) {}
  }

  // ---------- شاشة المعدات والمتجر ----------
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
      var keepOpener = ev && ev.currentTarget ? ev.currentTarget : opener, scrollTop = 0;
      var prev = document.getElementById("battle-gear");
      if (prev && prev.firstChild) scrollTop = prev.firstChild.scrollTop || 0;
      closeGear();
      opener = keepOpener;
      var rtl = lang() === "ar";
      var ov = el("div"); ov.id = "battle-gear";
      ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", T("gearTitle")); ov.setAttribute("dir", rtl ? "rtl" : "ltr");
      ov.style.cssText = "position:fixed;inset:0;z-index:99998;background:rgba(0,12,40,.72);display:flex;align-items:center;justify-content:center;padding:16px;";
      ov.addEventListener("click", function (e) { if (e.target === ov) closeGear(); });
      var box = el("div", "card");
      box.style.cssText = "width:100%;max-width:420px;max-height:85vh;overflow:auto;padding:18px;";
      box.append(el("h2", "", "🎒 " + T("gearTitle")));
      box.append(el("div", "bt-meta", T("total") + ": +" + st.gear.length * 10 + "% · " + T("coins") + ": " + balance()));
      GEAR.forEach(function (g, i) {
        var has = st.gear.indexOf(i) >= 0;
        var row = el("div", "bt-row"); row.style.cssText = "margin:12px 0;" + (has ? "" : "opacity:.55;");
        var ic = el("div", "", has ? g.e : "🔒"); ic.style.fontSize = "34px"; row.append(ic);
        var side = el("div"); side.style.flex = "1";
        side.append(el("b", "", name(g)));
        side.append(el("div", "bt-meta", (g["d" + lang().charAt(0)] || g.de)));
        side.append(el("div", "bt-meta", has ? "✅ " + T("owned") + " · " + T("effect") : T("need", { n: Math.max(1, i + 1 - st.kills) })));
        row.append(side); box.append(row);
      });
      box.append(el("h3", "", "🛒 " + T("shop")));
      CAT.forEach(function (cat) {
        box.append(el("h4", "", T("cat_" + cat)));
        SHOP[cat].forEach(function (it) {
          var owned = it.p === 0 || st.own.indexOf(it.id) >= 0, active = st.sel[cat] === it.id;
          var row = el("div", "bt-row"); row.style.cssText = "margin:8px 0;";
          if (cat === "a") { var sw = el("div"); sw.style.cssText = "width:34px;height:34px;border-radius:8px;flex:none;background:" + it.bg + ";"; row.append(sw); }
          var side = el("div"); side.style.flex = "1";
          side.append(el("b", "", name(it)));
          side.append(el("div", "bt-meta", owned ? "✅ " + T("owned") : T("cost", { p: it.p })));
          row.append(side);
          var b = el("button", "btn" + (active ? "" : " fill"), active ? T("used") : owned ? T("use") : T("buy")); b.type = "button";
          if (active) b.disabled = true;
          b.addEventListener("click", function () {
            if (owned) { use(it.id); }
            else if (buy(it.id)) { try { toast(T("bought", { n: name(it) })); } catch (e) {} }
            else { try { toast(T("notEnough")); } catch (e) {} return; }
            mount(false); openGear();
          });
          row.append(b); box.append(row);
        });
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
      if (scrollTop) box.scrollTop = scrollTop; else { try { cl.focus(); } catch (e) {} }
    } catch (e) { console.warn("[battle]", e); }
  }
  // يستبدل الحالة (تستعمله المزامنة) بعد التحقق من الشكل
  function replace(x) {
    var n = norm(x);
    if (!n) return false;
    st = n; save(st); mount(false); return true;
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
          mount(true); lastAct = Date.now();
          floatText("-" + ev[0].dmg, "bt-dmg", "46%", "28%");
          if (win.length) { setPose("jump", 1400, "bt-hop"); sparks(); sfx("hit", 120); sfx("win", 520); } else { setPose("strike", 650, "bt-lunge"); if (!spOn()) { sfx("swing"); sfx("hit", 300); } }
          setMood(win.length ? 1 : 2, win.length ? 3000 : 700);
          if (checkGoal()) celebrate(win.length ? 1600 : 700);
        }
      } catch (e) { console.warn("[battle]", e); }
      return gain;
    };
  }
  var origRender = window.render;
  if (typeof origRender === "function") {
    window.render = function () { var r = origRender.apply(this, arguments); mount(false); return r; };
  }
  window.addEventListener("load", function () { setTimeout(function () { mount(false); }, 0); setInterval(nudge, 15000); setInterval(lively, 4000); });
  window.__battle = { celebrate: celebrate, setPose: setPose, say: say, tap: onHeroTap, openGear: openGear, closeGear: closeGear, replace: replace, applyHit: applyHit, buy: buy, use: use, balance: balance, state: function () { return st; }, reset: function () { st = fresh(); save(st); mount(false); }, maxHp: maxHp, norm: norm };
})();
