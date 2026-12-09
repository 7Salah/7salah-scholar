// 7SALAH Scholar — Complete Algerian Higher Education Institutions Directory & Integrations
(function (global) {
  "use strict";

  const LEVELS = [
    { code: "l1", ar: "ليسانس 1", en: "Licence 1", fr: "Licence 1" },
    { code: "l2", ar: "ليسانس 2", en: "Licence 2", fr: "Licence 2" },
    { code: "l3", ar: "ليسانس 3", en: "Licence 3", fr: "Licence 3" },
    { code: "m1", ar: "ماستر 1", en: "Master 1", fr: "Master 1" },
    { code: "m2", ar: "ماستر 2", en: "Master 2", fr: "Master 2" },
    { code: "phd", ar: "دكتوراه", en: "Doctorate (PhD)", fr: "Doctorat" }
  ];

  const TYPE_META = {
    university: { ar: "جامعة", en: "University", fr: "Université" },
    university_center: { ar: "مركز جامعي", en: "University Center", fr: "Centre universitaire" },
    national_higher_school: { ar: "مدرسة وطنية عليا", en: "National Higher School", fr: "École nationale supérieure" },
    higher_normal_school: { ar: "مدرسة عليا للأساتذة", en: "Higher Normal School", fr: "École normale supérieure" },
    continuing_education: { ar: "جامعة التكوين المتواصل", en: "Continuing Education University", fr: "Université de la Formation Continue" }
  };

  const REGION_META = {
    center: { ar: "الوسط", en: "Centre", fr: "Centre" },
    east: { ar: "الشرق", en: "East", fr: "Est" },
    west: { ar: "الغرب", en: "West", fr: "Ouest" },
    south: { ar: "الجنوب", en: "South", fr: "Sud" }
  };

  const tr3 = (ar, en, fr) => (S.lang === "ar" ? ar : S.lang === "fr" ? (fr || en) : en);

  function instName(inst) {
    if (!inst) return "";
    return S.lang === "ar" ? (inst.nameAr || inst.nameFr) : (inst.nameFr || inst.nameAr);
  }

  function instSecondaryName(inst) {
    if (!inst) return "";
    return S.lang === "ar" ? (inst.nameFr || "") : (inst.nameAr || "");
  }

  function typeLabel(code) {
    const m = TYPE_META[code];
    return m ? (m[S.lang] || m.en) : code;
  }

  function regionLabel(code) {
    const m = REGION_META[code];
    return m ? (m[S.lang] || m.en) : code;
  }

  function wilayaLabel(inst) {
    if (!inst) return "";
    return S.lang === "ar" ? (inst.wilayaAr || inst.wilayaFr) : (inst.wilayaFr || inst.wilayaAr);
  }

  function levelLabel(code) {
    const m = LEVELS.find((x) => x.code === code);
    return m ? (m[S.lang] || m.en) : code;
  }

  function normClient(s) {
    return String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/[ىئ]/g, "ي")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function resolveMediaSrc(p) {
    if (!p) return "";
    if (/^https?:\/\//i.test(p)) return p;
    const clean = p.replace(/^\/+/, "");
    if (clean.startsWith("institution-media/") || clean.startsWith("campus-covers/")) {
      return clean;
    }
    if (p.startsWith("/")) return p;
    return "/" + clean;
  }

  function defaultCampusCoverFor(inst) {
    if (!inst) return "campus-covers/oran-mediterranean.jpg";
    const t = inst.institutionType || "";
    if (t === "national_higher_school") return "campus-covers/oran-polytech-campus.jpg";
    if (t === "higher_normal_school") return "campus-covers/oxford-heritage.jpg";
    if (inst.region === "east") return "campus-covers/biomed-research.jpg";
    if (inst.region === "west") return "campus-covers/oran-belgaid-campus.jpg";
    if (inst.region === "south") return "campus-covers/oran-mediterranean.jpg";
    return "campus-covers/polytech-lab.jpg";
  }

  function resolveInstCoords(item, isGlobal) {
    if (!item) return null;
    const table = !isGlobal && global.SA_UNIV_ENRICHMENTS && global.SA_UNIV_ENRICHMENTS[item.slug];
    if (Array.isArray(item.coords) && item.coords.length === 2) {
      return { lat: Number(item.coords[0]), lng: Number(item.coords[1]), isExact: true };
    }
    if (table && Array.isArray(table.coords) && table.coords.length === 2) {
      return { lat: Number(table.coords[0]), lng: Number(table.coords[1]), isExact: true };
    }
    const wCoords = !isGlobal && global.SA_WILAYA_COORDS && global.SA_WILAYA_COORDS[String(item.wilayaCode || "").padStart(2, "0")];
    if (Array.isArray(wCoords) && wCoords.length === 2) {
      return { lat: Number(wCoords[0]), lng: Number(wCoords[1]), isExact: false };
    }
    return { lat: 36.7538, lng: 3.0588, isExact: false };
  }

  function resolveInstLocation(item, isGlobal) {
    if (!item) return { label: "", coords: null, mapQuery: "", mapUrl: "" };
    const table = !isGlobal && global.SA_UNIV_ENRICHMENTS && global.SA_UNIV_ENRICHMENTS[item.slug];
    const coords = resolveInstCoords(item, isGlobal);
    let campus = "";
    let city = "";
    if (isGlobal) {
      campus = S.lang === "ar" ? (item.campusAr || item.cityAr) : S.lang === "fr" ? (item.campusFr || item.cityFr) : (item.campusEn || item.cityEn);
      city = S.lang === "ar" ? (item.cityAr + "، " + item.countryAr) : S.lang === "fr" ? (item.cityFr + ", " + item.countryFr) : (item.cityEn + ", " + item.countryEn);
    } else {
      campus = table
        ? (S.lang === "ar" ? table.campusAr : S.lang === "fr" ? table.campusFr : table.campusEn)
        : (S.lang === "ar" ? (item.communeAr || item.cityAr || "") : (item.communeFr || item.cityFr || ""));
      city = wilayaLabel(item) + (item.wilayaCode ? " (" + item.wilayaCode + ")" : "");
    }
    const label = campus && city && !normClient(campus).includes(normClient(wilayaLabel(item) || item.cityEn || ""))
      ? campus + " · " + city
      : (campus || city);
    const mapQuery = (table && table.mapQuery)
      || item.mapQuery
      || (isGlobal
        ? [item.nameEn, item.cityEn, item.countryEn].filter(Boolean).join(", ")
        : [item.nameFr || item.nameAr, item.cityFr || item.wilayaFr || "", "Algeria"].filter(Boolean).join(", "));
    const mapDest = coords && coords.isExact ? (coords.lat.toFixed(5) + "," + coords.lng.toFixed(5)) : mapQuery;
    const mapUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(mapDest);
    return { label, campus, city, coords, mapQuery, mapUrl };
  }

  function resolveInstSocials(item, isGlobal) {
    if (!item) return {};
    const table = !isGlobal && global.SA_UNIV_ENRICHMENTS && global.SA_UNIV_ENRICHMENTS[item.slug];
    const srcSocial = item.social || (table && table.social) || {};
    const searchName = encodeURIComponent(
      isGlobal
        ? (item.nameEn || item.nameAr || item.shortName || "")
        : (item.nameFr || item.nameAr || item.shortName || "")
    );
    return {
      website: item.officialWebsite || "",
      facebook: srcSocial.facebook || ("https://www.facebook.com/search/pages/?q=" + searchName),
      linkedin: srcSocial.linkedin || ("https://www.linkedin.com/search/results/schools/?keywords=" + searchName),
      x: srcSocial.x || ("https://x.com/search?q=" + searchName),
      youtube: srcSocial.youtube || ("https://www.youtube.com/results?search_query=" + searchName)
    };
  }

  function calcDistanceKm(lat1, lng1, lat2, lng2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
      + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function formatDistance(km) {
    if (km == null || Number.isNaN(km)) return "";
    if (km < 1) {
      const m = Math.max(10, Math.round(km * 1000));
      return m + " " + tr3("متر", "m", "m");
    }
    return km.toFixed(km < 20 ? 1 : 0) + " " + tr3("كم", "km", "km");
  }

  function buildLocationLine(item, isGlobal) {
    const loc = resolveInstLocation(item, isGlobal);
    const coordStr = loc.coords
      ? (loc.coords.lat.toFixed(3) + "°, " + loc.coords.lng.toFixed(3) + "°")
      : "";
    return h("div", { class: "univ-loc-line" },
      ic("pin", { s: 13 }),
      h("span", { class: "univ-loc-text", dir: "auto" }, loc.label),
      coordStr ? h("span", { class: "univ-coord-badge tabular-nums", dir: "ltr" }, coordStr) : null
    );
  }

  function buildSocialRow(item, isGlobal, labeled) {
    const s = resolveInstSocials(item, isGlobal);
    const links = [
      s.website ? { cls: "is-web", icon: "globe", label: tr3("الموقع الرسمي", "Website", "Site web"), href: s.website } : null,
      { cls: "is-fb", icon: "facebook", label: "Facebook", href: s.facebook },
      { cls: "is-li", icon: "linkedin", label: "LinkedIn", href: s.linkedin },
      { cls: "is-x", icon: "twitter-x", label: "X", href: s.x },
      { cls: "is-yt", icon: "youtube", label: "YouTube", href: s.youtube }
    ].filter(Boolean);

    return h("div", { class: "univ-social-row" + (labeled ? " is-labeled" : "") },
      links.map((lk) => h("a", {
        class: "univ-social-btn " + lk.cls,
        href: lk.href,
        target: "_blank",
        rel: "noopener noreferrer",
        title: lk.label,
        "aria-label": lk.label,
        onclick: (e) => e.stopPropagation()
      },
        ic(lk.icon, { s: labeled ? 14 : 13 }),
        labeled ? h("span", {}, lk.label) : null
      ))
    );
  }

  function openWhereIsMyUniversityModal(item, isGlobal) {
    const titleName = isGlobal ? globalInstName(item) : instName(item);
    const loc = resolveInstLocation(item, isGlobal);
    const destStr = loc.coords && loc.coords.isExact
      ? (loc.coords.lat.toFixed(6) + "," + loc.coords.lng.toFixed(6))
      : loc.mapQuery;
    if (typeof toast === "function") {
      toast(tr3("جارٍ تحديد موقع «" + titleName + "» والمسار عبر GPS…", "Locating “" + titleName + "” & GPS route…", "Localisation GPS…"), 2200);
    }

    let userCoords = null;
    let travelMode = "driving";

    const statusBox = h("div", { class: "univ-wf-status" },
      h("span", { class: "meta" }, tr3("جاري تحديد موقعك الحالي لحساب المسافة والمسار…", "Detecting your GPS location to calculate distance & route…", "Localisation GPS en cours…"))
    );
    const dirLink = h("a", {
      class: "btn fill univ-wf-go",
      href: "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destStr) + "&travelmode=driving",
      target: "_blank",
      rel: "noopener noreferrer"
    }, ic("navigation", { s: 15 }), " ", tr3("ابدأ التوجيه في خرائط Google", "Start Google Maps Directions", "Démarrer l'itinéraire Google Maps"));

    function refreshDirectionsHref() {
      let url = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destStr) + "&travelmode=" + encodeURIComponent(travelMode);
      if (userCoords) {
        url += "&origin=" + encodeURIComponent(userCoords.lat.toFixed(6) + "," + userCoords.lng.toFixed(6));
      }
      dirLink.setAttribute("href", url);
    }

    function paintStatus(kind, msg, distKm) {
      statusBox.replaceChildren(
        h("div", { class: "univ-wf-badge " + kind },
          ic(kind === "ok" ? "check-circle" : "navigation", { s: 15 }),
          h("span", { dir: "auto" }, msg)
        ),
        distKm != null ? h("div", { class: "univ-wf-metrics" },
          h("div", { class: "univ-wf-metric" },
            h("small", {}, tr3("المسافة التقريبية", "Straight-line distance", "Distance directe")),
            h("b", { class: "tabular-nums" }, formatDistance(distKm))
          ),
          h("div", { class: "univ-wf-metric" },
            h("small", {}, tr3("الوقت التقديري", "Estimated time", "Durée estimée")),
            h("b", { class: "tabular-nums" }, (() => {
              const speedKmh = travelMode === "walking" ? 4.5 : travelMode === "transit" ? 28 : 42;
              const mins = Math.max(2, Math.round((distKm / speedKmh) * 60));
              if (mins >= 60) {
                const hrs = Math.floor(mins / 60);
                const rem = mins % 60;
                return hrs + " " + tr3("سا", "h", "h") + (rem ? " " + rem + " " + tr3("د", "m", "min") : "");
              }
              return mins + " " + tr3("دقيقة", "min", "min");
            })())
          )
        ) : null
      );
    }

    function detectLocation() {
      if (!navigator.geolocation) {
        paintStatus("warn", tr3(
          "المتصفح لا يدعم تحديد الموقع التلقائي، يمكنك فتح مسار خرائط Google مباشرة.",
          "Geolocation is not supported in this browser; Google Maps route is ready below.",
          "Géolocalisation non prise en charge ; l'itinéraire Google Maps reste prêt ci-dessous."
        ), null);
        return;
      }
      paintStatus("loading", tr3("جاري التقاط إحداثيات موقعك الحالي…", "Acquiring current GPS coordinates…", "Acquisition des coordonnées GPS…"), null);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          userCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          const dist = loc.coords ? calcDistanceKm(userCoords.lat, userCoords.lng, loc.coords.lat, loc.coords.lng) : null;
          paintStatus("ok",
            tr3("تم تحديد موقعك: ", "Your location: ", "Votre position : ") + userCoords.lat.toFixed(4) + "°, " + userCoords.lng.toFixed(4) + "°",
            dist
          );
          if (typeof toast === "function") {
            toast(tr3("تم تحديد موقعك وحساب المسافة بنجاح ✓", "GPS location detected ✓", "Position GPS détectée ✓"), 2400);
          }
          refreshDirectionsHref();
        },
        () => {
          paintStatus("warn", tr3(
            "تعذّر الوصول إلى موقعك الحالي (تأكد من السماح بصلاحية الموقع). سيفتح زر التوجيه من موقعك داخل خرائط Google.",
            "Location access unavailable or denied. Google Maps will automatically use your device position when opened.",
            "Accès à la position refusé. Google Maps utilisera votre position automatiquement."
          ), null);
          refreshDirectionsHref();
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
      );
    }

    const modeBar = h("div", { class: "univ-wf-modes", role: "tablist" });
    const modes = [
      ["driving", tr3("بالسيارة", "Driving", "Voiture")],
      ["transit", tr3("نقل عمومي", "Transit", "Transport")],
      ["walking", tr3("مشياً", "Walking", "À pied")]
    ];
    function paintModes() {
      modeBar.replaceChildren(...modes.map(([k, lbl]) => h("button", {
        type: "button",
        role: "tab",
        "aria-selected": travelMode === k ? "true" : "false",
        class: "univ-type-tab" + (travelMode === k ? " on" : ""),
        onclick: () => {
          travelMode = k;
          paintModes();
          refreshDirectionsHref();
          if (userCoords && loc.coords) {
            const dist = calcDistanceKm(userCoords.lat, userCoords.lng, loc.coords.lat, loc.coords.lng);
            paintStatus("ok",
              tr3("تم تحديد موقعك: ", "Your location: ", "Votre position : ") + userCoords.lat.toFixed(4) + "°, " + userCoords.lng.toFixed(4) + "°",
              dist
            );
          }
        }
      }, lbl)));
    }
    paintModes();

    const body = h("div", { class: "univ-wayfinder-modal" },
      h("div", { class: "univ-wf-dest" },
        h("div", { class: "univ-wf-dest-title" }, ic("pin", { s: 16 }), " ", h("b", { dir: "auto" }, titleName)),
        h("div", { class: "meta", dir: "auto" }, loc.label),
        loc.coords ? h("div", { class: "univ-wf-coords tabular-nums", dir: "ltr" },
          (loc.coords.isExact ? tr3("إحداثيات الحرم الدقيقة: ", "Campus GPS: ", "GPS campus : ") : tr3("إحداثيات الولاية التقريبية: ", "Area GPS: ", "GPS région : "))
          + loc.coords.lat.toFixed(5) + ", " + loc.coords.lng.toFixed(5)
        ) : null
      ),
      statusBox,
      h("div", { class: "lbl", style: "margin:4px 0 0" }, tr3("وسيلة التنقل إلى الجامعة:", "Travel Mode:", "Mode de transport :")),
      modeBar
    );

    const m = modal(
      h("h3", {}, ic("navigation", { s: 18 }), " ", tr3("أين جامعتي؟ دليل الوصول للطالب", "Where is My University? Wayfinder", "Où est mon université ?")),
      body,
      h("div", { class: "acts" },
        dirLink,
        h("button", { class: "btn", type: "button", onclick: detectLocation }, ic("compass", { s: 14 }), " ", tr3("تحديث موقعي", "Retry GPS", "Actualiser GPS")),
        h("a", { class: "btn", href: loc.mapUrl, target: "_blank", rel: "noopener noreferrer" }, ic("map", { s: 14 }), " ", tr3("عرض الخريطة", "View Map", "Carte")),
        h("button", {
          class: "btn",
          type: "button",
          onclick: () => {
            const copyVal = titleName + " — " + loc.label + (loc.coords ? " (" + loc.coords.lat.toFixed(5) + ", " + loc.coords.lng.toFixed(5) + ")" : "");
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(copyVal).then(() => toast(tr3("تم نسخ موقع الجامعة ✓", "Location copied ✓", "Position copiée ✓"))).catch(() => {});
            }
          }
        }, ic("clipboard", { s: 14 }), " ", tr3("نسخ الموقع", "Copy", "Copier")),
        h("button", { class: "btn", type: "button", onclick: () => m.remove() }, t("close"))
      )
    );
    detectLocation();
  }

  function enrichInstStudentMeta(inst) {
    if (!inst) return {};
    const table = (global.SA_UNIV_ENRICHMENTS && global.SA_UNIV_ENRICHMENTS[inst.slug]) || null;
    const coverPath = (table && table.coverPath) || inst.coverPath || defaultCampusCoverFor(inst);
    const facNames = Array.isArray(inst.faculties) && inst.faculties.length
      ? inst.faculties.map((f) => (S.lang === "ar" ? (f.nameAr || f.nameFr) : (f.nameFr || f.nameAr))).filter(Boolean)
      : [];
    const majors = facNames.length
      ? facNames
      : (table ? (S.lang === "ar" ? table.majorsAr : S.lang === "fr" ? table.majorsFr : table.majorsEn) : []);
    const distinction = table
      ? (S.lang === "ar" ? table.distinctionAr : S.lang === "fr" ? table.distinctionFr : table.distinctionEn)
      : (S.lang === "ar" ? (inst.descriptionAr || "") : (inst.descriptionFr || ""));
    const achievements = table
      ? (S.lang === "ar" ? table.achievementsAr : S.lang === "fr" ? table.achievementsFr : table.achievementsEn)
      : "";
    const loc = resolveInstLocation(inst, false);
    return {
      isOran: String(inst.wilayaCode || "") === "31",
      coverPath,
      majors: (majors || []).slice(0, 4),
      distinction,
      achievements,
      mapUrl: loc.mapUrl,
      location: loc
    };
  }

  function sortWithOranPriority(list) {
    return (list || []).slice().sort((a, b) => {
      const aOran = String(a.wilayaCode || "") === "31" ? 1 : 0;
      const bOran = String(b.wilayaCode || "") === "31" ? 1 : 0;
      if (bOran !== aOran) return bOran - aOran;
      if (Boolean(b.isFeatured) !== Boolean(a.isFeatured)) return b.isFeatured ? 1 : -1;
      const wc = String(a.wilayaCode || "").localeCompare(String(b.wilayaCode || ""));
      if (wc !== 0) return wc;
      return String(a.nameAr || "").localeCompare(String(b.nameAr || ""), "ar");
    });
  }

  function initialsOf(inst) {
    const base = (inst.shortName || inst.nameFr || inst.nameAr || "DZ").trim();
    const words = base.replace(/[^A-Za-z0-9\u0600-\u06FF\s]/g, " ").trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2 && /^[A-Za-z]/.test(words[0])) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return base.slice(0, 3).toUpperCase();
  }

  // Shared API state (populated from /api/institutions with automatic static JSON fallback)
  const US = {
    scope: "national", // "national" | "global"
    globalCountry: "",
    globalQ: "",
    all: null,
    facets: null,
    geo: null,
    loading: false,
    error: "",
    q: "",
    type: "",
    region: "",
    wilaya: "",
    commune: "",
    featuredOnly: false,
    showFeaturedStrip: true,
    activeSlug: null,
    activeGlobalSlug: null,
    activeGlobal: null,
    profileData: null,
    profileLoading: false,
    profileTab: "overview",
    adminOpen: false,
    _staticMode: false
  };

  const JOINED_STORAGE_KEY = "7s_univ_joined";
  function readLocalJoinedSlugs() {
    try {
      const raw = JSON.parse(localStorage.getItem(JOINED_STORAGE_KEY) || "[]");
      return new Set(Array.isArray(raw) ? raw.map(String) : []);
    } catch (_) {
      return new Set();
    }
  }
  function writeLocalJoinedSlugs(set) {
    try {
      localStorage.setItem(JOINED_STORAGE_KEY, JSON.stringify(Array.from(set)));
    } catch (_) {}
  }

  async function fetchStaticGeoJson() {
    if (US.geo && Array.isArray(US.geo.wilayas) && US.geo.wilayas.length) return US.geo;
    const candidates = ["data/algerian-geo-2026.json", "/data/algerian-geo-2026.json"];
    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: "no-cache" });
        if (!res.ok) continue;
        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (ct && !ct.includes("json") && !ct.includes("text/plain")) continue;
        const data = await res.json();
        if (data && Array.isArray(data.wilayas) && data.wilayas.length) {
          US.geo = data;
          return data;
        }
      } catch (_) {}
    }
    return null;
  }

  function buildStaticDirectoryPayload(rawList, geoData) {
    const joinedSet = readLocalJoinedSlugs();
    const list = (Array.isArray(rawList) ? rawList : []).map((row, idx) => ({
      ...row,
      id: row.id != null ? row.id : idx + 1,
      memberCount: row.memberCount != null ? row.memberCount : (joinedSet.has(row.slug) ? 1 : 0),
      joined: Boolean(row.joined || joinedSet.has(row.slug) || (S.prof && S.prof.institutionSlug === row.slug))
    }));
    list.sort((a, b) => {
      const aOran = String(a.wilayaCode || "") === "31" ? 1 : 0;
      const bOran = String(b.wilayaCode || "") === "31" ? 1 : 0;
      if (bOran !== aOran) return bOran - aOran;
      if (Boolean(b.isFeatured) !== Boolean(a.isFeatured)) return b.isFeatured ? 1 : -1;
      const wc = String(a.wilayaCode || "").localeCompare(String(b.wilayaCode || ""));
      if (wc !== 0) return wc;
      return String(a.nameAr || "").localeCompare(String(b.nameAr || ""), "ar");
    });

    const byType = {
      university: 0,
      university_center: 0,
      national_higher_school: 0,
      higher_normal_school: 0,
      continuing_education: 0
    };
    const byRegion = { all: list.length, center: 0, east: 0, west: 0, south: 0 };
    const wilayaCounts = new Map();
    const fallbackWilayaMap = new Map();
    let featured = 0;
    let withMedia = 0;

    for (const row of list) {
      byType[row.institutionType] = (byType[row.institutionType] || 0) + 1;
      byRegion[row.region] = (byRegion[row.region] || 0) + 1;
      if (row.isSouth) byRegion.south += 1;
      if (row.isFeatured) featured += 1;
      if (row.coverPath || row.logoPath) withMedia += 1;
      const code = String(row.wilayaCode || "").trim();
      if (code) {
        wilayaCounts.set(code, (wilayaCounts.get(code) || 0) + 1);
        if (!fallbackWilayaMap.has(code)) {
          fallbackWilayaMap.set(code, { code, ar: row.wilayaAr || code, fr: row.wilayaFr || code, count: 0 });
        }
        fallbackWilayaMap.get(code).count += 1;
      }
    }

    const wilayas = geoData && Array.isArray(geoData.wilayas) && geoData.wilayas.length
      ? geoData.wilayas.map((w) => ({
          code: w.code,
          codeNum: w.codeNum,
          ar: w.ar,
          fr: w.fr,
          region: w.region,
          isSouth: w.isSouth,
          created: w.created,
          law: w.law,
          motherWilayaCode: w.motherWilayaCode,
          communesCount: w.communesCount,
          count: wilayaCounts.get(w.code) || 0
        }))
      : Array.from(fallbackWilayaMap.values()).sort((a, b) => a.code.localeCompare(b.code));

    return {
      institutions: list,
      counts: { byType, byRegion, featured, withMedia },
      facets: {
        total: list.length,
        totalWilayas: geoData && geoData.wilayas ? geoData.wilayas.length : wilayas.length,
        totalCommunes: geoData && geoData.communes ? geoData.communes.length : 0,
        geoMetadata: geoData ? geoData.metadata : null,
        wilayas
      }
    };
  }

  async function fetchStaticJsonDirectory() {
    const candidates = ["data/algerian-institutions.json", "/data/algerian-institutions.json"];
    const geoData = await fetchStaticGeoJson();
    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: "no-cache" });
        if (!res.ok) continue;
        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (ct && !ct.includes("json") && !ct.includes("text/plain")) continue;
        const raw = await res.json();
        if (Array.isArray(raw) && raw.length) {
          return buildStaticDirectoryPayload(raw, geoData);
        }
      } catch (_) {}
    }
    return null;
  }

  function resolveApiUrl(ep) {
    const path = String(ep || "");
    if (!path.startsWith("/")) return path;
    let base = "";
    try {
      const override = global.localStorage && global.localStorage.getItem("7s_api_base");
      if (override && /^https?:\/\//i.test(override.trim())) base = override.trim().replace(/\/+$/, "");
    } catch (_) {}
    if (!base && global.APP && typeof global.APP.apiBase === "string" && global.APP.apiBase.trim()) {
      const configured = global.APP.apiBase.trim().replace(/\/+$/, "");
      if (!global.APP.localApi || /^https?:\/\//i.test(configured)) base = configured;
    }
    return base ? base + path : path;
  }

  function canUseApi() {
    if (US._staticMode) return false;
    if (global.location && global.location.protocol === "file:") return false;
    if (global.APP && global.APP.localApi === false && !(global.APP.apiBase && global.APP.apiBase.trim())) return false;
    return true;
  }

  async function apiHeaders(withAuth) {
    const headers = { "Content-Type": "application/json", "Accept": "application/json" };
    if (withAuth && global.ScholarAuth && typeof global.ScholarAuth.getFreshIdToken === "function") {
      try {
        const tok = await global.ScholarAuth.getFreshIdToken();
        if (tok) headers["Authorization"] = "Bearer " + tok;
      } catch (_) {}
    }
    return headers;
  }

  async function fetchDirectory(force) {
    if (!force && Array.isArray(US.all) && US.all.length && US.facets && US.geo) {
      return { institutions: US.all, facets: US.facets, geo: US.geo };
    }
    US.loading = true;
    US.error = "";
    try {
      const peerId = (global.Net && Net.ensurePeerId()) || "";
      if (canUseApi()) {
        try {
          const [listRes, facetsRes, geoRes] = await Promise.all([
            fetch(resolveApiUrl("/api/institutions?memberKey=" + encodeURIComponent(peerId)), { cache: "no-store" }),
            fetch(resolveApiUrl("/api/institutions/facets"), { cache: "no-store" }),
            fetch(resolveApiUrl("/api/institutions/geo"), { cache: "no-store" })
          ]);
          const ct = (listRes.headers.get("content-type") || "").toLowerCase();
          if (listRes.ok && ct.includes("json")) {
            const listJson = await listRes.json();
            const facetsJson = facetsRes.ok && (facetsRes.headers.get("content-type") || "").toLowerCase().includes("json")
              ? await facetsRes.json()
              : null;
            const geoJson = geoRes.ok && (geoRes.headers.get("content-type") || "").toLowerCase().includes("json")
              ? await geoRes.json()
              : null;
            if (geoJson && Array.isArray(geoJson.wilayas) && geoJson.wilayas.length) {
              US.geo = geoJson;
            } else {
              await fetchStaticGeoJson();
            }
            if (Array.isArray(listJson.institutions) && listJson.institutions.length) {
              US.all = listJson.institutions;
              US.counts = listJson.counts || null;
              US.facets = facetsJson;
              return { institutions: US.all, facets: US.facets, geo: US.geo };
            }
          }
        } catch (_) {}
      }

      const fallback = await fetchStaticJsonDirectory();
      if (fallback && fallback.institutions.length) {
        US._staticMode = true;
        US.all = fallback.institutions;
        US.counts = fallback.counts;
        US.facets = fallback.facets;
        return { institutions: US.all, facets: US.facets, geo: US.geo };
      }
      throw new Error("Directory data unavailable");
    } catch (err) {
      US.error = (err && err.message) || tr3("تعذر تحميل دليل الجامعات.", "Unable to load universities directory.", "Erreur de chargement.");
      return { institutions: [], facets: null, geo: US.geo };
    } finally {
      US.loading = false;
    }
  }

  function filterLocal(list) {
    const qNorm = normClient(US.q);
    const commNorm = normClient(US.commune);
    const wilayaLookup = new Map(((US.geo && US.geo.wilayas) || []).map((w) => [w.code, w]));
    return (list || []).filter((inst) => {
      if (US.type && inst.institutionType !== US.type) return false;
      if (US.wilaya && inst.wilayaCode !== US.wilaya) return false;
      if (US.commune) {
        const matchesCode = inst.communeCode && String(inst.communeCode) === String(US.commune);
        const matchesName =
          normClient(inst.communeAr) === commNorm ||
          normClient(inst.communeFr) === commNorm ||
          normClient(inst.cityAr).includes(commNorm) ||
          normClient(inst.cityFr).includes(commNorm);
        if (!matchesCode && !matchesName) return false;
      }
      if (US.region) {
        if (US.region === "south") {
          if (!inst.isSouth) return false;
        } else if (inst.region !== US.region) {
          return false;
        }
      }
      if (US.featuredOnly && !inst.isFeatured) return false;
      if (qNorm) {
        const wMeta = wilayaLookup.get(inst.wilayaCode);
        const motherMeta = wMeta && wMeta.motherWilayaCode ? wilayaLookup.get(wMeta.motherWilayaCode) : null;
        const hay = normClient(
          [
            inst.nameAr,
            inst.nameFr,
            inst.shortName,
            inst.slug,
            inst.wilayaAr,
            inst.wilayaFr,
            inst.wilayaCode,
            inst.cityAr,
            inst.cityFr,
            inst.communeAr,
            inst.communeFr,
            inst.communeCode,
            motherMeta ? motherMeta.ar + " " + motherMeta.fr : "",
            ...(inst.faculties || []).map((f) => (f.nameAr || "") + " " + (f.nameFr || ""))
          ].join(" ")
        );
        if (!qNorm.split(" ").every((t0) => hay.includes(t0))) return false;
      }
      return true;
    });
  }

  // Reusable Logo / Crest element (with authentic image OR dignified monogram fallback — zero broken img)
  function logoNode(inst, size) {
    const px = size || 48;
    const wrap = h("div", {
      class: "univ-logo-box",
      style: "width:" + px + "px;height:" + px + "px"
    });
    const mono = h("span", { class: "univ-mono", "aria-hidden": "true" }, initialsOf(inst));
    if (inst.logoPath) {
      const img = h("img", {
        src: resolveMediaSrc(inst.logoPath),
        alt: instName(inst),
        loading: "lazy",
        referrerpolicy: "no-referrer",
        onerror: (e) => {
          e.target.remove();
          wrap.append(mono);
        }
      });
      wrap.append(img);
    } else {
      wrap.append(mono);
    }
    return wrap;
  }

  function appendArchFallback(box, titleText, codeText, shortText) {
    box.classList.add("is-fallback");
    if (box.querySelector(".univ-cover-arch")) return;
    box.append(
      h("div", { class: "univ-cover-arch" },
        h("div", { class: "univ-arch-top" },
          h("span", { class: "univ-arch-short", dir: "ltr" }, shortText || ""),
          h("span", { class: "univ-arch-code", dir: "ltr" }, codeText || "DZ")
        ),
        h("div", { class: "univ-arch-name", dir: "auto" }, titleText || "")
      )
    );
  }

  // Reusable Cover Banner (authentic campus image with tiered fallback + university name & symbol)
  function coverNode(inst, heightClass) {
    const meta = enrichInstStudentMeta(inst);
    const primaryCover = meta.coverPath || inst.coverPath || "";
    const altCover = defaultCampusCoverFor(inst);
    const box = h("div", { class: "univ-cover " + (heightClass || "") + " reg-" + (inst.region || "center") });
    if (primaryCover) {
      const img = h("img", {
        src: resolveMediaSrc(primaryCover),
        alt: instName(inst),
        loading: "lazy",
        referrerpolicy: "no-referrer",
        onerror: (e) => {
          const el = e.target;
          if (!el.dataset.fbStep && altCover && altCover !== primaryCover) {
            el.dataset.fbStep = "1";
            el.src = resolveMediaSrc(altCover);
            return;
          }
          el.remove();
          appendArchFallback(box, instName(inst), inst.wilayaCode || "DZ", inst.shortName || initialsOf(inst));
        }
      });
      box.append(img);
    } else {
      appendArchFallback(box, instName(inst), inst.wilayaCode || "DZ", inst.shortName || initialsOf(inst));
    }
    return box;
  }

  function globalCoverNode(g, heightClass) {
    const primaryCover = g.coverPath || "campus-covers/oxford-heritage.jpg";
    const fallbackCover = "campus-covers/oran-mediterranean.jpg";
    const box = h("div", { class: "univ-cover " + (heightClass || "") + " reg-center" });
    const img = h("img", {
      src: resolveMediaSrc(primaryCover),
      alt: globalInstName(g),
      loading: "lazy",
      referrerpolicy: "no-referrer",
      onerror: (e) => {
        const el = e.target;
        if (!el.dataset.fbStep && primaryCover !== fallbackCover) {
          el.dataset.fbStep = "1";
          el.src = resolveMediaSrc(fallbackCover);
          return;
        }
        el.remove();
        appendArchFallback(box, globalInstName(g), g.countryCode || "UNI", g.shortName || "GU");
      }
    });
    box.append(img);
    return box;
  }

  async function setAsMyUniversity(inst, extraOpts) {
    extraOpts = extraOpts || {};
    const nameStr = instName(inst);
    const prevName = inst.nameAr || nameStr;
    S.prof.university = prevName;
    S.prof.institutionId = inst.id;
    S.prof.institutionSlug = inst.slug;
    if (extraOpts.faculty !== undefined) S.prof.faculty = extraOpts.faculty;
    if (extraOpts.academicLevel !== undefined) S.prof.academicLevel = extraOpts.academicLevel;
    persist();

    const peerId = (global.Net && Net.ensurePeerId()) || "";
    const me = global.Net ? Net.myIdentity() : { id: peerId, name: S.prof.name || "Scholar", username: "scholar" };
    const headers = await apiHeaders(true);

    const joinedSet = readLocalJoinedSlugs();
    joinedSet.add(inst.slug);
    writeLocalJoinedSlugs(joinedSet);

    if (canUseApi()) {
      try {
        await fetch(resolveApiUrl("/api/institutions/" + encodeURIComponent(inst.slug) + "/join"), {
          method: "POST",
          headers,
          body: JSON.stringify({
            memberKey: me.id,
            memberName: me.name,
            memberHandle: me.username,
            academicLevel: extraOpts.academicLevel || S.prof.academicLevel || "",
            faculty: extraOpts.faculty || S.prof.faculty || "",
            setAsPrimary: true
          })
        });
      } catch (_) {}
    }

    const fbUser = global.ScholarAuth && global.ScholarAuth.getUser();
    if (fbUser && global.AcademicCoreInstance) {
      try {
        await global.AcademicCoreInstance.saveAcademicProfile(fbUser.uid, {
          name: S.prof.name || fbUser.displayName || "Scholar",
          field: S.prof.field || "",
          university: prevName,
          institutionId: inst.id,
          faculty: extraOpts.faculty || S.prof.faculty || "",
          academicLevel: extraOpts.academicLevel || S.prof.academicLevel || "",
          academicTitle: S.prof.academicTitle || "",
          bio: S.prof.bio || ""
        });
      } catch (_) {}
    }

    if (global.SC && SC.user && SC.sb) {
      try {
        const patch = { university: prevName };
        if (inst.supabaseId) patch.institution_id = inst.supabaseId;
        await SC.sb.from("profiles").update(patch).eq("id", SC.user.id);
        if (inst.supabaseId) {
          await SC.sb.rpc("join_institution", { iid: inst.supabaseId }).catch(() => {});
        }
      } catch (_) {}
    }

    if (global.Net && typeof Net.syncDirectory === "function") {
      Net.syncDirectory().catch(() => {});
    }

    US.all = null;
    toast(tr3("تم اعتماد «" + nameStr + "» كجامعتك ✓", "Set \"" + nameStr + "\" as your university ✓", "\"" + nameStr + "\" définie ✓"));
    render();
  }

  async function joinInstitutionSilently(inst, payload) {
    if (!inst || !inst.slug) return;
    const joinedSet = readLocalJoinedSlugs();
    joinedSet.add(inst.slug);
    writeLocalJoinedSlugs(joinedSet);
    if (!canUseApi()) return;
    try {
      const headers = await apiHeaders(true);
      await fetch(resolveApiUrl("/api/institutions/" + encodeURIComponent(inst.slug) + "/join"), {
        method: "POST",
        headers,
        body: JSON.stringify(payload || {})
      });
    } catch (_) {}
  }

  async function toggleMembership(inst) {
    const peerId = (global.Net && Net.ensurePeerId()) || "";
    const me = global.Net ? Net.myIdentity() : { id: peerId, name: S.prof.name || "Scholar", username: "scholar" };
    const headers = await apiHeaders(true);
    const isJoined = Boolean(inst.joined);
    try {
      let updatedFromServer = false;
      if (canUseApi()) {
        const url = resolveApiUrl("/api/institutions/" + encodeURIComponent(inst.slug) + "/join" + (isJoined ? "?memberKey=" + encodeURIComponent(me.id) : ""));
        const res = await fetch(url, {
          method: isJoined ? "DELETE" : "POST",
          headers,
          body: isJoined ? undefined : JSON.stringify({
            memberKey: me.id,
            memberName: me.name,
            memberHandle: me.username,
            academicLevel: S.prof.academicLevel || "",
            faculty: S.prof.faculty || "",
            setAsPrimary: !S.prof.institutionId
          })
        });
        if (res.ok) {
          const json = await res.json();
          inst.memberCount = json.memberCount != null ? json.memberCount : inst.memberCount;
          updatedFromServer = true;
        } else if (res.status === 404 || res.status === 405) {
          US._staticMode = true;
        } else {
          throw new Error("Failed");
        }
      }

      const joinedSet = readLocalJoinedSlugs();
      if (isJoined) joinedSet.delete(inst.slug);
      else joinedSet.add(inst.slug);
      writeLocalJoinedSlugs(joinedSet);

      inst.joined = !isJoined;
      if (!updatedFromServer) {
        inst.memberCount = Math.max(0, Number(inst.memberCount || 0) + (isJoined ? -1 : 1));
      }
      if (global.SC && SC.user && SC.sb && inst.supabaseId) {
        await SC.sb.rpc(isJoined ? "leave_institution" : "join_institution", { iid: inst.supabaseId }).catch(() => {});
      }
      US.all = null;
      toast(isJoined
        ? tr3("تمت مغادرة صفحة المؤسسة.", "Left institution.", "Vous avez quitté l'établissement.")
        : tr3("انضممت إلى المؤسسة ✓", "Joined institution ✓", "Inscription confirmée ✓"));
      if (S.tab === "univp") openInstitutionProfile(inst.slug, true);
      else render();
    } catch (_) {
      toast(tr3("تعذر تحديث العضوية حاليًا.", "Unable to update membership right now.", "Erreur."));
    }
  }

  function institutionCard(inst, compact) {
    const isMine = S.prof && (S.prof.institutionId === inst.id || S.prof.institutionSlug === inst.slug || normClient(S.prof.university) === normClient(inst.nameAr));
    const secondary = instSecondaryName(inst);
    const extra = enrichInstStudentMeta(inst);
    const metaParts = [
      typeLabel(inst.institutionType),
      wilayaLabel(inst) + " (" + inst.wilayaCode + ")",
      regionLabel(inst.region),
      inst.establishedYear ? String(inst.establishedYear) : ""
    ].filter(Boolean).join(" · ");

    return h("article", {
      class: "univ-card" + (compact ? " is-compact" : "") + (isMine ? " is-mine" : "") + (extra.isOran ? " is-oran" : ""),
      "data-slug": inst.slug,
      style: "cursor:pointer",
      onclick: (e) => {
        if (e.target && e.target.closest && e.target.closest("button,a")) return;
        openInstitutionProfile(inst.slug);
      }
    },
      h("div", { class: "univ-card-media", onclick: () => openInstitutionProfile(inst.slug) },
        coverNode(inst, compact ? "is-compact" : ""),
        extra.isOran ? h("span", { class: "univ-priority-pill" }, tr3("وهران · أولوية", "Oran Priority", "Oran · Priorité")) : null,
        h("div", { class: "univ-card-crest" }, logoNode(inst, compact ? 42 : 48))
      ),
      h("div", { class: "univ-card-body" },
        h("div", { class: "univ-card-meta-line" }, metaParts),
        h("h3", { class: "univ-card-title", dir: "auto", onclick: () => openInstitutionProfile(inst.slug) }, instName(inst)),
        secondary ? h("div", { class: "univ-card-sub", dir: "auto" }, secondary) : null,
        buildLocationLine(inst, false),
        !compact && extra.distinction ? h("p", { class: "univ-card-highlight", dir: "auto" }, extra.distinction) : null,
        !compact && extra.achievements ? h("div", { class: "univ-card-achieve", dir: "auto" }, ic("award", { s: 13 }), " ", extra.achievements) : null,
        !compact && extra.majors.length ? h("div", { class: "univ-card-majors" }, extra.majors.slice(0, 3).map((mj) =>
          h("span", { class: "univ-major-tag", dir: "auto" }, mj)
        )) : null,
        inst.historicalType === "university_center_2024"
          ? h("div", { class: "univ-card-note" }, tr3("مرقّاة من مركز جامعي إلى جامعة", "Promoted from University Center", "Promue en université"))
          : null,
        buildSocialRow(inst, false, false),
        h("div", { class: "univ-card-foot" },
          h("button", {
            class: "btn fill",
            type: "button",
            onclick: () => openInstitutionProfile(inst.slug)
          }, tr3("التفاصيل", "Details", "Détails")),
          h("button", {
            class: isMine ? "btn univ-btn-selected" : "btn",
            type: "button",
            onclick: (e) => { e.stopPropagation(); setAsMyUniversity(inst); }
          }, isMine ? tr3("✓ جامعتي", "✓ My Univ", "✓ Mon univ.") : tr3("تعيين كجامعتي", "Set Mine", "Définir")),
          h("button", {
            class: "btn univ-wayfinder-btn",
            type: "button",
            title: tr3("أين جامعتي؟ المسافة والاتجاهات GPS", "Where is My University? GPS Directions", "Où est mon université ?"),
            onclick: (e) => { e.stopPropagation(); openWhereIsMyUniversityModal(inst, false); }
          }, ic("navigation", { s: 13 }), " ", tr3("أين جامعتي؟", "Directions", "Itinéraire"))
        )
      )
    );
  }

  // ==================== Global Universities View Helpers ====================
  function globalInstName(g) {
    return S.lang === "ar" ? (g.nameAr || g.nameEn) : S.lang === "fr" ? (g.nameFr || g.nameEn) : (g.nameEn || g.nameAr);
  }
  function globalCountryLabel(c) {
    return S.lang === "ar" ? c.ar : S.lang === "fr" ? c.fr : c.en;
  }
  function globalDistinction(g) {
    return S.lang === "ar" ? g.distinctionAr : S.lang === "fr" ? g.distinctionFr : g.distinctionEn;
  }
  function globalAchievements(g) {
    return S.lang === "ar" ? g.achievementsAr : S.lang === "fr" ? g.achievementsFr : g.achievementsEn;
  }
  function globalMajors(g) {
    return (S.lang === "ar" ? g.majorsAr : S.lang === "fr" ? g.majorsFr : g.majorsEn) || [];
  }
  function openGlobalUniversityProfile(gOrSlug) {
    const list = Array.isArray(global.SA_GLOBAL_UNIVERSITIES) ? global.SA_GLOBAL_UNIVERSITIES : [];
    const found = typeof gOrSlug === "string"
      ? list.find((x) => x.slug === gOrSlug || x.shortName === gOrSlug)
      : gOrSlug;
    if (!found) {
      US.scope = "global";
      go("univ");
      return;
    }
    US.scope = "global";
    US.activeGlobal = found;
    US.activeGlobalSlug = found.slug || found.shortName || "";
    S.tab = "univg";
    render();
    window.scrollTo(0, 0);
  }
  function openGlobalUniversityModal(g) {
    openGlobalUniversityProfile(g);
  }
  function renderGlobalUniversityProfileView(v) {
    v.replaceChildren();
    const list = Array.isArray(global.SA_GLOBAL_UNIVERSITIES) ? global.SA_GLOBAL_UNIVERSITIES : [];
    const g = US.activeGlobal || list.find((x) => x.slug === US.activeGlobalSlug || x.shortName === US.activeGlobalSlug);
    if (!g) {
      US.scope = "global";
      go("univ");
      return;
    }
    const loc = resolveInstLocation(g, true);
    const majors = globalMajors(g);
    const countryStr = S.lang === "ar" ? g.countryAr : S.lang === "fr" ? g.countryFr : g.countryEn;
    const cityStr = S.lang === "ar" ? g.cityAr : S.lang === "fr" ? g.cityFr : g.cityEn;

    v.append(
      h("div", { class: "univ-profile-backbar" },
        h("button", {
          class: "btn",
          type: "button",
          onclick: () => { US.scope = "global"; go("univ"); }
        }, ic(S.lang === "ar" ? "arrow-right" : "arrow-left", { s: 15 }), " ", tr3("العودة إلى الجامعات العالمية", "Back to Global Directory", "Retour à l'annuaire mondial"))
      ),
      h("div", { class: "univ-shell" },
        h("section", { class: "card univ-profile-hero" },
          globalCoverNode(g, "is-profile-banner"),
          h("div", { class: "univ-profile-head" },
            h("div", { class: "univ-profile-crest" },
              h("div", { class: "univ-logo-box", style: "width:74px;height:74px" },
                h("span", { class: "univ-mono", dir: "ltr", style: "font-size:1.1rem" }, (g.shortName || "GU").slice(0, 4).toUpperCase())
              )
            ),
            h("div", { class: "univ-profile-titleblock" },
              h("div", { class: "univ-card-meta-line" },
                countryStr + " · " + cityStr + (g.establishedYear ? " · " + tr3("تأسست " + g.establishedYear, "Est. " + g.establishedYear, "Fondée en " + g.establishedYear) : "")
              ),
              h("h1", { class: "univ-profile-title", dir: "auto" }, globalInstName(g)),
              g.nameEn !== globalInstName(g) ? h("div", { class: "univ-profile-alt", dir: "ltr" }, g.nameEn) : null,
              buildLocationLine(g, true)
            )
          ),
          h("p", { class: "univ-profile-desc", dir: "auto" }, globalDistinction(g)),
          globalAchievements(g) ? h("div", { class: "univ-card-achieve", style: "margin:0 18px 12px", dir: "auto" }, ic("award", { s: 14 }), " ", globalAchievements(g)) : null,
          h("div", { class: "univ-profile-social" },
            h("span", { class: "univ-profile-social-lbl" }, tr3("الموقع والحسابات الرسمية:", "Official Website & Social Channels:", "Site & Réseaux officiels :")),
            buildSocialRow(g, true, true)
          ),
          h("div", { class: "univ-profile-actions" },
            h("button", {
              class: "btn univ-wayfinder-btn",
              type: "button",
              onclick: () => openWhereIsMyUniversityModal(g, true)
            }, ic("navigation", { s: 15 }), " ", tr3("أين جامعتي؟ / الاتجاهات GPS", "Where is it? GPS", "Où est mon univ. ?")),
            loc.mapUrl ? h("a", {
              class: "btn",
              href: loc.mapUrl,
              target: "_blank",
              rel: "noopener noreferrer"
            }, ic("pin", { s: 15 }), " ", tr3("خرائط Google", "Google Maps", "Carte")) : null,
            h("button", {
              class: "btn fill",
              type: "button",
              onclick: () => {
                S.q = g.shortName || g.nameEn;
                S.sub = "res";
                go("res");
                if (typeof doSearch === "function") doSearch();
              }
            }, ic("search", { s: 15 }), " ", tr3("بحث الأبحاث", "Search Papers", "Rechercher"))
          )
        ),
        majors.length ? h("section", { class: "card" },
          h("h3", {}, ic("cap"), " ", tr3("أبرز التخصصات العلمية", "Key Academic Majors & Fields", "Filières principales")),
          h("div", { class: "univ-card-majors", style: "margin-top:8px" }, majors.map((mj) =>
            h("span", { class: "univ-major-tag", dir: "auto" }, mj)
          ))
        ) : null
      )
    );
  }

  function renderGlobalUniversitiesPane(body) {
    const countries = Array.isArray(global.SA_GLOBAL_COUNTRIES) ? global.SA_GLOBAL_COUNTRIES : [];
    const list = Array.isArray(global.SA_GLOBAL_UNIVERSITIES) ? global.SA_GLOBAL_UNIVERSITIES : [];

    const searchIn = h("input", {
      class: "cin univ-search-in",
      type: "search",
      value: US.globalQ,
      placeholder: tr3("ابحث عن جامعة عالمية أو دولة أو تخصص (مثال: MIT، أكسفورد، السوربون، الذكاء الاصطناعي…)", "Search global university, country, city, or major (e.g. MIT, Oxford, Sorbonne…)", "Rechercher une université mondiale, un pays ou un domaine…")
    });

    const countryCounts = new Map();
    list.forEach((g) => countryCounts.set(g.countryCode, (countryCounts.get(g.countryCode) || 0) + 1));

    const resetGlobalBtn = h("button", {
      class: "btn",
      type: "button",
      style: (US.globalQ || US.globalCountry) ? "" : "display:none",
      onclick: () => {
        US.globalQ = "";
        US.globalCountry = "";
        searchIn.value = "";
        paintGlobal();
      }
    }, tr3("إعادة ضبط", "Reset", "Réinitialiser"));

    const countryTabs = h("div", { class: "univ-type-tabs", role: "tablist" });
    const dynamicGlobal = h("div", { class: "univ-dynamic" });

    body.append(
      h("div", { class: "card univ-filters" },
        h("div", { class: "univ-filter-row" }, searchIn, resetGlobalBtn),
        countryTabs
      ),
      dynamicGlobal
    );

    function paintCountryTabs() {
      countryTabs.replaceChildren(
        h("button", {
          type: "button",
          role: "tab",
          "aria-selected": US.globalCountry === "" ? "true" : "false",
          class: "univ-type-tab" + (US.globalCountry === "" ? " on" : ""),
          onclick: () => { US.globalCountry = ""; paintGlobal(); }
        }, tr3("كل الدول", "All Countries", "Tous pays") + " ", h("span", { class: "tabular-nums" }, "(" + list.length + ")")),
        ...countries.map((c) => h("button", {
          type: "button",
          role: "tab",
          "aria-selected": US.globalCountry === c.code ? "true" : "false",
          class: "univ-type-tab" + (US.globalCountry === c.code ? " on" : ""),
          onclick: () => { US.globalCountry = c.code; paintGlobal(); }
        }, globalCountryLabel(c) + " ", h("span", { class: "tabular-nums" }, "(" + (countryCounts.get(c.code) || 0) + ")")))
      );
    }

    function paintGlobal() {
      paintCountryTabs();
      resetGlobalBtn.style.display = (US.globalQ || US.globalCountry) ? "" : "none";
      const qn = normClient(US.globalQ);
      const matches = list.filter((g) => {
        if (US.globalCountry && g.countryCode !== US.globalCountry) return false;
        if (!qn) return true;
        const hay = normClient([
          g.nameAr, g.nameEn, g.nameFr, g.shortName,
          g.countryAr, g.countryEn, g.countryFr,
          g.cityAr, g.cityEn,
          g.distinctionAr, g.distinctionEn,
          ...(g.majorsAr || []), ...(g.majorsEn || []), ...(g.majorsFr || [])
        ].join(" "));
        return qn.split(" ").every((tk) => hay.includes(tk));
      });

      const cards = matches.map((g) => {
        const majors = globalMajors(g);
        const cityDisplay = S.lang === "ar" ? (g.cityAr + " · " + g.countryAr) : S.lang === "fr" ? (g.cityFr + " · " + g.countryFr) : (g.cityEn + " · " + g.countryEn);
        return h("article", {
          class: "univ-card is-global",
          style: "cursor:pointer",
          onclick: (e) => {
            if (e.target && e.target.closest && e.target.closest("button,a")) return;
            openGlobalUniversityProfile(g);
          }
        },
          h("div", { class: "univ-card-media", onclick: () => openGlobalUniversityProfile(g) },
            globalCoverNode(g, ""),
            h("span", { class: "univ-priority-pill is-global" }, g.shortName || g.countryCode),
            h("div", { class: "univ-card-crest" },
              h("div", { class: "univ-logo-box", style: "width:46px;height:46px" },
                h("span", { class: "univ-mono", dir: "ltr" }, (g.shortName || "GU").slice(0, 4).toUpperCase())
              )
            )
          ),
          h("div", { class: "univ-card-body" },
            h("div", { class: "univ-card-meta-line" }, cityDisplay + (g.establishedYear ? " · " + g.establishedYear : "")),
            h("h3", { class: "univ-card-title", dir: "auto", onclick: () => openGlobalUniversityProfile(g) }, globalInstName(g)),
            h("div", { class: "univ-card-sub", dir: "ltr" }, g.nameEn !== globalInstName(g) ? g.nameEn : (g.nameAr || "")),
            buildLocationLine(g, true),
            h("p", { class: "univ-card-highlight", dir: "auto" }, globalDistinction(g)),
            h("div", { class: "univ-card-achieve", dir: "auto" }, ic("award", { s: 13 }), " ", globalAchievements(g)),
            majors.length ? h("div", { class: "univ-card-majors" }, majors.slice(0, 3).map((mj) =>
              h("span", { class: "univ-major-tag", dir: "auto" }, mj)
            )) : null,
            buildSocialRow(g, true, false),
            h("div", { class: "univ-card-foot" },
              h("button", { class: "btn fill", type: "button", onclick: () => openGlobalUniversityProfile(g) }, tr3("التفاصيل", "Details", "Détails")),
              h("button", {
                class: "btn",
                type: "button",
                onclick: () => { S.q = g.shortName || g.nameEn; S.sub = "res"; go("res"); if (typeof doSearch === "function") doSearch(); }
              }, ic("search", { s: 13 }), " ", tr3("بحث علمي", "Research", "Recherche")),
              h("button", {
                class: "btn univ-wayfinder-btn",
                type: "button",
                onclick: (e) => { e.stopPropagation(); openWhereIsMyUniversityModal(g, true); }
              }, ic("navigation", { s: 13 }), " ", tr3("الاتجاهات", "Directions", "Itinéraire"))
            )
          )
        );
      });

      dynamicGlobal.replaceChildren(
        h("section", { class: "univ-section" },
          h("div", { class: "univ-section-head" },
            h("div", {},
              h("h2", {},
                tr3("دليل الجامعات العالمية المرموقة", "Renowned Global Universities", "Grandes universités mondiales"),
                " ",
                h("span", { class: "tabular-nums univ-count-inline" }, "(" + matches.length + " / " + list.length + ")")
              ),
              h("p", { class: "meta" }, tr3("استكشف أشهر الجامعات في 8 دول وأقاليم علمية مع أبرز التخصصات والإنجازات والمواقع الجغرافية.", "Explore leading universities across 8 major academic regions with distinctions, achievements, majors, and maps.", "Explorez les universités de référence dans 8 pays avec leurs filières, réalisations et cartes."))
            )
          ),
          matches.length
            ? h("div", { class: "univ-grid" }, cards)
            : h("div", { class: "card univ-empty" },
                h("b", {}, tr3("لا توجد جامعة مطابقة للبحث", "No matching universities", "Aucune université trouvée")),
                h("p", { class: "meta" }, tr3("جرّب تغيير دولة الفلتر أو البحث باسم الجامعة أو التخصص.", "Try adjusting the country filter or search keywords.", "Essayez un autre pays ou mot-clé."))
              )
        )
      );
    }

    searchIn.addEventListener("input", (e) => { US.globalQ = e.target.value; paintGlobal(); });
    paintGlobal();
  }

  // ==================== Complete National & Global Directory View ====================
  async function renderUniversitiesView(v) {
    v.replaceChildren();
    const isGlobal = US.scope === "global";

    const headerBand = h("section", { class: "hero univ-hero" },
      h("div", { class: "univ-hero-top" },
        h("div", { class: "univ-hero-copy" },
          h("div", { class: "eyebrow" }, isGlobal
            ? tr3("الدليل الأكاديمي الدولي · أبرز الجامعات العالمية", "GLOBAL HIGHER EDUCATION DIRECTORY", "ANNUAIRE MONDIAL DES UNIVERSITÉS")
            : tr3("الشبكة الوطنية للتعليم العالي · MESRS الجزائر", "NATIONAL HIGHER EDUCATION DIRECTORY · ALGERIA", "RÉSEAU NATIONAL MESRS · ALGÉRIE")),
          h("h1", {}, isGlobal
            ? tr3("دليل الجامعات العالمية والبحث الدولي", "Global Universities Directory", "Annuaire des Universités Mondiales")
            : tr3("دليل الجامعات والمؤسسات الجامعية", "Higher Education Directory", "Annuaire des Universités")),
          h("p", {}, isGlobal
            ? tr3(
                "تصفّح نخبة الجامعات العالمية مصنّفة حسب الدولة مع أهم الإنجازات العلمية والتخصصات والخرائط.",
                "Browse top international universities filtered by country with key scientific achievements, majors, and maps.",
                "Parcourez les grandes universités internationales par pays avec leurs spécialités et localisations."
              )
            : tr3(
                "الدليل الوطني الشامل لجميع الجامعات والمراكز الجامعية والمدارس العليا في الجزائر مع أولوية لقطب وهران.",
                "Complete verified directory of Algerian universities, university centers, and higher schools with Oran featured first.",
                "Répertoire complet des universités et écoles supérieures d'Algérie, avec priorité pour le pôle d'Oran."
              ))
        ),
        h("div", { class: "univ-hero-actions" },
          !isGlobal && Boolean(global.__7SALAH_IS_ADMIN__) ? h("button", {
            class: "btn univ-admin-btn",
            type: "button",
            onclick: () => openUniversitiesAdminModal()
          }, ic("shield", { s: 15 }), " ", tr3("إدارة الدليل", "Manage Directory", "Gérer l'annuaire")) : null
        )
      ),
      h("div", { class: "univ-scope-switch", role: "tablist" },
        h("button", {
          type: "button",
          role: "tab",
          "aria-selected": !isGlobal ? "true" : "false",
          class: "univ-scope-btn" + (!isGlobal ? " on" : ""),
          onclick: () => { if (US.scope !== "national") { US.scope = "national"; render(); } }
        }, ic("cap", { s: 15 }), " ", tr3("الجامعات الوطنية", "National Universities", "Universités nationales")),
        h("button", {
          type: "button",
          role: "tab",
          "aria-selected": isGlobal ? "true" : "false",
          class: "univ-scope-btn" + (isGlobal ? " on" : ""),
          onclick: () => { if (US.scope !== "global") { US.scope = "global"; render(); } }
        }, ic("globe", { s: 15 }), " ", tr3("الجامعات العالمية", "Global Universities", "Universités mondiales"))
      )
    );
    v.append(headerBand);

    const body = h("div", { class: "univ-shell" });
    v.append(body);

    if (isGlobal) {
      renderGlobalUniversitiesPane(body);
      return;
    }

    if (!US.all) {
      body.append(typeof window.skCards === "function" ? window.skCards(4) : h("div", { class: "card univ-loading" }, tr3("جارٍ تحميل المؤسسات الجامعية…", "Loading national directory…", "Chargement de l'annuaire…")));
      await fetchDirectory(false);
      if (S.tab !== "univ" || US.scope !== "national") return;
      body.replaceChildren();
    }

    if (US.error && (!US.all || !US.all.length)) {
      body.append(h("div", { class: "card" },
        h("b", {}, tr3("تعذر تحميل الدليل", "Directory Unavailable", "Erreur")),
        h("p", { class: "meta" }, US.error),
        h("button", { class: "btn fill", type: "button", onclick: async () => { await fetchDirectory(true); render(); } }, tr3("إعادة المحاولة", "Retry", "Réessayer"))
      ));
      return;
    }

    const all = US.all || [];
    const counts = US.counts || {};
    const byType = counts.byType || {};
    const byRegion = counts.byRegion || {};
    const wilayas = (US.facets && US.facets.wilayas && US.facets.wilayas.length)
      ? US.facets.wilayas
      : ((US.geo && US.geo.wilayas) || []);
    const allCommunes = (US.geo && US.geo.communes) || [];
    const geoMeta = (US.geo && US.geo.metadata) || (US.facets && US.facets.geoMetadata) || {};
    const totalWilayasCount = geoMeta.totalWilayas || wilayas.length || 69;
    const totalCommunesCount = geoMeta.totalCommunes || allCommunes.length || 1541;
    const geoLastUpdated = geoMeta.lastUpdated || "2026-08-21";

    // Verified national summary strip (strictly real DB & 2026 geo dataset numbers, tabular-nums)
    const statsStrip = h("div", { class: "univ-stats-strip" },
      [
        [all.length, tr3("إجمالي المؤسسات", "Total Institutions", "Total établissements")],
        [byType.university || 0, tr3("جامعة", "Universities", "Universités")],
        [byType.university_center || 0, tr3("مركز جامعي", "Univ. Centers", "Centres univ.")],
        [byType.national_higher_school || 0, tr3("مدرسة وطنية عليا", "Higher Schools", "Écoles supérieures")],
        [byType.higher_normal_school || 0, tr3("مدرسة عليا للأساتذة", "Normal Schools (ENS)", "ENS")],
        [totalWilayasCount + " / " + totalCommunesCount, tr3("ولاية / بلدية (2026)", "Wilayas / Communes", "Wilayas / Communes")]
      ].map(([num, lbl]) => h("div", { class: "univ-stat-cell" },
        h("b", { class: "tabular-nums" }, String(num)),
        h("small", {}, lbl)
      ))
    );
    body.append(statsStrip);

    body.append(h("div", { class: "meta", style: "margin:6px 2px 10px;font-size:.82rem;opacity:.88" },
      tr3(
        "التقسيم الإداري الرسمي لسنة 2026: " + totalWilayasCount + " ولاية و" + totalCommunesCount + " بلدية وفق القانون 26-06 والمرسوم الرئاسي 26-206 · آخر تحديث: " + geoLastUpdated,
        "Official 2026 Administrative Division: " + totalWilayasCount + " Wilayas & " + totalCommunesCount + " Communes (Law 26-06 & Presidential Decree 26-206) · Updated: " + geoLastUpdated,
        "Découpage administratif officiel 2026 : " + totalWilayasCount + " wilayas et " + totalCommunesCount + " communes (Loi 26-06 & Décret 26-206) · Mis à jour : " + geoLastUpdated
      )
    ));

    // Selected university quick banner (if user set one)
    if (S.prof && (S.prof.institutionSlug || S.prof.university)) {
      const matched = all.find((x) => x.slug === S.prof.institutionSlug || x.id === S.prof.institutionId || normClient(x.nameAr) === normClient(S.prof.university));
      if (matched) {
        body.append(h("div", { class: "card univ-mine-bar" },
          logoNode(matched, 44),
          h("div", { class: "univ-mine-info" },
            h("div", { class: "univ-card-meta-line" }, tr3("مؤسستك الجامعية المختارة", "Your Selected Institution", "Votre établissement") + (S.prof.faculty ? " · " + S.prof.faculty : "")),
            h("b", { dir: "auto" }, instName(matched))
          ),
          h("button", { class: "btn fill", type: "button", onclick: () => openInstitutionProfile(matched.slug) }, tr3("افتح مساحتي الجامعية", "Open Campus Space", "Ouvrir l'espace"))
        ));
      }
    }

    // Search + Region + 69 Wilayas + 1,541 Communes Filter Bar
    const searchInput = h("input", {
      class: "cin univ-search-in",
      type: "search",
      value: US.q,
      placeholder: tr3("ابحث بالعربية أو الفرنسية أو بالولاية أو البلدية (مثال: آفلو، بريكة، بوسعادة، سيدي عبد الله…)", "Search in Arabic, French, short name, wilaya, commune, or faculty…", "Rechercher par établissement, wilaya ou commune…")
    });
    const regionSel = h("select", { class: "cin univ-sel" },
      h("option", { value: "" }, tr3("كل الجهات (" + all.length + ")", "All Regions (" + all.length + ")", "Toutes régions (" + all.length + ")")),
      ["center", "east", "west", "south"].map((r) =>
        h("option", { value: r, selected: US.region === r ? "selected" : null }, regionLabel(r) + " (" + (byRegion[r] || 0) + ")")
      )
    );
    const wilayaSel = h("select", { class: "cin univ-sel" },
      h("option", { value: "" }, tr3("كل الولايات (" + wilayas.length + ")", "All Wilayas (" + wilayas.length + ")", "Toutes wilayas (" + wilayas.length + ")")),
      wilayas.map((w) =>
        h("option", { value: w.code, selected: US.wilaya === w.code ? "selected" : null },
          w.code + " — " + (S.lang === "ar" ? w.ar : w.fr) + " (" + (w.count != null ? w.count : 0) + ")"
        )
      )
    );

    const communeSel = h("select", { class: "cin univ-sel" });
    function populateCommuneSelect() {
      const visibleCommunes = US.wilaya
        ? allCommunes.filter((c) => c.wilayaCode === US.wilaya)
        : allCommunes;
      const frag = document.createDocumentFragment();
      frag.appendChild(h("option", { value: "" },
        US.wilaya
          ? tr3("كل بلديات الولاية (" + visibleCommunes.length + ")", "All Wilaya Communes (" + visibleCommunes.length + ")", "Toutes communes (" + visibleCommunes.length + ")")
          : tr3("كل البلديات (" + visibleCommunes.length + ")", "All Communes (" + visibleCommunes.length + ")", "Toutes communes (" + visibleCommunes.length + ")")
      ));
      const instCommuneCounts = new Map();
      for (const inst of all) {
        if (inst.communeCode) instCommuneCounts.set(inst.communeCode, (instCommuneCounts.get(inst.communeCode) || 0) + 1);
      }
      visibleCommunes.forEach((c) => {
        const cnt = instCommuneCounts.get(c.code) || 0;
        const label = US.wilaya
          ? (S.lang === "ar" ? c.ar : c.fr) + (cnt ? " (" + cnt + ")" : "")
          : c.wilayaCode + " — " + (S.lang === "ar" ? c.ar : c.fr) + (cnt ? " (" + cnt + ")" : "");
        frag.appendChild(h("option", {
          value: c.code,
          selected: US.commune === c.code ? "selected" : null
        }, label));
      });
      communeSel.replaceChildren(frag);
    }
    populateCommuneSelect();

    const resetBtn = h("button", {
      class: "btn",
      type: "button",
      style: (US.q || US.type || US.region || US.wilaya || US.commune || US.featuredOnly) ? "" : "display:none",
      onclick: () => {
        US.q = ""; US.type = ""; US.region = ""; US.wilaya = ""; US.commune = ""; US.featuredOnly = false;
        searchInput.value = "";
        regionSel.value = "";
        wilayaSel.value = "";
        populateCommuneSelect();
        communeSel.value = "";
        render();
      }
    }, tr3("إعادة ضبط", "Reset", "Réinitialiser"));

    function syncResetBtn() {
      resetBtn.style.display = (US.q || US.type || US.region || US.wilaya || US.commune || US.featuredOnly) ? "" : "none";
    }

    const filterPanel = h("div", { class: "card univ-filters" },
      h("div", { class: "univ-filter-row" }, searchInput, regionSel, wilayaSel, communeSel, resetBtn),
      h("div", { class: "univ-type-tabs", role: "tablist" },
        [
          ["", tr3("الكل", "All", "Tous"), all.length],
          ["university", tr3("الجامعات", "Universities", "Universités"), byType.university || 0],
          ["university_center", tr3("المراكز الجامعية", "University Centers", "Centres univ."), byType.university_center || 0],
          ["national_higher_school", tr3("المدارس الوطنية العليا", "National Higher Schools", "Écoles supérieures"), byType.national_higher_school || 0],
          ["higher_normal_school", tr3("المدارس العليا للأساتذة", "Higher Normal Schools", "ENS"), byType.higher_normal_school || 0],
          ["continuing_education", tr3("التكوين المتواصل", "Continuing Ed.", "UFC"), byType.continuing_education || 0]
        ].map(([k, lbl, cnt]) => h("button", {
          type: "button",
          role: "tab",
          "aria-selected": US.type === k ? "true" : "false",
          class: "univ-type-tab" + (US.type === k ? " on" : ""),
          onclick: () => {
            US.type = k;
            render();
          }
        }, lbl + " ", h("span", { class: "tabular-nums" }, "(" + cnt + ")")))
      )
    );
    body.append(filterPanel);

    const dynamicZone = h("div", { class: "univ-dynamic" });
    body.append(dynamicZone);

    function paintGrid() {
      syncResetBtn();
      dynamicZone.replaceChildren();
      const filtered = sortWithOranPriority(filterLocal(all));
      const isDefaultUnfiltered = !US.q && !US.type && !US.region && !US.wilaya && !US.commune && !US.featuredOnly;

      // 1) Oran Priority Spotlight (Wilaya 31 — all 8 Oran universities & higher schools first)
      if (isDefaultUnfiltered) {
        const oranList = sortWithOranPriority(all.filter((x) => String(x.wilayaCode || "") === "31"));
        if (oranList.length) {
          dynamicZone.append(
            h("section", { class: "univ-section" },
              h("div", { class: "univ-section-head" },
                h("div", {},
                  h("h2", {},
                    tr3("مقترح أولاً · القطب الجامعي لوهران (31)", "Priority · Oran Higher Education Hub (31)", "Priorité · Pôle universitaire d'Oran (31)"),
                    " ",
                    h("span", { class: "tabular-nums univ-count-inline" }, "(" + oranList.length + ")")
                  ),
                  h("p", { class: "meta" }, tr3("تظهر جامعات ومعاهد ومدارس وهران العليا في الصدارة لسهولة الوصول إليها.", "Oran universities and specialized higher schools prioritized at the top.", "Les universités et grandes écoles d'Oran mises en avant."))
                )
              ),
              h("div", { class: "univ-featured-grid" }, oranList.map((x) => institutionCard(x, false)))
            )
          );
        }

        const featuredList = all.filter((x) => x.isFeatured && String(x.wilayaCode || "") !== "31");
        if (featuredList.length) {
          dynamicZone.append(
            h("section", { class: "univ-section" },
              h("div", { class: "univ-section-head" },
                h("div", {},
                  h("h2", {}, tr3("مؤسسات جامعية وطنية بارزة", "Featured National Universities", "Universités nationales à la une")),
                  h("p", { class: "meta" }, tr3("نماذج بارزة من الشبكة الوطنية — والدليل الوطني الكامل معروض بالكامل أدناه.", "Highlighted institutions — the complete national directory follows directly below.", "Établissements phares — l'annuaire complet suit ci-dessous."))
                )
              ),
              h("div", { class: "univ-featured-grid" }, featuredList.slice(0, 8).map((x) => institutionCard(x, true)))
            )
          );
        }
      }

      const selectedWilayaObj = US.wilaya ? wilayas.find((w) => w.code === US.wilaya) : null;
      const selectedCommuneObj = US.commune ? allCommunes.find((c) => c.code === US.commune) : null;

      // 2) Complete National Directory (every single matching Algerian institution)
      dynamicZone.append(
        h("section", { class: "univ-section" },
          h("div", { class: "univ-section-head" },
            h("div", {},
              h("h2", {},
                tr3("الدليل الوطني الكامل", "Complete National Directory", "Annuaire national complet"),
                " ",
                h("span", { class: "tabular-nums univ-count-inline" }, "(" + filtered.length + " / " + all.length + ")")
              ),
              h("p", { class: "meta" }, tr3("يعرض جميع المؤسسات الجامعية الجزائرية المعتمدة في كل الولايات الـ " + totalWilayasCount + ".", "Displays every officially recognized institution across all " + totalWilayasCount + " wilayas.", "Affiche chaque établissement officiel dans les " + totalWilayasCount + " wilayas."))
            )
          ),
          filtered.length
            ? h("div", { class: "univ-grid" }, filtered.map((x, idx) => {
                const c = institutionCard(x, false);
                c.classList.add("stagger-in");
                c.style.setProperty("--st-i", String(Math.min(idx, 8)));
                return c;
              }))
            : h("div", { class: "card univ-empty" },
                h("b", {}, selectedCommuneObj
                  ? tr3("لا توجد مؤسسة تعليم عالٍ مستقلة مسجّلة في بلدية «" + (S.lang === "ar" ? selectedCommuneObj.ar : selectedCommuneObj.fr) + "»", "No independent higher education institution registered in commune \"" + selectedCommuneObj.fr + "\"", "Aucun établissement indépendant dans la commune \"" + selectedCommuneObj.fr + "\"")
                  : selectedWilayaObj
                  ? tr3("لا توجد مؤسسة تعليم عالٍ مستقلة مسجّلة في ولاية «" + (S.lang === "ar" ? selectedWilayaObj.ar : selectedWilayaObj.fr) + "» (" + selectedWilayaObj.code + ") بعد", "No independent higher education institution registered in Wilaya \"" + selectedWilayaObj.fr + "\" (" + selectedWilayaObj.code + ") yet", "Aucun établissement indépendant enregistré dans la wilaya « " + selectedWilayaObj.fr + " » (" + selectedWilayaObj.code + ")")
                  : tr3("لا توجد مؤسسات مطابقة للبحث", "No matching institutions found", "Aucun établissement trouvé")),
                h("p", { class: "meta" }, selectedWilayaObj && Number(selectedWilayaObj.code) >= 49
                  ? tr3(
                      "هذه الولاية مستحدثة إدارياً وتضم " + (selectedWilayaObj.communesCount || "") + " بلدية معتمدة. قد تتبع طلبتها مؤسسات جامعية في الولاية الأم أو في ولايات مجاورة، أو يمكنك البحث في جميع المؤسسات الـ " + all.length + ".",
                      "This wilaya comprises " + (selectedWilayaObj.communesCount || "") + " official communes under the 2026 administrative division. Students may attend institutions in nearby or former mother wilayas, or reset filters to browse all " + all.length + " institutions.",
                      "Cette wilaya compte " + (selectedWilayaObj.communesCount || "") + " communes officielles selon le découpage 2026."
                    )
                  : tr3("جرّب تغيير كلمات البحث أو إعادة ضبط الفلاتر لعرض جميع المؤسسات الـ " + all.length + ".", "Adjust your search terms or reset filters to view all " + all.length + " institutions.", "Modifiez les filtres pour afficher les " + all.length + " établissements."))
              )
        )
      );
    }

    searchInput.addEventListener("input", (e) => { US.q = e.target.value; paintGrid(); });
    regionSel.addEventListener("change", (e) => { US.region = e.target.value; paintGrid(); });
    wilayaSel.addEventListener("change", (e) => {
      US.wilaya = e.target.value;
      if (US.commune && US.wilaya) {
        const cObj = allCommunes.find((c) => c.code === US.commune);
        if (!cObj || cObj.wilayaCode !== US.wilaya) US.commune = "";
      }
      populateCommuneSelect();
      communeSel.value = US.commune || "";
      paintGrid();
    });
    communeSel.addEventListener("change", (e) => {
      US.commune = e.target.value;
      if (US.commune && !US.wilaya) {
        const cObj = allCommunes.find((c) => c.code === US.commune);
        if (cObj) {
          US.wilaya = cObj.wilayaCode;
          wilayaSel.value = cObj.wilayaCode;
          populateCommuneSelect();
          communeSel.value = US.commune;
        }
      }
      paintGrid();
    });

    paintGrid();
  }

  // ==================== Individual Institution Profile Page ====================
  function openInstitutionProfile(slugOrId, reload) {
    US.activeSlug = String(slugOrId);
    if (reload) US.profileData = null;
    else if (US.profileData && US.profileData.institution && (US.profileData.institution.slug !== US.activeSlug && String(US.profileData.institution.id) !== US.activeSlug && US.profileData.institution.supabaseId !== US.activeSlug)) {
      US.profileData = null;
    }
    S.tab = "univp";
    render();
    window.scrollTo(0, 0);
  }

  async function renderUniversityProfileView(v) {
    v.replaceChildren();
    const slug = US.activeSlug;
    if (!slug) {
      go("univ");
      return;
    }

    const topNav = h("div", { class: "univ-profile-backbar" },
      h("button", { class: "btn", type: "button", onclick: () => go("univ") },
        ic(S.lang === "ar" ? "arrow-right" : "arrow-left", { s: 15 }), " ",
        tr3("العودة إلى الدليل الوطني", "Back to National Directory", "Retour à l'annuaire")
      )
    );
    v.append(topNav);

    const host = h("div", { class: "univ-shell" });
    v.append(host);

    if (!US.profileData || !US.profileData.institution || (US.profileData.institution.slug !== slug && String(US.profileData.institution.id) !== slug && US.profileData.institution.supabaseId !== slug)) {
      host.append(typeof window.skCards === "function" ? window.skCards(3) : h("div", { class: "card univ-loading" }, tr3("جارٍ تحميل ملف المؤسسة…", "Loading institution profile…", "Chargement du profil…")));
      try {
        const peerId = (global.Net && Net.ensurePeerId()) || "";
        let loaded = null;
        if (canUseApi()) {
          try {
            const res = await fetch(resolveApiUrl("/api/institutions/" + encodeURIComponent(slug) + "?memberKey=" + encodeURIComponent(peerId)), { cache: "no-store" });
            const ct = (res.headers.get("content-type") || "").toLowerCase();
            if (res.ok && ct.includes("json")) {
              loaded = await res.json();
            } else if (res.status === 404 || !ct.includes("json")) {
              US._staticMode = true;
            }
          } catch (_) {}
        }
        if (!loaded) {
          const dir = await fetchDirectory(false);
          const found = (dir.institutions || []).find(
            (x) => x.slug === slug || String(x.id) === slug || x.supabaseId === slug
          );
          if (!found) throw new Error("Not found");
          loaded = {
            institution: found,
            members: [],
            scholars: { networkProfiles: [] },
            groups: [],
            rooms: []
          };
        }
        US.profileData = loaded;
      } catch (_) {
        host.replaceChildren(h("div", { class: "card" },
          h("b", {}, tr3("لم يتم العثور على المؤسسة", "Institution not found", "Établissement introuvable")),
          h("div", { class: "btns" }, h("button", { class: "btn fill", type: "button", onclick: () => go("univ") }, tr3("العودة للدليل", "Back to Directory", "Retour")))
        ));
        return;
      }
      if (S.tab !== "univp") return;
      host.replaceChildren();
    }

    const data = US.profileData;
    const inst = data.institution;
    const isMine = S.prof && (S.prof.institutionId === inst.id || S.prof.institutionSlug === inst.slug || normClient(S.prof.university) === normClient(inst.nameAr));

    const instExtra = enrichInstStudentMeta(inst);
    // Profile Header Card (Cover + Logo Crest + Bilingual Names + Actions)
    const profileHero = h("section", { class: "card univ-profile-hero" },
      coverNode(inst, "is-profile-banner"),
      h("div", { class: "univ-profile-head" },
        h("div", { class: "univ-profile-crest" }, logoNode(inst, 78)),
        h("div", { class: "univ-profile-titleblock" },
          h("div", { class: "univ-card-meta-line" }, [
            typeLabel(inst.institutionType),
            wilayaLabel(inst) + " (" + inst.wilayaCode + ")",
            regionLabel(inst.region),
            inst.establishedYear ? tr3("تأسست " + inst.establishedYear, "Est. " + inst.establishedYear, "Fondée en " + inst.establishedYear) : "",
            inst.isVerified ? tr3("مؤسسة عمومية معتمدة", "Verified Public Institution", "Établissement public vérifié") : ""
          ].filter(Boolean).join(" · ")),
          h("h1", { class: "univ-profile-title", dir: "auto" }, instName(inst)),
          instSecondaryName(inst) ? h("div", { class: "univ-profile-alt", dir: "auto" }, instSecondaryName(inst)) : null,
          inst.historicalType === "university_center_2024"
            ? h("div", { class: "univ-card-note" }, tr3("ملاحظة رسمية: رُقّي من مركز جامعي إلى جامعة سنة 2025.", "Official note: Promoted from University Center to University (2025).", "Note officielle : Promue de centre universitaire au rang d'université (2025)."))
            : null,
          buildLocationLine(inst, false)
        )
      ),
      h("p", { class: "univ-profile-desc", dir: "auto" }, (S.lang === "ar" ? inst.descriptionAr : inst.descriptionFr) || instExtra.distinction || ""),
      instExtra.achievements ? h("div", { class: "univ-card-achieve", style: "margin:0 18px 12px", dir: "auto" }, ic("award", { s: 14 }), " ", instExtra.achievements) : null,
      h("div", { class: "univ-profile-social" },
        h("span", { class: "univ-profile-social-lbl" }, tr3("القنوات الرسمية:", "Official Channels:", "Réseaux officiels :")),
        buildSocialRow(inst, false, true)
      ),
      h("div", { class: "univ-profile-actions" },
        h("button", {
          class: isMine ? "btn univ-btn-selected" : "btn fill",
          type: "button",
          onclick: () => setAsMyUniversity(inst)
        }, isMine ? tr3("✓ جامعتي الحالية", "✓ My Selected University", "✓ Mon université") : tr3("تعيين كجامعتي", "Set as My University", "Définir comme mon université")),
        h("button", {
          class: inst.joined ? "btn" : "btn fill",
          type: "button",
          onclick: () => toggleMembership(inst)
        }, inst.joined
          ? tr3("✓ عضو (" + (inst.memberCount || 0) + ") · مغادرة", "✓ Member (" + (inst.memberCount || 0) + ") · Leave", "✓ Membre (" + (inst.memberCount || 0) + ")")
          : tr3("انضم إلى مجتمع المؤسسة (" + (inst.memberCount || 0) + ")", "Join Campus Community (" + (inst.memberCount || 0) + ")", "Rejoindre (" + (inst.memberCount || 0) + ")")),
        h("button", {
          class: "btn univ-wayfinder-btn",
          type: "button",
          onclick: () => openWhereIsMyUniversityModal(inst, false)
        }, ic("navigation", { s: 15 }), " ", tr3("أين جامعتي؟ / الاتجاهات GPS", "Where is My Univ? GPS", "Où est mon univ. ?")),
        instExtra.mapUrl ? h("a", {
          class: "btn",
          href: instExtra.mapUrl,
          target: "_blank",
          rel: "noopener noreferrer"
        }, ic("pin", { s: 15 }), " ", tr3("خرائط Google", "Google Maps", "Carte")) : null,
        h("button", {
          class: "btn",
          type: "button",
          onclick: () => { S.q = inst.shortName || inst.nameFr; S.sub = "res"; go("res"); if (typeof doSearch === "function") doSearch(); }
        }, ic("search", { s: 15 }), " ", tr3("7SALAH SEARCH", "7SALAH SEARCH", "7SALAH SEARCH")),
        h("button", {
          class: "btn",
          type: "button",
          onclick: () => {
            if (typeof newGroupModal === "function") newGroupModal({ university: inst.nameAr, institutionId: inst.id });
          }
        }, ic("users", { s: 15 }), " ", tr3("إنشاء مجموعة دراسية", "Create Study Group", "Créer un groupe")),
        Boolean(global.__7SALAH_IS_ADMIN__) ? h("button", {
          class: "btn",
          type: "button",
          onclick: () => openUniversitiesAdminModal(inst)
        }, ic("pencil", { s: 14 }), " ", tr3("تعديل (إدارة)", "Admin Edit", "Modifier")) : null
      )
    );
    host.append(profileHero);

    // Connected Profile Tabs
    const tabsBar = h("div", { class: "univ-profile-tabs", role: "tablist" });
    const tabBody = h("div", { class: "univ-profile-tabbody" });
    const tabDefs = [
      ["overview", tr3("الكليات والمستويات والمعرض", "Faculties, Levels & Gallery", "Facultés, Niveaux & Galerie")],
      ["scholars", tr3("الطلبة والباحثون", "Scholars & Students", "Chercheurs & Étudiants")],
      ["resources", tr3("الموارد والمكتبة", "Academic Resources", "Ressources & Bibliothèque")],
      ["groups", tr3("المجموعات وغرف الدراسة", "Groups & Study Rooms", "Groupes & Salles")]
    ];

    function paintTab(tabKey) {
      US.profileTab = tabKey;
      tabsBar.replaceChildren(...tabDefs.map(([k, lbl]) => h("button", {
        type: "button",
        role: "tab",
        "aria-selected": tabKey === k ? "true" : "false",
        class: "univ-type-tab" + (tabKey === k ? " on" : ""),
        onclick: () => paintTab(k)
      }, lbl)));

      tabBody.replaceChildren();
      if (tabKey === "overview") renderOverviewTab(tabBody, inst);
      else if (tabKey === "scholars") renderScholarsTab(tabBody, inst, data);
      else if (tabKey === "resources") renderResourcesTab(tabBody, inst);
      else renderGroupsTab(tabBody, inst, data);
    }

    host.append(tabsBar, tabBody);
    paintTab(US.profileTab || "overview");
  }

  function renderOverviewTab(out, inst) {
    // 1. Academic Metadata definition list (with official 2026 69-wilaya & commune data)
    const communeDisplay = inst.communeAr || inst.cityAr
      ? ((S.lang === "ar" ? (inst.communeAr || inst.cityAr) : (inst.communeFr || inst.cityFr)) + (inst.communeCode ? " (" + inst.communeCode + ")" : ""))
      : (S.lang === "ar" ? inst.cityAr : inst.cityFr);
    const allGeoWilayas = (US.geo && US.geo.wilayas) || [];
    const wMeta = allGeoWilayas.find((w) => w.code === inst.wilayaCode);
    const motherMeta = wMeta && wMeta.motherWilayaCode ? allGeoWilayas.find((w) => w.code === wMeta.motherWilayaCode) : null;
    const wilayaDisplay = wilayaLabel(inst) + " (" + inst.wilayaCode + ")" + (motherMeta ? " · " + tr3("سابقاً تابعة لولاية " + motherMeta.ar, "Formerly Wilaya of " + motherMeta.fr, "Anciennement Wilaya de " + motherMeta.fr) : "");

    out.append(h("div", { class: "card univ-dl-card" },
      h("h3", {}, tr3("البطاقة التعريفية الرسمية", "Official Institutional Record", "Fiche officielle")),
      h("dl", { class: "univ-dl" },
        [
          [tr3("الاسم بالعربية", "Arabic Name", "Nom en arabe"), inst.nameAr],
          [tr3("الاسم بالفرنسية", "French Name", "Nom en français"), inst.nameFr],
          [tr3("التصنيف", "Classification", "Type"), typeLabel(inst.institutionType)],
          [tr3("الولاية (التقسيم الإداري 2026)", "Wilaya (2026 Division)", "Wilaya (Découpage 2026)"), wilayaDisplay],
          [tr3("البلدية الرسمية", "Official Commune", "Commune officielle"), communeDisplay || wilayaLabel(inst)],
          [tr3("الجهة", "Region", "Région"), regionLabel(inst.region) + (inst.isSouth ? " · " + tr3("الجنوب الكبير", "South", "Sud") : "")],
          [tr3("المصدر الرسمي", "Verification Source", "Source"), (inst.officialSource || "MESRS Official National Network") + " · " + tr3("القانون 26-06 والمرسوم الرئاسي 26-206 (2026)", "Law 26-06 & Decree 26-206 (2026)", "Loi 26-06 & Décret 26-206 (2026)")]
        ].map(([k, val]) => h("div", { class: "univ-dl-row" }, h("dt", {}, k), h("dd", { dir: "auto" }, val)))
      )
    ));

    // 2. Faculties & Institutes (verified where known, transparent fallback otherwise)
    const facs = Array.isArray(inst.faculties) ? inst.faculties : [];
    out.append(h("div", { class: "card" },
      h("h3", {}, tr3("الكليات والمعاهد والتخصصات", "Faculties, Institutes & Specialties", "Facultés & Instituts")),
      facs.length
        ? h("div", { class: "univ-faculty-grid" }, facs.map((f) =>
            h("div", { class: "univ-faculty-item" },
              h("b", { dir: "auto" }, S.lang === "ar" ? (f.nameAr || f.nameFr) : (f.nameFr || f.nameAr)),
              f.nameFr && S.lang === "ar" ? h("div", { class: "meta", dir: "ltr" }, f.nameFr) : null,
              h("div", { class: "btns", style: "margin-top:8px" },
                h("button", {
                  class: "btn",
                  type: "button",
                  onclick: () => {
                    S.q = (S.lang === "ar" ? f.nameAr : f.nameFr) + " " + (inst.shortName || "");
                    S.sub = "res";
                    go("res");
                    if (typeof doSearch === "function") doSearch();
                  }
                }, ic("search", { s: 13 }), " ", tr3("بحث علمي", "Search Papers", "Rechercher")),
                h("button", {
                  class: "btn",
                  type: "button",
                  onclick: () => setAsMyUniversity(inst, { faculty: S.lang === "ar" ? f.nameAr : f.nameFr })
                }, tr3("اختيار كليتي", "Select Faculty", "Choisir"))
              )
            )
          ))
        : h("p", { class: "meta" }, tr3(
            "قائمة الكليات والمعاهد قيد التوثيق من البوابة الرسمية للمؤسسة. يمكنك البحث عنها أو تحديثها عبر لوحة الإدارة.",
            "Faculty catalog pending verification from the institution's official portal. Administrators can add verified faculties directly.",
            "La liste des facultés est en cours de vérification depuis le portail officiel."
          ))
    ));

    // 3. Supported Academic Levels
    const lvls = Array.isArray(inst.academicLevels) && inst.academicLevels.length ? inst.academicLevels : ["l1", "l2", "l3", "m1", "m2", "phd"];
    out.append(h("div", { class: "card" },
      h("h3", {}, tr3("الأطوار والمستويات الجامعية (LMD / دكتوراه)", "Academic Levels", "Niveaux académiques")),
      h("div", { class: "univ-level-row" }, lvls.map((code) =>
        h("button", {
          type: "button",
          class: "btn" + (S.prof && S.prof.academicLevel === code && S.prof.institutionSlug === inst.slug ? " fill" : ""),
          onclick: () => setAsMyUniversity(inst, { academicLevel: code })
        }, levelLabel(code))
      ))
    ));

    // 4. Campus Gallery (authentic photos with curated fallback)
    const metaGalleryCover = enrichInstStudentMeta(inst).coverPath;
    const gallery = Array.isArray(inst.galleryPaths) && inst.galleryPaths.length
      ? inst.galleryPaths
      : (inst.coverPath ? [inst.coverPath] : metaGalleryCover ? [metaGalleryCover] : []);
    if (gallery.length) {
      out.append(h("div", { class: "card" },
        h("h3", {}, tr3("معرض الصور الموثّقة للحرم الجامعي", "Authentic Campus Gallery", "Galerie du campus")),
        h("div", { class: "univ-gallery-grid" }, gallery.map((src) => {
          const fallbackSrc = defaultCampusCoverFor(inst);
          return h("button", {
            type: "button",
            class: "univ-gallery-thumb",
            onclick: () => {
              const m = modal(
                h("h3", { dir: "auto" }, instName(inst)),
                h("img", {
                  src: resolveMediaSrc(src),
                  alt: instName(inst),
                  style: "width:100%;max-height:70vh;object-fit:contain;border-radius:12px",
                  onerror: (e) => { if (!e.target.dataset.fb) { e.target.dataset.fb = "1"; e.target.src = resolveMediaSrc(fallbackSrc); } }
                }),
                h("div", { class: "acts" }, h("button", { class: "btn", onclick: () => m.remove() }, t("close")))
              );
            }
          }, h("img", {
            src: resolveMediaSrc(src),
            alt: instName(inst),
            loading: "lazy",
            referrerpolicy: "no-referrer",
            onerror: (e) => { if (!e.target.dataset.fb) { e.target.dataset.fb = "1"; e.target.src = resolveMediaSrc(fallbackSrc); } }
          }));
        }))
      ));
    }
  }

  async function renderScholarsTab(out, inst, data) {
    out.append(h("div", { class: "card" },
      h("h3", {}, tr3("الطلبة والباحثون المنتمون لهذه المؤسسة", "Scholars & Members at this Institution", "Chercheurs et étudiants")),
      h("p", { class: "meta" }, tr3("اختر باحثًا لفتح ملفه والتواصل الأكاديمي معه.", "Select a scholar to view their academic profile or connect.", "Sélectionnez un chercheur pour voir son profil."))
    ));

    const combined = [];
    const seen = new Set();
    (data.members || []).forEach((m) => {
      if (seen.has(m.memberKey)) return;
      seen.add(m.memberKey);
      combined.push({
        id: m.memberKey,
        name: m.memberName,
        username: m.memberHandle,
        meta: [m.faculty, m.academicLevel ? levelLabel(m.academicLevel) : ""].filter(Boolean).join(" · ")
      });
    });
    ((data.scholars && data.scholars.networkProfiles) || []).forEach((p) => {
      if (seen.has(p.id)) return;
      seen.add(p.id);
      combined.push({
        id: p.id,
        name: p.name,
        username: p.username,
        meta: [p.field && global.Net ? Net.discLabel(p.field) : p.field, p.level ? levelLabel(p.level) : ""].filter(Boolean).join(" · ")
      });
    });

    if (global.SC && SC.sb) {
      try {
        const qTerm = (inst.shortName || inst.nameAr).replace(/[,()%*\\"]/g, " ").trim().slice(0, 40);
        const r = await SC.sb
          .from("profiles")
          .select("id,username,name,field,university,academic_level,verified")
          .or(inst.supabaseId ? `institution_id.eq.${inst.supabaseId},university.ilike.*${qTerm}*` : `university.ilike.*${qTerm}*`)
          .limit(30);
        (r.data || []).forEach((p) => {
          if (seen.has(p.id)) return;
          seen.add(p.id);
          combined.push({
            id: p.id,
            name: p.name || p.username,
            username: p.username,
            meta: [p.field, p.academic_level ? levelLabel(p.academic_level) : ""].filter(Boolean).join(" · ")
          });
        });
      } catch (_) {}
    }

    if (!combined.length) {
      out.append(h("div", { class: "card" },
        h("p", { class: "meta" }, tr3("لا يوجد أعضاء مسجلون بعد في هذه المؤسسة. كن أول باحث ينضم إليها!", "No members listed here yet. Join to connect with peers from your campus.", "Aucun membre pour le moment."))
      ));
      return;
    }

    combined.forEach((s) => {
      out.append(h("div", {
        class: "card phd",
        style: "cursor:pointer",
        onclick: () => {
          if (typeof openProf === "function") {
            S.tab = "com";
            openProf(s.id);
          }
        }
      },
        h("div", { class: "cav", style: "width:42px;height:42px;font-size:17px" }, (s.name || "?").slice(0, 1).toUpperCase()),
        h("div", { style: "flex:1;min-width:0" },
          h("b", { dir: "auto" }, s.name || s.username),
          h("div", { class: "meta", dir: "auto" }, "@" + (s.username || "scholar") + (s.meta ? " · " + s.meta : ""))
        )
      ));
    });
  }

  async function renderResourcesTab(out, inst) {
    out.append(h("div", { class: "card" },
      h("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap" },
        h("div", {},
          h("h3", {}, tr3("الموارد العلمية والمكتبة الخاصة بالمؤسسة", "Academic Resources & Library", "Ressources académiques")),
          h("p", { class: "meta" }, tr3("المحاضرات والملخصات المصنّفة لهذه المؤسسة من مكتبتك والمكتبة المشتركة.", "Lectures, TDs, and summaries tagged with this institution.", "Cours et résumés associés à cet établissement."))
        ),
        h("button", {
          class: "btn fill",
          type: "button",
          onclick: () => {
            S.libPresetUniversity = inst.nameAr;
            S.libPresetFaculty = S.prof && S.prof.institutionSlug === inst.slug ? (S.prof.faculty || "") : "";
            go("library");
          }
        }, ic("book", { s: 15 }), " ", tr3("فتح في المكتبة العلمية", "Open in Academic Library", "Ouvrir la bibliothèque"))
      )
    ));

    const matchKey = normClient(inst.shortName || inst.nameAr);
    let foundAny = false;

    if (typeof libraryGetAll === "function") {
      try {
        const docs = await libraryGetAll();
        const matchingLocal = (docs || []).filter((d) => {
          const u = normClient((d.meta && d.meta.university) || "");
          return u && (u.includes(matchKey) || normClient(inst.nameAr).includes(u) || normClient(inst.nameFr).includes(u));
        });
        if (matchingLocal.length) {
          foundAny = true;
          out.append(h("div", { class: "sec" }, tr3("ملفاتك المحلية المصنّفة لهذه الجامعة", "Your Local Library Files", "Vos fichiers locaux")));
          matchingLocal.forEach((d) => {
            const m = d.meta || {};
            out.append(h("div", { class: "card", style: "display:flex;justify-content:space-between;align-items:center;gap:10px" },
              h("div", {},
                h("b", { dir: "auto" }, d.name),
                h("div", { class: "meta", dir: "auto" }, [m.faculty, m.department, m.level, m.course].filter(Boolean).join(" · "))
              ),
              h("button", { class: "btn", type: "button", onclick: () => { global.LIB_OPEN_ID = d.id; go("library"); } }, tr3("قراءة", "Read", "Lire"))
            ));
          });
        }
      } catch (_) {}
    }

    if (global.SC && SC.sb && SC.user) {
      try {
        const qTerm = (inst.shortName || inst.nameAr).replace(/[,()%*\\"]/g, " ").trim().slice(0, 40);
        const r = await SC.sb
          .from("academic_resources")
          .select("id,title,faculty,department,level,course,content_type,file_path,file_size")
          .eq("status", "approved")
          .or(inst.supabaseId ? `institution_id.eq.${inst.supabaseId},university.ilike.*${qTerm}*` : `university.ilike.*${qTerm}*`)
          .limit(20);
        if (r.data && r.data.length) {
          foundAny = true;
          out.append(h("div", { class: "sec" }, tr3("موارد المكتبة الجامعية المشتركة", "Shared Campus Resources", "Ressources partagées")));
          r.data.forEach((x) => {
            out.append(h("div", { class: "card", style: "display:flex;justify-content:space-between;align-items:center;gap:10px" },
              h("div", {},
                h("b", { dir: "auto" }, x.title),
                h("div", { class: "meta", dir: "auto" }, [x.faculty, x.department, x.level, x.course].filter(Boolean).join(" · "))
              ),
              h("button", {
                class: "btn",
                type: "button",
                onclick: async () => {
                  const z = await SC.sb.storage.from("academic-library").createSignedUrl(x.file_path, 300);
                  if (z.data && z.data.signedUrl) window.open(z.data.signedUrl, "_blank", "noopener");
                }
              }, tr3("فتح PDF", "Open PDF", "Ouvrir PDF"))
            ));
          });
        }
      } catch (_) {}
    }

    if (!foundAny) {
      out.append(h("div", { class: "card meta" }, tr3(
        "لا توجد ملفات مصنّفة باسم هذه المؤسسة بعد. افتح «المكتبة العلمية» وصنّف محاضراتك بهذه المؤسسة.",
        "No resources linked to this institution yet. Open Academic Library to classify your lectures under this campus.",
        "Aucune ressource liée pour le moment."
      )));
    }
  }

  async function renderGroupsTab(out, inst, data) {
    out.append(h("div", { class: "card", style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap" },
      h("div", {},
        h("h3", {}, tr3("مجموعات الدراسة وغرف البحث (7SALAH GROUPS)", "Study Groups & Live Rooms", "Groupes d'étude et salles")),
        h("p", { class: "meta" }, tr3("انضم إلى مجموعات طلبة هذه المؤسسة حسب التخصص والمستوى.", "Join campus study groups filtered by discipline and level.", "Rejoignez les groupes de votre établissement."))
      ),
      h("button", {
        class: "btn fill",
        type: "button",
        onclick: () => {
          if (typeof newGroupModal === "function") newGroupModal({ university: inst.nameAr, institutionId: inst.id });
        }
      }, ic("plus", { s: 15 }), " ", tr3("إنشاء مجموعة للمؤسسة", "New Group", "Nouveau groupe"))
    ));

    const groups = [...(data.groups || [])];
    if (global.SC && SC.sb) {
      try {
        const qTerm = (inst.shortName || inst.nameAr).replace(/[,()%*\\"]/g, " ").trim().slice(0, 40);
        const r = await SC.sb
          .from("conversations")
          .select("id,title,subject,level,university")
          .eq("kind", "group")
          .eq("is_public", true)
          .or(inst.supabaseId ? `institution_id.eq.${inst.supabaseId},university.ilike.*${qTerm}*` : `university.ilike.*${qTerm}*`)
          .limit(20);
        (r.data || []).forEach((g) => groups.push({
          id: g.id,
          _supa: true,
          title: g.title,
          field: g.subject,
          level: g.level,
          university: g.university
        }));
      } catch (_) {}
    }

    if (!groups.length && !(data.rooms || []).length) {
      out.append(h("div", { class: "card meta" }, tr3(
        "لا توجد مجموعات مسجّلة لهذه المؤسسة بعد — يمكنك إنشاء أول مجموعة الآن.",
        "No study groups for this institution yet — create the first one above.",
        "Aucun groupe pour le moment."
      )));
      return;
    }

    groups.forEach((g) => {
      out.append(h("div", { class: "card", style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap" },
        h("div", {},
          h("b", { dir: "auto" }, g.title),
          h("div", { class: "meta", dir: "auto" }, [g.field, g.level ? levelLabel(g.level) : "", g.members ? g.members.length + " " + tr3("أعضاء", "members", "membres") : ""].filter(Boolean).join(" · "))
        ),
        h("button", {
          class: "btn fill",
          type: "button",
          onclick: async () => {
            if (g._supa) {
              if (!SC.user) return typeof authModal === "function" && authModal();
              await SC.sb.rpc("join_group", { cid: g.id });
              if (typeof openChat === "function") { S.tab = "com"; openChat(g.id, g.title); }
            } else {
              const me = global.Net ? Net.myIdentity() : { id: "anon", name: "Scholar", username: "scholar" };
              await Net.apiPost("/api/groups/join", { groupId: g.id, userId: me.id, name: me.name, handle: me.username });
              if (typeof openChat === "function") { S.tab = "com"; openChat(g.id, g.title); }
            }
          }
        }, tr3("فتح / انضمام", "Open / Join", "Rejoindre"))
      ));
    });

    (data.rooms || []).forEach((rm) => {
      out.append(h("div", { class: "card", style: "display:flex;justify-content:space-between;align-items:center;gap:10px" },
        h("div", {},
          h("b", { dir: "auto" }, rm.title),
          h("div", { class: "meta" }, [rm.roomCode || rm.code, rm.field].filter(Boolean).join(" · "))
        ),
        h("button", {
          class: "btn",
          type: "button",
          onclick: () => typeof joinStudyRoom === "function" ? joinStudyRoom(rm.id || rm.roomCode) : go("rooms")
        }, ic("video", { s: 14 }), " ", tr3("دخول الغرفة", "Join Room", "Rejoindre"))
      ));
    });
  }

  // ==================== Reusable Official Institution Picker Component ====================
  function createInstitutionPicker(opts) {
    opts = opts || {};
    const wrap = h("div", { class: "univ-picker" });
    const searchIn = h("input", {
      class: opts.inputClass || "cin",
      type: "text",
      autocomplete: "off",
      maxlength: "140",
      value: opts.initialValue || "",
      placeholder: opts.placeholder || tr3("اختر أو ابحث عن جامعتك الجزائرية الرسمية…", "Search official Algerian university…", "Rechercher votre université algérienne…")
    });
    const drop = h("div", { class: "univ-picker-drop", hidden: true });
    let selectedInst = null;

    function selectInst(inst) {
      selectedInst = inst;
      searchIn.value = inst ? (S.lang === "ar" ? inst.nameAr : inst.nameFr) : searchIn.value;
      drop.hidden = true;
      if (typeof opts.onSelect === "function") opts.onSelect(inst);
    }

    async function updateSuggestions() {
      if (!US.all) await fetchDirectory(false);
      const qNorm = normClient(searchIn.value);
      const list = (US.all || []).filter((x) => {
        if (!qNorm) return x.isFeatured;
        const hay = normClient([x.nameAr, x.nameFr, x.shortName, x.wilayaAr, x.wilayaFr].join(" "));
        return qNorm.split(" ").every((t0) => hay.includes(t0));
      }).slice(0, 12);

      drop.replaceChildren();
      if (!list.length) {
        drop.hidden = true;
        return;
      }
      list.forEach((inst) => {
        drop.append(h("button", {
          type: "button",
          class: "univ-picker-opt",
          onmousedown: (e) => { e.preventDefault(); selectInst(inst); }
        },
          h("b", { dir: "auto" }, instName(inst)),
          h("small", {}, typeLabel(inst.institutionType) + " · " + wilayaLabel(inst) + " (" + inst.wilayaCode + ")")
        ));
      });
      drop.hidden = false;
    }

    searchIn.addEventListener("focus", updateSuggestions);
    searchIn.addEventListener("input", () => {
      selectedInst = null;
      updateSuggestions();
    });
    searchIn.addEventListener("blur", () => {
      setTimeout(() => { drop.hidden = true; }, 160);
    });

    wrap.append(searchIn, drop);
    return {
      el: wrap,
      input: searchIn,
      getSelected: () => selectedInst,
      getValue: () => searchIn.value.trim(),
      getInstitutionId: () => (selectedInst ? selectedInst.id : null)
    };
  }

  // ==================== Admin Management Console ====================
  async function openUniversitiesAdminModal(focusInst) {
    const authApi = global.ScholarAuth;
    const fbUser = authApi && authApi.getUser();
    if (!fbUser) {
      const m = modal(
        h("h3", {}, ic("shield", { s: 18 }), " ", tr3("إدارة دليل الجامعات", "Directory Admin Access", "Administration")),
        h("p", { class: "meta" }, tr3("يرجى تسجيل الدخول بحساب Google أولاً للوصول إلى لوحة إدارة الدليل الوطني.", "Sign in with Google first to manage the national directory.", "Connectez-vous avec Google d'abord.")),
        h("div", { class: "acts" },
          authApi && typeof authApi.signInWithGoogle === "function"
            ? h("button", { class: "btn fill", type: "button", onclick: () => { m.remove(); authApi.signInWithGoogle().then(() => openUniversitiesAdminModal(focusInst)).catch(() => {}); } }, tr3("تسجيل الدخول بـ Google", "Sign in with Google", "Connexion Google"))
            : null,
          h("button", { class: "btn", type: "button", onclick: () => m.remove() }, t("close"))
        )
      );
      return;
    }

    const headers = await apiHeaders(true);
    let status = { isAdmin: false, canClaimInitialAdmin: false };
    try {
      const stRes = await fetch(resolveApiUrl("/api/admin/institutions/status"), { headers, cache: "no-store" });
      if (stRes.ok) status = await stRes.json();
    } catch (_) {}

    if (!status.isAdmin) {
      const passIn = h("input", { class: "cin", type: "password", placeholder: tr3("رمز المشرف (إن وُجد في الإعدادات)", "Admin passcode (if configured)", "Code administrateur") });
      const msgEl = h("div", { class: "meta" }, "");
      const m = modal(
        h("h3", {}, ic("shield", { s: 18 }), " ", tr3("التحقق من صلاحية الإدارة", "Admin Authorization", "Autorisation administrateur")),
        h("p", { class: "meta" }, status.canClaimInitialAdmin
          ? tr3("لم يُعيَّن مشرف للدليل بعد. يمكنك تفعيل حسابك الحالي (" + (fbUser.email || "") + ") كمشرف لإدارة الجامعات والصور.", "No directory admin has been claimed yet. Claim initial admin access with your current signed-in account.", "Aucun administrateur défini.")
          : tr3("هذه اللوحة مخصّصة لحسابات الإدارة المصرّح لها. أدخل رمز الإدارة إن كنت تملكه.", "Admin access is restricted to authorized administrators.", "Accès réservé aux administrateurs.")),
        status.canClaimInitialAdmin ? null : passIn,
        msgEl,
        h("div", { class: "acts" },
          h("button", {
            class: "btn fill",
            type: "button",
            onclick: async () => {
              const hdrs = await apiHeaders(true);
              const r = await fetch(resolveApiUrl("/api/admin/institutions/claim"), {
                method: "POST",
                headers: hdrs,
                body: JSON.stringify({ passcode: passIn.value })
              });
              const j = await r.json().catch(() => ({}));
              if (!r.ok) {
                msgEl.textContent = j.error || tr3("غير مصرّح.", "Access denied.", "Accès refusé.");
                return;
              }
              m.remove();
              toast(tr3("تم تفعيل صلاحية الإدارة ✓", "Admin access enabled ✓", "Accès activé ✓"));
              openUniversitiesAdminModal(focusInst);
            }
          }, status.canClaimInitialAdmin ? tr3("تفعيل صلاحية الإدارة", "Claim Initial Admin Access", "Activer l'administration") : tr3("تحقق", "Verify", "Vérifier")),
          h("button", { class: "btn", type: "button", onclick: () => m.remove() }, t("close"))
        )
      );
      return;
    }

    await fetchDirectory(true);
    const list = US.all || [];
    const qIn = h("input", { class: "cin", type: "search", placeholder: tr3("ابحث عن مؤسسة لتعديلها أو رفع شعارها وصورها…", "Search institution to edit or upload media…", "Rechercher un établissement…") });
    const rowsBox = h("div", { class: "univ-admin-list" });
    const wrap = h("div", { class: "univ-admin-console" });

    const m = modal(
      h("h3", {}, ic("shield", { s: 18 }), " ", tr3("إدارة الدليل الوطني للجامعات (" + list.length + ")", "National Directory Admin (" + list.length + ")", "Administration (" + list.length + ")")),
      wrap,
      h("div", { class: "acts" }, h("button", { class: "btn", type: "button", onclick: () => m.remove() }, t("close")))
    );

    function paintAdminList() {
      const qn = normClient(qIn.value);
      const matches = list.filter((x) => !qn || normClient([x.nameAr, x.nameFr, x.shortName, x.wilayaAr, x.wilayaFr].join(" ")).includes(qn)).slice(0, 40);
      rowsBox.replaceChildren(...matches.map((inst) =>
        h("div", { class: "univ-admin-row" },
          logoNode(inst, 36),
          h("div", { class: "univ-admin-row-info" },
            h("b", { dir: "auto" }, instName(inst)),
            h("small", {}, typeLabel(inst.institutionType) + " · " + inst.wilayaCode + " " + wilayaLabel(inst) + " · " + (inst.logoPath ? "Logo ✓" : "No Logo") + " · " + (inst.coverPath ? "Cover ✓" : "No Cover"))
          ),
          h("button", {
            class: "btn",
            type: "button",
            onclick: () => openAdminEditForm(inst)
          }, tr3("تعديل / صور", "Edit / Media", "Modifier"))
        )
      ));
    }

    function openAdminEditForm(existing) {
      const isNew = !existing;
      const e = existing || {
        slug: "",
        nameAr: "",
        nameFr: "",
        shortName: "",
        institutionType: "university",
        wilayaCode: "16",
        wilayaAr: "الجزائر",
        wilayaFr: "Alger",
        region: "center",
        isSouth: false,
        cityAr: "الجزائر الوسطى",
        cityFr: "Alger Centre",
        communeCode: "1601",
        officialWebsite: "",
        establishedYear: "",
        descriptionAr: "",
        descriptionFr: "",
        faculties: [],
        galleryPaths: [],
        isFeatured: false,
        isVerified: true
      };

      const geoWilayas = (US.geo && US.geo.wilayas) || ((US.facets && US.facets.wilayas) || []);
      const geoCommunes = (US.geo && US.geo.communes) || [];

      const slugIn = h("input", { class: "cin", dir: "ltr", value: e.slug || "", disabled: !isNew, placeholder: "univ-example" });
      const arIn = h("input", { class: "cin", value: e.nameAr || "", placeholder: tr3("الاسم الرسمي بالعربية", "Official Arabic Name", "Nom arabe") });
      const frIn = h("input", { class: "cin", dir: "ltr", value: e.nameFr || "", placeholder: "Nom officiel en français" });
      const shortIn = h("input", { class: "cin", value: e.shortName || "", placeholder: "USTHB / Alger 1" });
      const typeSel = h("select", { class: "cin" },
        Object.keys(TYPE_META).map((k) => h("option", { value: k, selected: e.institutionType === k ? "selected" : null }, typeLabel(k)))
      );

      const initialWilayaCode = String(e.wilayaCode || "16").padStart(2, "0");
      const wSel = geoWilayas.length
        ? h("select", { class: "cin" },
            geoWilayas.map((w) =>
              h("option", { value: w.code, selected: initialWilayaCode === w.code ? "selected" : null },
                w.code + " — " + w.ar + " / " + w.fr
              )
            )
          )
        : h("input", { class: "cin", dir: "ltr", value: initialWilayaCode, placeholder: "16" });

      const cSel = h("select", { class: "cin" });
      const wArIn = h("input", { class: "cin", value: e.wilayaAr || "", placeholder: "الولاية بالعربية", readonly: geoWilayas.length ? true : null });
      const wFrIn = h("input", { class: "cin", dir: "ltr", value: e.wilayaFr || "", placeholder: "Wilaya (FR)", readonly: geoWilayas.length ? true : null });
      const regSel = h("select", { class: "cin" },
        ["center", "east", "west"].map((r) => h("option", { value: r, selected: e.region === r ? "selected" : null }, regionLabel(r)))
      );
      const southChk = h("input", { type: "checkbox", checked: Boolean(e.isSouth) });

      function populateAdminCommunes(wCode, preferredCommuneCode) {
        const listForW = geoCommunes.filter((c) => c.wilayaCode === wCode);
        const frag = document.createDocumentFragment();
        if (!listForW.length) {
          frag.appendChild(h("option", { value: "" }, tr3("البلدية الافتراضية", "Default Commune", "Commune par défaut")));
          cSel.replaceChildren(frag);
          return;
        }
        let chosenCode = preferredCommuneCode && listForW.some((c) => c.code === preferredCommuneCode) ? preferredCommuneCode : "";
        if (!chosenCode) {
          const curAr = normClient(String(e.communeAr || e.cityAr || "").split("،")[0].split(",")[0]);
          const curFr = normClient(String(e.communeFr || e.cityFr || "").split(",")[0]);
          const matched = listForW.find((c) => normClient(c.ar) === curAr || normClient(c.fr) === curFr) || listForW[0];
          chosenCode = matched ? matched.code : "";
        }
        listForW.forEach((c) => {
          frag.appendChild(h("option", {
            value: c.code,
            selected: c.code === chosenCode ? "selected" : null
          }, c.code + " — " + c.ar + " / " + c.fr));
        });
        cSel.replaceChildren(frag);
        cSel.value = chosenCode;
      }

      if (geoWilayas.length) {
        const wObj = geoWilayas.find((w) => w.code === initialWilayaCode);
        if (wObj) {
          wArIn.value = wObj.ar;
          wFrIn.value = wObj.fr;
        }
        populateAdminCommunes(initialWilayaCode, e.communeCode || "");
        wSel.addEventListener("change", () => {
          const code = String(wSel.value || "").padStart(2, "0");
          const wObj2 = geoWilayas.find((w) => w.code === code);
          if (wObj2) {
            wArIn.value = wObj2.ar;
            wFrIn.value = wObj2.fr;
            if (wObj2.region) regSel.value = wObj2.region;
            southChk.checked = Boolean(wObj2.isSouth);
          }
          populateAdminCommunes(code, "");
        });
      }

      const featChk = h("input", { type: "checkbox", checked: Boolean(e.isFeatured) });
      const verChk = h("input", { type: "checkbox", checked: e.isVerified !== false });
      const webIn = h("input", { class: "cin", dir: "ltr", type: "url", value: e.officialWebsite || "", placeholder: "https://www.univ-..." });
      const yearIn = h("input", { class: "cin", type: "number", value: e.establishedYear ? String(e.establishedYear) : "", placeholder: "1974" });
      const descAr = h("textarea", { class: "cta", rows: "2", placeholder: tr3("وصف مختصر بالعربية", "Arabic summary", "Description AR") }, e.descriptionAr || "");
      const descFr = h("textarea", { class: "cta", rows: "2", dir: "ltr", placeholder: "Description en français" }, e.descriptionFr || "");
      const facText = h("textarea", {
        class: "cta",
        rows: "3",
        placeholder: tr3("عربي | فرنسي | التخصصات مفصولة بـ ;", "Arabic | French | specialties separated by ;", "Arabe | Français | spécialités séparées par ;")
      }, (e.faculties || []).map((f) => {
        const base = (f.nameAr || "") + " | " + (f.nameFr || "");
        return Array.isArray(f.specialties) && f.specialties.length
          ? base + " | " + f.specialties.join("; ")
          : base;
      }).join("\n"));

      async function uploadMedia(kind, file) {
        if (!file || isNew) return;
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const hdrs = await apiHeaders(true);
            const r = await fetch(resolveApiUrl("/api/admin/institutions/" + encodeURIComponent(e.slug) + "/media"), {
              method: "POST",
              headers: hdrs,
              body: JSON.stringify({ kind, mimeType: file.type, dataBase64: reader.result })
            });
            const j = await r.json().catch(() => ({}));
            if (!r.ok) return toast(j.error || tr3("تعذر رفع الصورة.", "Upload failed.", "Échec du téléchargement."));
            Object.assign(e, j.institution);
            US.all = null;
            toast(tr3("تم رفع الصورة بنجاح ✓", "Image uploaded ✓", "Image importée ✓"));
            openAdminEditForm(e);
            if (S.tab === "univ") render();
            if (S.tab === "univp") openInstitutionProfile(e.slug, true);
          } catch (_) {
            toast(tr3("خطأ أثناء رفع الملف.", "Upload error.", "Erreur."));
          }
        };
        reader.readAsDataURL(file);
      }

      async function removeMedia(kind, path) {
        if (isNew) return;
        const hdrs = await apiHeaders(true);
        const r = await fetch(resolveApiUrl("/api/admin/institutions/" + encodeURIComponent(e.slug) + "/media?kind=" + encodeURIComponent(kind) + (path ? "&path=" + encodeURIComponent(path) : "")), {
          method: "DELETE",
          headers: hdrs
        });
        if (r.ok) {
          const j = await r.json();
          Object.assign(e, j.institution);
          US.all = null;
          toast(tr3("تم حذف الصورة.", "Image deleted.", "Image supprimée."));
          openAdminEditForm(e);
        }
      }

      const mediaSection = isNew ? null : h("div", { class: "univ-admin-media" },
        h("h4", {}, tr3("الصور والشعار (PNG / JPEG / WebP)", "Logo & Campus Photography", "Logo et photos")),
        h("div", { class: "univ-admin-media-row" },
          h("label", { class: "btn" }, tr3("رفع الشعار", "Upload Logo", "Importer logo"),
            h("input", { type: "file", accept: "image/png,image/jpeg,image/webp", style: "display:none", onchange: (ev) => uploadMedia("logo", ev.target.files[0]) })),
          e.logoPath ? h("button", { class: "btn danger", type: "button", onclick: () => removeMedia("logo") }, tr3("حذف الشعار", "Remove Logo", "Supprimer logo")) : null,
          h("label", { class: "btn" }, tr3("رفع صورة الغلاف", "Upload Cover", "Importer couverture"),
            h("input", { type: "file", accept: "image/png,image/jpeg,image/webp", style: "display:none", onchange: (ev) => uploadMedia("cover", ev.target.files[0]) })),
          e.coverPath ? h("button", { class: "btn danger", type: "button", onclick: () => removeMedia("cover") }, tr3("حذف الغلاف", "Remove Cover", "Supprimer couverture")) : null,
          h("label", { class: "btn" }, tr3("إضافة للمعرض", "Add Gallery Photo", "Ajouter photo"),
            h("input", { type: "file", accept: "image/png,image/jpeg,image/webp", style: "display:none", onchange: (ev) => uploadMedia("gallery", ev.target.files[0]) }))
        )
      );

      wrap.replaceChildren(
        h("div", { style: "display:flex;justify-content:space-between;align-items:center;margin-bottom:8px" },
          h("b", {}, isNew ? tr3("إضافة مؤسسة جامعية جديدة", "Add Institution", "Ajouter un établissement") : instName(e)),
          h("button", { class: "btn", type: "button", onclick: () => openListPane() }, ic("arrow-right", { s: 14, cls: "flip" }), " ", tr3("القائمة", "Back to List", "Liste"))
        ),
        isNew ? h("label", { class: "lbl" }, "Slug") : null,
        isNew ? slugIn : null,
        h("label", { class: "lbl" }, tr3("الاسم بالعربية", "Arabic Name", "Nom AR")), arIn,
        h("label", { class: "lbl" }, tr3("الاسم بالفرنسية", "French Name", "Nom FR")), frIn,
        h("label", { class: "lbl" }, tr3("الاختصار", "Short Name", "Sigle")), shortIn,
        h("label", { class: "lbl" }, tr3("النوع", "Institution Type", "Type")), typeSel,
        h("div", { class: "univ-admin-2col" },
          h("div", {}, h("label", { class: "lbl" }, tr3("الولاية الرسمية (01–69)", "Official Wilaya (01–69)", "Wilaya officielle (01–69)")), wSel),
          h("div", {}, h("label", { class: "lbl" }, tr3("البلدية الرسمية (2026)", "Official Commune (2026)", "Commune officielle (2026)")), geoCommunes.length ? cSel : wArIn),
          h("div", {}, h("label", { class: "lbl" }, tr3("الولاية (AR)", "Wilaya (AR)", "Wilaya (AR)")), wArIn),
          h("div", {}, h("label", { class: "lbl" }, tr3("الولاية (FR)", "Wilaya (FR)", "Wilaya (FR)")), wFrIn),
          h("div", {}, h("label", { class: "lbl" }, tr3("الجهة", "Region", "Région")), regSel)
        ),
        h("div", { class: "univ-admin-2col" },
          h("div", {}, h("label", { class: "lbl" }, tr3("الموقع الرسمي", "Official Website", "Site officiel")), webIn),
          h("div", {}, h("label", { class: "lbl" }, tr3("سنة التأسيس", "Founded Year", "Année")), yearIn)
        ),
        h("div", { class: "univ-admin-checks" },
          h("label", {}, southChk, " ", tr3("ولاية جنوبية", "South Region", "Sud")),
          h("label", {}, featChk, " ", tr3("مؤسسة بارزة (Featured)", "Featured", "À la une")),
          h("label", {}, verChk, " ", tr3("موثّقة (Verified)", "Verified", "Vérifié"))
        ),
        h("label", { class: "lbl" }, tr3("الوصف (عربي)", "Description (AR)", "Description (AR)")), descAr,
        h("label", { class: "lbl" }, tr3("الوصف (فرنسي)", "Description (FR)", "Description (FR)")), descFr,
        h("label", { class: "lbl" }, tr3("الكليات (عربي | فرنسي | التخصصات مفصولة بـ ;)", "Faculties (Arabic | French | specialties separated by ;)", "Facultés (Arabe | Français | spécialités séparées par ;)")), facText,
        mediaSection,
        h("div", { class: "btns", style: "margin-top:12px" },
          h("button", {
            class: "pri",
            type: "button",
            onclick: async () => {
              const faculties = facText.value.split(/\r?\n/).map((line) => {
                const [a, f, sp] = line.split("|").map((s) => s.trim());
                if (!a && !f) return null;
                const specialties = (sp || "")
                  .split(/[;\u061B]/)
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .slice(0, 20);
                return {
                  nameAr: a || f,
                  nameFr: f || a,
                  ...(specialties.length ? { specialties } : {})
                };
              }).filter(Boolean);
              const selectedWilayaCode = String(wSel.value || "").trim().padStart(2, "0");
              const selectedCommuneObj = geoCommunes.find((c) => c.code === cSel.value);
              const payload = {
                slug: slugIn.value.trim(),
                nameAr: arIn.value.trim(),
                nameFr: frIn.value.trim(),
                shortName: shortIn.value.trim(),
                institutionType: typeSel.value,
                wilayaCode: selectedWilayaCode,
                wilayaAr: wArIn.value.trim(),
                wilayaFr: wFrIn.value.trim(),
                communeCode: selectedCommuneObj ? selectedCommuneObj.code : undefined,
                cityAr: selectedCommuneObj ? selectedCommuneObj.ar : (e.cityAr || wArIn.value.trim()),
                cityFr: selectedCommuneObj ? selectedCommuneObj.fr : (e.cityFr || wFrIn.value.trim()),
                region: regSel.value,
                isSouth: southChk.checked,
                isFeatured: featChk.checked,
                isVerified: verChk.checked,
                officialWebsite: webIn.value.trim() || null,
                establishedYear: yearIn.value ? Number(yearIn.value) : null,
                descriptionAr: descAr.value.trim(),
                descriptionFr: descFr.value.trim(),
                faculties
              };
              const hdrs = await apiHeaders(true);
              const url = resolveApiUrl(isNew ? "/api/admin/institutions" : "/api/admin/institutions/" + encodeURIComponent(e.slug));
              const r = await fetch(url, { method: isNew ? "POST" : "PUT", headers: hdrs, body: JSON.stringify(payload) });
              const j = await r.json().catch(() => ({}));
              if (!r.ok) return toast(j.error || tr3("تعذر الحفظ.", "Save failed.", "Erreur."));
              US.all = null;
              toast(tr3("تم حفظ بيانات المؤسسة ✓", "Institution saved ✓", "Enregistré ✓"));
              if (S.tab === "univp") openInstitutionProfile(j.institution.slug, true);
              else if (S.tab === "univ") render();
              openListPane();
            }
          }, tr3("حفظ البيانات", "Save Institution", "Enregistrer"))
        )
      );
    }

    function openBulkImportPane() {
      const txt = h("textarea", {
        class: "cta",
        rows: "10",
        dir: "ltr",
        placeholder: '[\n  {\n    "slug": "univ-example",\n    "nameAr": "...",\n    "nameFr": "...",\n    "institutionType": "university",\n    "wilayaCode": "16",\n    "wilayaAr": "الجزائر",\n    "wilayaFr": "Alger",\n    "region": "center"\n  }\n]'
      });
      wrap.replaceChildren(
        h("div", { style: "display:flex;justify-content:space-between;align-items:center;margin-bottom:8px" },
          h("b", {}, tr3("تحديث جماعي للدليل الرسمي (JSON)", "Bulk Directory JSON Import", "Import JSON officiel")),
          h("button", { class: "btn", type: "button", onclick: () => openListPane() }, ic("arrow-right", { s: 14, cls: "flip" }), " ", tr3("رجوع", "Back", "Retour"))
        ),
        h("p", { class: "meta" }, tr3("استورد مصفوفة JSON لتحديث أو إضافة مؤسسات عند صدور قرارات جديدة من وزارة التعليم العالي.", "Paste a JSON array of institutions to update or add new MESRS establishments.", "Collez un tableau JSON.")),
        txt,
        h("div", { class: "btns", style: "margin-top:10px" },
          h("button", {
            class: "pri",
            type: "button",
            onclick: async () => {
              let arr;
              try { arr = JSON.parse(txt.value); } catch (_) { return toast(tr3("صيغة JSON غير صالحة.", "Invalid JSON syntax.", "JSON invalide.")); }
              const hdrs = await apiHeaders(true);
              const r = await fetch(resolveApiUrl("/api/admin/institutions/import"), {
                method: "POST",
                headers: hdrs,
                body: JSON.stringify({ institutions: arr })
              });
              const j = await r.json().catch(() => ({}));
              if (!r.ok) return toast(j.error || tr3("فشل الاستيراد.", "Import failed.", "Erreur."));
              US.all = null;
              toast(tr3("تم تحديث " + j.upserted + " مؤسسة ✓", "Updated " + j.upserted + " institutions ✓", j.upserted + " mises à jour ✓"));
              openUniversitiesAdminModal();
              if (S.tab === "univ") render();
            }
          }, tr3("استيراد وتحديث", "Import & Upsert", "Importer"))
        )
      );
    }

    function openListPane() {
      wrap.replaceChildren(
        h("div", { class: "btns", style: "margin-bottom:10px" },
          h("button", { class: "btn fill", type: "button", onclick: () => openAdminEditForm(null) }, ic("plus", { s: 14 }), " ", tr3("إضافة مؤسسة", "Add Institution", "Ajouter")),
          h("button", { class: "btn", type: "button", onclick: () => openBulkImportPane() }, tr3("استيراد JSON", "Bulk JSON Import", "Import JSON"))
        ),
        qIn,
        rowsBox
      );
      paintAdminList();
    }

    qIn.addEventListener("input", paintAdminList);
    if (focusInst) openAdminEditForm(focusInst);
    else openListPane();
  }

  // ==================== Registration in Global App & Compatibility Bridges ====================
  Object.assign(T.ar, { nUniv: "الجامعات" });
  Object.assign(T.en, { nUniv: "Universities" });
  Object.assign(T.fr, { nUniv: "Universités" });

  // Insert Algerian Universities tab cleanly right after Library
  if (Array.isArray(TABS) && !TABS.some((x) => x[0] === "univ")) {
    const libIdx = TABS.findIndex((x) => x[0] === "library");
    TABS.splice(libIdx >= 0 ? libIdx + 1 : 3, 0, ["univ", "nUniv", icp("cap")]);
  }
  TABMAP.univp = "univ";
  TABMAP.univg = "univ";
  VIEWS.univ = renderUniversitiesView;
  VIEWS.univp = renderUniversityProfileView;
  VIEWS.univg = renderGlobalUniversityProfileView;
  if (typeof buildTabs === "function") buildTabs();

  // Override legacy openInst safely so any existing profile link opens our full national profile
  global.openInstitutionProfile = openInstitutionProfile;
  global.openGlobalUniversityProfile = openGlobalUniversityProfile;
  global.openInst = openInstitutionProfile;
  global.createInstitutionPicker = createInstitutionPicker;
  global.openUniversitiesAdminModal = openUniversitiesAdminModal;
  global.joinInstitutionSilently = joinInstitutionSilently;

  // Trigger cold-load route if page opened directly to #tab=univ, #univ=..., or #univg=...
  try {
    const rawH = location.hash || "";
    const mUniv = rawH.match(/^#univ=([^&#]+)/);
    const mUnivG = rawH.match(/^#univg=([^&#]+)/);
    if (mUniv && mUniv[1]) {
      openInstitutionProfile(decodeURIComponent(mUniv[1]));
    } else if (mUnivG && mUnivG[1]) {
      openGlobalUniversityProfile(decodeURIComponent(mUnivG[1]));
    } else if (S.tab === "univ" || S.tab === "univp" || S.tab === "univg" || /^#tab=(univ|univp|univg)\b/i.test(rawH)) {
      if (!VIEWS[S.tab]) S.tab = "univ";
      if (typeof render === "function") render();
    }
  } catch (_) {}

  // Hook Home overview to surface Algerian Universities Directory card cleanly
  if (typeof global.renderAcademicOverview === "function") {
    const _origOverview = global.renderAcademicOverview;
    global.renderAcademicOverview = function (v) {
      _origOverview(v);
      const sec = v.querySelector(".dash-section");
      if (sec) {
        const actions = sec.querySelector(".dash-head-actions");
        if (actions) {
          actions.prepend(
            h("button", { class: "dash-link", type: "button", onclick: () => go("univ") },
              S.lang === "ar" ? "الجامعات الجزائرية" : S.lang === "fr" ? "Universités" : "Universities",
              ic("chevron-left", { s: 13, cls: "flip" })
            )
          );
        }
      }
    };
  }
})(window);
