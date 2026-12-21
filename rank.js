// لوحة أبرز الباحثين والمساهمين + معرّف الباحث ID. يُحمَّل بعد discover.js.
const LVCODE = ["l1", "l2", "l3", "m1", "m2", "phd"];
const RGRP = [
  ["all", { ar: "الكل", en: "All", fr: "Tous" }],
  ["l", { ar: "ليسانس", en: "Licence", fr: "Licence" }],
  ["m", { ar: "ماستر", en: "Master", fr: "Master" }],
  ["d", { ar: "دكتوراه", en: "Doctorate", fr: "Doctorat" }]
];
const grpOfCol = (c) => (c <= 2 ? "l" : c <= 4 ? "m" : "d");

function rTr(ar, en, fr) {
  return S.lang === "ar" ? ar : S.lang === "fr" ? (fr || en) : en;
}

function academicStanding(score) {
  const s = Math.max(0, Number(score) || 0);
  if (s >= 1500) {
    return {
      label: rTr("مرجع أكاديمي", "Academic Fellow", "Référent académique"),
      pct: 100
    };
  }
  if (s >= 500) {
    return {
      label: rTr("باحث متميز", "Distinguished Scholar", "Chercheur distingué"),
      pct: Math.min(100, Math.max(18, Math.round(((s - 500) / 1000) * 100)))
    };
  }
  if (s >= 100) {
    return {
      label: rTr("باحث نشط", "Active Researcher", "Chercheur actif"),
      pct: Math.min(100, Math.max(15, Math.round(((s - 100) / 400) * 100)))
    };
  }
  return {
    label: rTr("باحث ناشئ", "Emerging Researcher", "Chercheur émergent"),
    pct: Math.min(100, Math.max(8, Math.round((s / 100) * 100)))
  };
}

let _ls = "";
let _busy = false;
async function syncProf() {
  if (!SC.user || !SC.sb || _busy) return;
  _busy = true;
  try {
    const q = LS.get("7s_pend", {});
    const keys = Object.keys(q).filter((k) => q[k] > 0);
    if (keys.length) {
      const r = await SC.sb.rpc("report_acts", { acts: q });
      if (!r.error) {
        const cur = LS.get("7s_pend", {});
        keys.forEach((k) => {
          cur[k] = Math.max(0, (cur[k] || 0) - q[k]);
        });
        LS.set("7s_pend", cur);
        if (SC.me && typeof r.data === "number") SC.me.points = r.data;
      }
    }
    const nm = (S.prof && S.prof.name) || "";
    const init = nm.trim() ? nm.trim().charAt(0).toUpperCase() : "7";
    if (init !== _ls) {
      const r = await SC.sb.rpc("sync_emoji", { emo: init });
      if (!r.error) _ls = init;
    }
  } catch (_) {}
  finally {
    _busy = false;
  }
}

async function lvPick(k) {
  const lbl = typeof window.academicLevelLabel === "function" ? window.academicLevelLabel(k) : (LVCODE[k] || "L1");
  if (!SC.user || !SC.sb) {
    S.prof.col = k;
    persist();
    toast(rTr("تم تحديث المستوى الأكاديمي ✓", "Academic level updated ✓", "Niveau mis à jour ✓"));
    render();
    return;
  }
  if (k === myCol() && SC.me && SC.me.level_set) return;
  const code = LVCODE[k] || "l1";
  let r = await SC.sb.rpc("request_level", { lvl: code, note: null, verify: false });
  if (r.error) return toast(r.error.message);
  if (
    r.data === "declared" &&
    confirm(
      rTr(
        "تم تعيين مستواك «" + lbl + "» (غير موثّق). هل تريد طلب توثيقه (✓) من المشرف؟",
        "Your level is set to \"" + lbl + "\". Request verification from an admin?",
        "Niveau défini sur « " + lbl + " ». Demander la vérification ?"
      )
    )
  ) {
    const n = prompt(
      rTr(
        "أضف ما يساعد المشرف على التحقق (الجامعة، رقم الطالب، رابط ملفك الأكاديمي):",
        "Add verification details (university, student ID, academic link):",
        "Ajoutez des détails pour la vérification (université, lien) :"
      ),
      ""
    );
    if (n !== null) {
      r = await SC.sb.rpc("request_level", { lvl: code, note: n.slice(0, 300), verify: true });
      if (r.error) return toast(r.error.message);
    }
  }
  try {
    const pr = await SC.sb.from("profiles").select("id,academic_level,level_set,level_verified,hide_rank,points,name,username,university,verified,avatar_url").eq("id", SC.user.id).maybeSingle();
    if (pr.data) SC.me = pr.data;
  } catch (_) {}
  toast(
    r.data === "verified"
      ? rTr("تم اعتماد المستوى ✓", "Level verified ✓", "Niveau vérifié ✓")
      : r.data === "pending"
      ? rTr("أُرسل طلب التوثيق للمشرف", "Verification request sent", "Demande envoyée")
      : rTr("تم تعيين مستواك ✓", "Level updated ✓", "Niveau mis à jour ✓")
  );
  render();
}

function askLevel() {
  if (!SC.user || !SC.me || SC.me.level_set || document.querySelector(".lvask")) return;
  try {
    if (Date.now() - (+localStorage.getItem("7s_lvskip") || 0) < 6048e5) return;
    localStorage.setItem("7s_lvskip", String(Date.now()));
  } catch (e) {}
  const levels = Array.isArray(window.ACADEMIC_LEVELS_MAP)
    ? window.ACADEMIC_LEVELS_MAP
    : LVCODE.map((code) => ({ code, ar: code.toUpperCase(), en: code.toUpperCase(), fr: code.toUpperCase() }));
  const m = modal(
    h("h3", {}, ic("cap"), rTr("ما مستواك الأكاديمي؟", "What is your academic level?", "Quel est votre niveau académique ?")),
    h(
      "div",
      { class: "meta" },
      rTr(
        "اختياري: اختر مستواك الحالي، أو تخطَّ الآن وغيّره في أي وقت من إعدادات حسابك.",
        "Optional: choose your current level now, or update it anytime in Account Settings.",
        "Optionnel : choisissez votre niveau actuel ou modifiez-le plus tard."
      )
    ),
    h(
      "div",
      { class: "btns", style: "justify-content:center;margin:12px 0;gap:8px;flex-wrap:wrap" },
      levels.map((item, k) =>
        h(
          "button",
          {
            class: "btn",
            type: "button",
            style: "min-height:44px;font-weight:700",
            onclick: async () => {
              m.remove();
              await lvPick(k);
            }
          },
          item[S.lang] || item.ar || item.en
        )
      )
    ),
    h("button", { class: "btn", type: "button", onclick: () => m.remove() }, rTr("لاحقًا — ليس الآن", "Later", "Plus tard"))
  );
  m.classList.add("lvask");
}

{
  const _su = setUser;
  setUser = async function (ss) {
    await _su(ss);
    syncProf();
    setTimeout(askLevel, 800);
  };
}
setInterval(syncProf, 60000);

function copyUid(id) {
  const s = String(id);
  (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(
    () => toast(rTr("تم نسخ المعرّف ✓", "ID copied ✓", "ID copié ✓")),
    () => prompt("ID", s)
  );
}
const uidChip = (id) =>
  id ? h("div", { class: "uidc", onclick: () => copyUid(id) }, "ID: " + id + " ", ic("clipboard", { s: 13 })) : null;

async function rankView(v) {
  if (!SC.rg) SC.rg = "all";
  await syncProf();
  if (SC.user && SC.sb) {
    try {
      const pr = await SC.sb.from("profiles").select("id,academic_level,level_set,level_verified,hide_rank,points,name,username,university,verified,avatar_url").eq("id", SC.user.id).maybeSingle();
      if (pr.data) SC.me = pr.data;
    } catch (_) {}
  }

  v.append(
    h(
      "div",
      { class: "card lb-head" },
      h("h3", {}, ic("award"), rTr("أبرز الباحثين والمساهمين", "Top Researchers & Contributors", "Chercheurs les plus actifs")),
      h(
        "div",
        { class: "meta" },
        rTr(
          "ترتيب الباحثين حسب نقاط التأثير الأكاديمي (المراجعات العلمية، المساهمات، والاختبارات).",
          "Ranked by Research Impact Score from scholarly reviews, contributions, and study streaks.",
          "Classement selon le score d'impact académique (révisions, contributions et régularité)."
        )
      ),
      h(
        "div",
        { class: "chips", style: "padding:2px 0 0" },
        RGRP.map(([k, labels]) =>
          h(
            "button",
            {
              class: "chip" + (SC.rg === k ? " on" : ""),
              type: "button",
              onclick: () => {
                SC.rg = k;
                render();
              }
            },
            labels[S.lang] || labels.ar
          )
        )
      )
    )
  );

  const infSpot=h("div",{});
  v.append(infSpot);
  if(window.Net){
   Net.apiGet("/api/community/influencers?limit=6").then(res=>{
    if(S.tab!=="com"||(SC.view!=="rank"&&SC.netMode!=="rank"))return;
    const infs=Array.isArray(res&&res.influencers)?res.influencers:[];
    if(!infs.length)return;
    infSpot.replaceChildren(
     h("section",{class:"influencer-rail","aria-label":rTr("الطلبة المؤثرون والمبادرون","Influential & Initiative Students","Étudiants influents")},
      h("div",{class:"influencer-head"},
       h("b",{},ic("award",{s:16,cls:"gold"})," ",rTr("الطلبة المؤثرون والمبادرون","Influential & Initiative Students","Étudiants influents"))
      ),
      h("div",{class:"influencer-track"},
       infs.map(inf=>h("button",{
        class:"influencer-card",
        type:"button",
        onclick:()=>openProf(inf.id)
       },
        h("div",{class:"inf-av"},
         inf.avatarUrl?h("img",{src:inf.avatarUrl,alt:inf.name}):String(inf.name||inf.handle||"7").slice(0,1).toUpperCase()
        ),
        h("div",{class:"inf-meta"},
         h("b",{dir:"auto"},inf.name,inf.verified?h("span",{class:"premium-badge"},ic("check",{w:2.4})):null),
         h("small",{dir:"auto"},[inf.university,inf.momentsCount?rTr(inf.momentsCount+" لحظة",inf.momentsCount+" moments",inf.momentsCount+" moments"):""].filter(Boolean).join(" · ")||("@"+(inf.handle||"scholar"))),
         h("span",{class:"inf-score"},rTr("تأثير "+inf.impactScore+" · 👁 "+inf.totalViews,"Impact "+inf.impactScore+" · 👁 "+inf.totalViews,"Impact "+inf.impactScore))
        )
       ))
      )
     )
    );
   }).catch(()=>{});
  }

  const listBox = h(
    "div",
    { class: "lb-list" },
    typeof window.skCards === "function"
      ? window.skCards(4, "row")
      : h("div", { class: "card meta", style: "text-align:center;padding:18px" }, ic("hourglass"), " ", rTr("جارٍ تحميل التصنيف…", "Loading leaderboard…", "Chargement…"))
  );
  v.append(listBox);

  const localHide = (() => {
    try {
      return localStorage.getItem("7s_hide_rank") === "1";
    } catch (_) {
      return false;
    }
  })();
  const hid = !!(localHide || (SC.me && SC.me.hide_rank));
  const myPeerId = window.Net ? Net.ensurePeerId() : (SC.user && SC.user.id) || "local-me";

  let rows = [];
  // 1. Try Supabase leaderboard if active
  if (SC.sb) {
    try {
      const grpArg = SC.rg === "all" ? grpOfCol(myCol()) : SC.rg;
      const r = await SC.sb.rpc("leaderboard", { grp: grpArg });
      if (!r.error && Array.isArray(r.data)) {
        rows = r.data
          .filter((p) => p && !SC.blocked.has(p.id) && !p.hide_rank)
          .map((p) => ({
            id: p.id,
            name: p.name || p.username || rTr("باحث", "Researcher", "Chercheur"),
            username: p.username || "",
            university: p.university || "",
            field: p.field || "",
            academic_level: p.academic_level || "l1",
            verified: !!(p.verified || p.level_verified),
            avatar_url: p.avatar_url || "",
            points: Number(p.points) || 0,
            isMe: !!(SC.user && SC.user.id === p.id)
          }));
      }
    } catch (_) {}
  }

  // 2. Merge or fallback with /api/directory + local user profile
  const existingIds = new Set(rows.map((r) => r.id));
  if (window.Net) {
    try {
      const dirData = await Net.apiGet("/api/directory");
      const dirRows = Array.isArray(dirData && dirData.profiles) ? dirData.profiles : [];
      dirRows.forEach((p) => {
        if (!p || !p.id || existingIds.has(p.id) || SC.blocked.has(p.id)) return;
        const lv = p.level || p.academic_level || "l1";
        if (SC.rg !== "all") {
          const ci = Math.max(0, LVCODE.indexOf(lv));
          if (grpOfCol(ci) !== SC.rg) return;
        }
        const isMe = p.id === myPeerId || (SC.user && p.id === SC.user.id);
        if (isMe && hid) return;
        existingIds.add(p.id);
        rows.push({
          id: p.id,
          name: p.name || p.username || rTr("باحث", "Researcher", "Chercheur"),
          username: p.username || "",
          university: p.university || "",
          field: p.field ? Net.discLabel(p.field) : "",
          academic_level: lv,
          verified: !!p.verified,
          avatar_url: p.avatar && /^https?:|^data:image\//i.test(p.avatar) ? p.avatar : "",
          points: isMe ? Math.max(Number(p.points) || 0, typeof G !== "undefined" ? Number(G.pts) || 0 : 0) : Number(p.points) || 0,
          isMe
        });
      });
    } catch (_) {}
  }

  // 3. Ensure signed-in or local researcher appears unless hidden
  if (!hid && !rows.some((r) => r.isMe)) {
    const meNet = window.Net && typeof Net.myIdentity === "function" ? Net.myIdentity() : null;
    const myLvl = (SC.me && SC.me.academic_level) || (meNet && meNet.level) || LVCODE[myCol()] || "l1";
    const myGrp = grpOfCol(Math.max(0, LVCODE.indexOf(myLvl)));
    if (SC.rg === "all" || SC.rg === myGrp) {
      const myPts = Math.max(
        SC.me ? Number(SC.me.points) || 0 : 0,
        typeof G !== "undefined" ? Number(G.pts) || 0 : 0
      );
      rows.push({
        id: (SC.user && SC.user.id) || myPeerId,
        name: (SC.me && SC.me.name) || (S.prof && S.prof.name) || (meNet && meNet.name) || rTr("حسابي الأكاديمي", "My Scholar Profile", "Mon profil"),
        username: (SC.me && SC.me.username) || (meNet && meNet.username) || "",
        university: (SC.me && SC.me.university) || (S.prof && S.prof.university) || (meNet && meNet.university) || "",
        field: (S.prof && S.prof.field) || (meNet && meNet.field ? Net.discLabel(meNet.field) : ""),
        academic_level: myLvl,
        verified: !!(SC.me && (SC.me.verified || SC.me.level_verified)),
        avatar_url: (SC.me && SC.me.avatar_url) || "",
        points: myPts,
        isMe: true
      });
    }
  }

  rows.sort((a, b) => b.points - a.points);

  if (!rows.length) {
    listBox.replaceChildren(
      h(
        "div",
        { class: "card meta", style: "text-align:center;padding:22px" },
        ic("sparkles"),
        " ",
        rTr("لا يوجد باحثون في هذه الفئة حاليًا. ابدأ مراجعة بطاقاتك لتتصدر القائمة!", "No researchers in this category yet. Start reviewing to lead the board!", "Aucun chercheur dans cette catégorie.")
      )
    );
  } else {
    listBox.replaceChildren(
      ...rows.map((p, idx) => {
        const rank = idx + 1;
        const st = academicStanding(p.points);
        const lvLabel =
          typeof window.academicLevelLabel === "function" ? window.academicLevelLabel(p.academic_level) : "";
        const subMeta = [p.university, p.field || lvLabel].filter(Boolean).join(" · ");
        const initial = String(p.name || p.username || "7").trim().charAt(0).toUpperCase();
        const cardCls =
          "lb-card stagger-in" +
          (rank === 1 ? " top1" : rank === 2 ? " top2" : rank === 3 ? " top3" : "") +
          (p.isMe ? " me" : "");
        const avEl = p.avatar_url
          ? h("div", { class: "lb-av" }, h("img", { src: p.avatar_url, alt: p.name }))
          : h("div", { class: "lb-av" }, initial);
        const scoreNumEl = h("span", {}, String(p.points));
        const barFill = h("i", { style: "width:0%" });
        requestAnimationFrame(() => {
          barFill.style.width = st.pct + "%";
          if (typeof window.animateCounter === "function") {
            window.animateCounter(scoreNumEl, p.points);
          }
        });

        return h(
          "div",
          {
            class: cardCls,
            style: "--st-i:" + Math.min(idx, 8),
            role: "button",
            tabindex: "0",
            onclick: () => openProf(p.isMe ? (SC.user && SC.user.id) || myPeerId : p.id),
            onkeydown: (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openProf(p.isMe ? (SC.user && SC.user.id) || myPeerId : p.id);
              }
            }
          },
          h("div", { class: "lb-rank" }, "#" + rank),
          avEl,
          h(
            "div",
            { class: "lb-main" },
            h(
              "div",
              { class: "lb-name-row" },
              h("span", { class: "lb-name", dir: "auto" }, p.name),
              p.verified ? h("span", { class: "lb-verified", title: rTr("باحث موثّق", "Verified Researcher", "Chercheur vérifié") }, ic("check")) : null
            ),
            subMeta ? h("div", { class: "lb-meta", dir: "auto" }, subMeta) : null,
            h("span", { class: "lb-standing" }, st.label)
          ),
          h(
            "div",
            { class: "lb-score-col" },
            h("div", { class: "lb-score" }, ic("star", { fill: true }), scoreNumEl, " ", h("span", { style: "font-size:11px;font-weight:700;opacity:.8" }, rTr("نقطة", "pts", "pts"))),
            h("div", { class: "lb-prog", title: st.pct + "%" }, barFill)
          )
        );
      })
    );
  }

  const myIndex = rows.findIndex((r) => r.isMe);
  v.append(
    h(
      "div",
      { class: "card", style: "text-align:center;margin-top:8px" },
      h(
        "div",
        { class: "meta", style: "margin-bottom:8px" },
        hid
          ? [ic("eye-off", { s: 14 }), " ", rTr("ترتيبك مخفي عن لوحة الباحثين وفق إعدادات الخصوصية.", "Your rank is hidden from the leaderboard.", "Votre classement est masqué.")]
          : myIndex >= 0
          ? rTr(
              "ترتيبك الحالي: #" + (myIndex + 1) + " من أصل " + rows.length + " باحث — " + academicStanding(rows[myIndex].points).label,
              "Your rank: #" + (myIndex + 1) + " of " + rows.length + " — " + academicStanding(rows[myIndex].points).label,
              "Votre rang : #" + (myIndex + 1) + " sur " + rows.length
            )
          : rTr("أضف مراجعات أو تحدّيات لرفع نقاط التأثير الأكاديمي الخاصة بك.", "Complete reviews to boost your Research Impact Score.", "Complétez des révisions pour augmenter votre score.")
      ),
      h(
        "button",
        {
          class: "btn",
          type: "button",
          onclick: async () => {
            const nv = !hid;
            try {
              localStorage.setItem("7s_hide_rank", nv ? "1" : "0");
            } catch (_) {}
            if (SC.user && SC.sb) {
              const r = await SC.sb.from("profiles").update({ hide_rank: nv }).eq("id", SC.user.id);
              if (r.error) return toast(r.error.message);
              if (SC.me) SC.me.hide_rank = nv;
            }
            render();
          }
        },
        hid ? ic("eye", { s: 15 }) : ic("eye-off", { s: 15 }),
        " ",
        hid ? rTr("إظهار ترتيبي في اللوحة", "Show my rank", "Afficher mon rang") : rTr("إخفاء ترتيبي للخصوصية", "Hide my rank", "Masquer mon rang")
      )
    )
  );
}

async function lvReqs(box) {
  if (!SC.sb) return;
  const r = await SC.sb.rpc("admin_level_requests");
  if (r.error) return box.append(h("div", { class: "card" }, ic("alert"), r.error.message));
  if (!r.data.length) return box.append(h("div", { class: "meta", style: "text-align:center;padding:12px" }, "لا طلبات توثيق"));
  r.data.forEach((q) => {
    const lvlLabel = typeof window.academicLevelLabel === "function" ? window.academicLevelLabel(q.level) : q.level;
    box.append(
      h(
        "div",
        { class: "card" },
        h("div", { dir: "auto" }, h("b", {}, (q.name || q.username) + " "), h("span", { class: "meta" }, "@" + q.username)),
        h("div", {}, "المستوى المطلوب: " + lvlLabel),
        h("div", { class: "meta", dir: "ltr" }, "نطاق البريد: " + (q.dom || "—")),
        q.note ? h("div", { class: "meta", dir: "auto" }, ic("pencil", { s: 13 }), q.note) : null,
        h(
          "div",
          { class: "btns" },
          h("button", { class: "btn", onclick: () => openProf(q.uid) }, "الملف"),
          h(
            "button",
            {
              class: "btn",
              onclick: async () => {
                const x = await SC.sb.rpc("admin_level", { req: q.rid, approve: true });
                if (x.error) return toast(x.error.message);
                toast("اعتُمد ✓");
                render();
              }
            },
            "اعتماد"
          ),
          h(
            "button",
            {
              class: "btn danger",
              onclick: async () => {
                const x = await SC.sb.rpc("admin_level", { req: q.rid, approve: false });
                if (x.error) return toast(x.error.message);
                toast("رُفض");
                render();
              }
            },
            "رفض"
          )
        )
      )
    );
  });
}

{
  const _av = adminView;
  adminView = async function (v) {
    if (!window.__7SALAH_IS_ADMIN__) return _av(v);
    const lb = h("div", {});
    v.append(h("div", { class: "card" }, h("h3", {}, ic("cap"), "طلبات توثيق المستوى")), lb);
    await lvReqs(lb);
    return _av(v);
  };
}
