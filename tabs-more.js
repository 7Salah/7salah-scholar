/* 7SALAH Scholar — Unified Responsive Navigation (Desktop Sidebar + Mobile Bottom Bar + More Sheet) */
(function(){
  "use strict";

  var MAIN=["home","res","univ","com","me"];

  var NAV_GROUPS=[
    {
      key:"study",
      label:{ar:"الدراسة والبحث",en:"Study & Research",fr:"Étude & Recherche"},
      ids:["home","res","decks","library","langs"]
    },
    {
      key:"network",
      label:{ar:"الشبكة الأكاديمية",en:"Academic Network",fr:"Réseau académique"},
      ids:["univ","com","rooms"]
    },
    {
      key:"tools",
      label:{ar:"الذكاء والحساب",en:"AI, Practice & Profile",fr:"IA, Pratique & Profil"},
      ids:["ai","play","me"]
    }
  ];

  function langCode(){
    return (typeof S!=="undefined"&&S.lang)?S.lang:((document.documentElement.lang||"ar").slice(0,2));
  }

  function lbl(){
    return {ar:"المزيد",en:"More",fr:"Plus"}[langCode()]||"More";
  }

  function closeSheet(){
    var s=document.getElementById("msheet");
    if(s)s.remove();
  }

  function makeSvg(svgInner){
    return "<svg class='ic' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true' focusable='false'>"+svgInner+"</svg>";
  }

  function syncSidebarChrome(){
    var l=langCode();
    var cap=document.getElementById("sidebar-caption");
    if(cap)cap.textContent={ar:"التنقل الأكاديمي",en:"ACADEMIC WORKSPACE",fr:"ESPACE ACADÉMIQUE"}[l]||"ACADEMIC WORKSPACE";
    var foot=document.getElementById("sidebar-foot");
    if(foot)foot.textContent={ar:"تعلّم · راجع · تفوّق",en:"Learn · Review · Excel",fr:"Apprendre · Réviser · Réussir"}[l]||"Learn · Review · Excel";
  }

  function renderNavButton(x,cur,nd,unread,clsName,onSelect){
    var b=h("button",{
      type:"button",
      class:(clsName?clsName+" ":"")+(cur===x[0]?"on":""),
      "data-tab":x[0],
      "aria-current":cur===x[0]?"page":null,
      onclick:function(){if(onSelect)onSelect(x[0]);else go(x[0]);}
    });
    b.innerHTML=makeSvg(x[2]);
    b.append(h("span",{},t(x[1])));
    if(x[0]==="decks"&&nd)b.append(h("span",{class:"dot"},nd>99?"99+":String(nd)));
    if(x[0]==="com"&&unread)b.append(h("span",{class:"dot"},unread>99?"99+":String(unread)));
    return b;
  }

  function portalHref(tab){
    var p=(typeof location!=="undefined"&&location.pathname)||"/";
    var m=p.match(/^(\/7salah-scholar)(?:\/|$)/);
    if(m)return m[1]+"/?tab="+encodeURIComponent(tab);
    return "/"+tab;
  }

  var PORTAL_LINKS=[
    {
      tab:"research",
      icon:"sparkles",
      label:{ar:"ملخصات البحث الذكية",en:"AI Research Briefs",fr:"Synthèses IA"}
    },
    {
      tab:"profile",
      icon:"user",
      label:{ar:"الملف الأكاديمي المتكامل",en:"Academic Profile",fr:"Profil académique"}
    }
  ];

  function renderPortalButton(item,l,clsName){
    var svgHtml=typeof icp==="function"?makeSvg(icp(item.icon)):makeSvg("<circle cx='12' cy='12' r='9'/>");
    var b=h("button",{
      type:"button",
      class:clsName||"",
      onclick:function(){closeSheet();window.location.assign(portalHref(item.tab));}
    });
    b.innerHTML=svgHtml;
    b.append(h("span",{},item.label[l]||item.label.en));
    return b;
  }

  function openSheet(rest,cur,nd,unread){
    closeSheet();
    var l=langCode();
    var closeLabel={ar:"إغلاق",en:"Close",fr:"Fermer"}[l]||"Close";
    var closeBtn=h("button",{type:"button",class:"mclose","aria-label":closeLabel,onclick:closeSheet},
      typeof ic==="function"?ic("x",{s:18}):"×");
    var head=h("div",{class:"mhead"},
      h("b",{},lbl()),
      closeBtn
    );
    var tiles=rest.map(function(x){
      return renderNavButton(x,cur,nd,unread,"mtile",function(id){closeSheet();go(id);});
    }).concat(PORTAL_LINKS.map(function(item){
      return renderPortalButton(item,l,"mtile");
    }));
    var grid=h("div",{class:"mgrid"},tiles);
    var wrap=h("div",{id:"msheet",class:"msheet",onclick:function(e){if(e.target===wrap)closeSheet()}},
      h("div",{class:"mpanel",role:"dialog","aria-modal":"true","aria-label":lbl()},
        h("div",{class:"mgrab"}),
        head,
        grid));
    document.body.append(wrap);
  }

  document.addEventListener("keydown",function(e){
    if(e.key==="Escape")closeSheet();
  });

  window.buildTabs=function(){
    var cur=TABMAP[S.tab]||S.tab;
    var nd=typeof dueTotal==="function"?dueTotal():0;
    var unread=typeof unreadTotal==="function"?unreadTotal():0;
    var l=langCode();

    syncSidebarChrome();

    // 1. Mobile bottom bar: Home, Research, Universities, Community, Profile + More
    var main=MAIN.map(function(id){return TABS.find(function(x){return x[0]===id})}).filter(Boolean);
    var rest=TABS.filter(function(x){return MAIN.indexOf(x[0])<0});

    var mobileNodes=main.map(function(x){
      return renderNavButton(x,cur,nd,unread,"",function(id){closeSheet();go(id);});
    });

    if(rest.length){
      var on=rest.some(function(x){return x[0]===cur});
      var m=h("button",{
        type:"button",
        class:on?"on":"",
        "data-tab":"_more",
        "aria-haspopup":"dialog",
        onclick:function(){openSheet(rest,cur,nd,unread);}
      });
      var gridSvg=typeof icp==="function"?icp("grid"):"<rect x='3.5' y='3.5' width='7' height='7' rx='1.5'/><rect x='13.5' y='3.5' width='7' height='7' rx='1.5'/><rect x='3.5' y='13.5' width='7' height='7' rx='1.5'/><rect x='13.5' y='13.5' width='7' height='7' rx='1.5'/>";
      m.innerHTML=makeSvg(gridSvg);
      m.append(h("span",{},lbl()));
      var hiddenAlert=(rest.some(function(x){return x[0]==="decks"})?nd:0)+(rest.some(function(x){return x[0]==="com"})?unread:0);
      if(hiddenAlert)m.append(h("span",{class:"dot"},hiddenAlert>99?"99+":String(hiddenAlert)));
      mobileNodes.push(m);
    }

    var tabsEl=document.getElementById("tabs");
    if(tabsEl)tabsEl.replaceChildren.apply(tabsEl,mobileNodes);

    // 2. Desktop sidebar (#side-tabs): cleanly grouped vertical academic workspace navigation
    var sideEl=document.getElementById("side-tabs");
    if(sideEl){
      var usedIds={};
      var sideNodes=[];
      NAV_GROUPS.forEach(function(grp){
        var items=grp.ids.map(function(id){return TABS.find(function(x){return x[0]===id})}).filter(Boolean);
        if(!items.length)return;
        sideNodes.push(h("div",{class:"sidebar-group-title"},grp.label[l]||grp.label.en));
        items.forEach(function(x){
          usedIds[x[0]]=true;
          sideNodes.push(renderNavButton(x,cur,nd,unread,"",function(id){closeSheet();go(id);}));
        });
      });
      var extra=TABS.filter(function(x){return !usedIds[x[0]]});
      if(extra.length){
        sideNodes.push(h("div",{class:"sidebar-group-title"},lbl()));
        extra.forEach(function(x){
          sideNodes.push(renderNavButton(x,cur,nd,unread,"",function(id){closeSheet();go(id);}));
        });
      }
      sideNodes.push(h("div",{class:"sidebar-group-title"},{ar:"بوابة الباحث",en:"Research & Profile",fr:"Recherche & Profil"}[l]||"Research & Profile"));
      PORTAL_LINKS.forEach(function(item){
        sideNodes.push(renderPortalButton(item,l,""));
      });
      sideEl.replaceChildren.apply(sideEl,sideNodes);
    }

    if(typeof window.paintDot==="function")window.paintDot();
  };

  window.buildTabs();
})();
