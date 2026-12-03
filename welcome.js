// welcome.js — شاشة «ما جامعتك؟» عند أول دخول (على طريقة Gizmo): تعرض الجامعات مع عدد الأعضاء، وبنقرة تنضم.
// تعتمد على جدول institutions ودالتي list_institutions و join_institution الموجودة في Supabase. يُحمَّل بعد rank.js.
(function () {
  "use strict";
  var SKIP = "7s_uniskip", DONE = "7s_unidone";
  function tr(a, e, f) { return S.lang === "ar" ? a : S.lang === "fr" ? (f || e) : e; }
  function arPart(n) { return String(n || "").split(" — ")[0]; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  async function alreadyMember() {
    var r = await SC.sb.from("institution_members").select("inst_id").eq("user_id", SC.user.id).limit(1);
    if (r.error) return true; // الجدول غير جاهز: لا نزعج المستخدم
    return (r.data || []).length > 0;
  }

  function open() {
    if (document.querySelector(".uniask")) return;
    var list = h("div", { style: "max-height:46vh;overflow:auto;margin:8px 0" });
    var qi = h("input", { class: "cin", placeholder: tr("ابحث عن جامعتك أو مدينتك", "Search your university or city", "Cherchez votre université"), enterkeyhint: "search" });
    var m = modal(
      h("h3", {}, ic("building"), tr("ما جامعتك؟", "Which university?", "Quelle université ?")),
      h("div", { class: "meta" }, tr("اختر جامعتك لتجد زملاءك وتتنافس معهم. يمكنك تغييرها لاحقاً من «المجتمع».", "Pick your university to find classmates and compete with them. You can change it later.", "Choisissez votre université pour retrouver vos camarades.")),
      qi, list,
      h("div", { class: "acts" },
        h("button", { class: "btn", type: "button", onclick: function () { lsSet(SKIP, String(Date.now())); m.remove(); } }, tr("لاحقاً", "Later", "Plus tard"))));
    m.classList.add("uniask");

    var timer = null;
    async function load() {
      list.replaceChildren(h("div", { class: "meta", style: "text-align:center;padding:12px" }, ic("hourglass")));
      var q = (qi.value || "").replace(/[,()%*\\"]/g, " ").trim().slice(0, 50);
      var r = await SC.sb.rpc("list_institutions", { q: q || null, k: "university", par: null });
      if (r.error) { list.replaceChildren(h("div", { class: "meta" }, ic("alert"), r.error.message)); return; }
      var rows = r.data || [];
      if (!rows.length) {
        list.replaceChildren(h("div", { class: "meta", style: "text-align:center;padding:12px" }, tr("لم نجد جامعتك.", "Not found.", "Introuvable.")),
          h("button", { class: "btn", type: "button", onclick: addNew }, ic("plus", { s: 15 }), tr("أضف جامعتي", "Add my university", "Ajouter")));
        return;
      }
      list.replaceChildren.apply(list, rows.map(function (i) {
        var n = +i.members || 0;
        return h("button", { type: "button", class: "card", style: "display:flex;gap:10px;align-items:center;width:100%;text-align:start;cursor:pointer;margin:6px 0",
          onclick: function () { pick(i); } },
          h("span", { style: "display:grid;place-items:center;flex:none" }, ic("building", { s: 22, cls: "gold" })),
          h("span", { style: "flex:1;min-width:0" }, h("b", { dir: "auto" }, i.name), h("div", { class: "meta" }, [i.city, n + " " + tr("طالب", "students", "étudiants")].filter(Boolean).join(" · "))),
          i.joined ? h("span", { class: "badge b" }, ic("check", { s: 13 })) : null);
      }));
    }
    async function pick(i) {
      var r = await SC.sb.rpc("join_institution", { iid: i.id });
      if (r.error) { toast(r.error.message); return; }
      lsSet(DONE, "1");
      try { if (SC.me && !SC.me.university) { var u = await SC.sb.from("profiles").update({ university: arPart(i.name).slice(0, 80) }).eq("id", SC.user.id); if (!u.error) SC.me.university = arPart(i.name); } } catch (e) {}
      var others = Math.max(0, (+i.members || 0)); // الأعضاء قبل انضمامك
      m.remove();
      toast("✅ " + tr("انضممت إلى ", "Joined ", "Rejoint ") + arPart(i.name) + (others ? " · " + others + " " + tr("زميل ينتظرك", "classmates", "camarades") : " · " + tr("أنت أول عضو!", "You are the first!", "Vous êtes le premier !")));
      try { // ننقلك مباشرة إلى صفحة جامعتك لترى زملاءك
        if (typeof openInst === "function") { S.tab = "com"; SC.view = "instp"; SC.iid = i.id; render(); window.scrollTo(0, 0); } else render();
      } catch (e) {}
    }
    async function addNew() {
      var nm = prompt(tr("اكتب اسم جامعتك:", "Your university name:", "Nom de votre université :"), "");
      nm = (nm || "").trim();
      if (nm.length < 3) return;
      var r = await SC.sb.rpc("create_institution", { k: "university", nm: nm.slice(0, 100), par: null, cty: "", web: "", abt: "" });
      if (r.error) { toast(r.error.message); return; }
      pick({ id: r.data, name: nm, members: 0 });
    }
    qi.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(load, 300); });
    qi.addEventListener("keydown", function (e) { if (e.key === "Enter") { clearTimeout(timer); load(); } });
    load();
  }

  async function maybeAsk() {
    try {
      if (!SC || !SC.user || !SC.sb || lsGet(DONE)) return;
      if (S.study || S.quiz || document.querySelector(".modal")) { setTimeout(maybeAsk, 4000); return; } // لا نقاطع شيئاً مفتوحاً
      var last = +lsGet(SKIP) || 0;
      if (Date.now() - last < 6048e5) return; // لا نسأل أكثر من مرة كل 7 أيام إن تخطّاها
      if (await alreadyMember()) { lsSet(DONE, "1"); return; }
      open();
    } catch (e) {}
  }
  var prev = setUser;
  setUser = async function (ss) { await prev(ss); setTimeout(maybeAsk, 3500); };
  window.__welcomeUni = open;
})();
