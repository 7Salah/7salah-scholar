/* 7SALAH Scholar — Unified Navigation (5 Essential Bottom Tabs + Clean Desktop Sidebar) */
(function(){
  "use strict";

  // Strictly 5 primary tabs on mobile bottom bar (no duplicate "More" tab)
  var MAIN=["home","res","univ","com","me"];

  var SECONDARY_IDS=["decks","library","langs","rooms","ai","play"];

  function langCode(){
    return (typeof S!=="undefined"&&S.lang)?S.lang:((document.documentElement.lang||"ar").slice(0,2));
  }

  function makeSvg(svgInner){
    return "<svg class='ic' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true' focusable='false'>"+svgInner+"</svg>";
  }

  function profileHref(handle){
    if(typeof window.unifiedProfileHref==="function")return window.unifiedProfileHref(handle);
    var p=(typeof location!=="undefined"&&location.pathname)||"/";
    var m=p.match(/^(\/7salah-scholar)(?:\/|$)/);
    if(m)return m[1]+"/?tab=profile"+(handle?"&u="+encodeURIComponent(handle):"");
    return "/profile"+(handle?"?u="+encodeURIComponent(handle):"");
  }

  function portalHref(tab){
    var p=(typeof location!=="undefined"&&location.pathname)||"/";
    var m=p.match(/^(\/7salah-scholar)(?:\/|$)/);
    if(m)return m[1]+"/?tab="+encodeURIComponent(tab);
    return "/"+tab;
  }

  function syncSidebarChrome(){
    var l=langCode();
    var cap=document.getElementById("sidebar-caption");
    if(cap)cap.textContent={ar:"التنقل الرئيسي",en:"PRIMARY NAVIGATION",fr:"NAVIGATION PRINCIPALE"}[l]||"PRIMARY NAVIGATION";
    var foot=document.getElementById("sidebar-foot");
    if(foot)foot.textContent={ar:"تعلّم · راجع · تفوّق",en:"Learn · Review · Excel",fr:"Apprendre · Réviser · Réussir"}[l]||"Learn · Review · Excel";
  }

  function navigateTabItem(id){
    if(id==="me"){
      window.location.assign(profileHref());
      return;
    }
    if(typeof go==="function")go(id);
  }

  function renderNavButton(x,cur,nd,unread,clsName){
    var b=h("button",{
      type:"button",
      class:(clsName?clsName+" ":"")+(cur===x[0]?"on":""),
      "data-tab":x[0],
      "aria-current":cur===x[0]?"page":null,
      onclick:function(){navigateTabItem(x[0]);}
    });
    b.innerHTML=makeSvg(x[2]);
    b.append(h("span",{},t(x[1])));
    if(x[0]==="decks"&&nd)b.append(h("span",{class:"dot"},nd>99?"99+":String(nd)));
    if(x[0]==="com"&&unread)b.append(h("span",{class:"dot"},unread>99?"99+":String(unread)));
    return b;
  }

  var PORTAL_LINKS=[
    {
      tab:"research",
      icon:"sparkles",
      label:{ar:"الملخصات الذكية",en:"Smart Summaries",fr:"Synthèses intelligentes"}
    }
  ];

  function renderPortalButton(item,l,clsName){
    var svgHtml=typeof icp==="function"?makeSvg(icp(item.icon)):makeSvg("<circle cx='12' cy='12' r='9'/>");
    var b=h("button",{
      type:"button",
      class:clsName||"",
      onclick:function(){window.location.assign(portalHref(item.tab));}
    });
    b.innerHTML=svgHtml;
    b.append(h("span",{},item.label[l]||item.label.en));
    return b;
  }

  window.getSecondaryNavItems=function(){
    var l=langCode();
    var list=[];
    SECONDARY_IDS.forEach(function(id){
      var x=TABS.find(function(item){return item[0]===id;});
      if(x){
        list.push({
          id:x[0],
          label:t(x[1]),
          svg:x[2],
          onClick:function(){go(x[0]);}
        });
      }
    });
    TABS.forEach(function(x){
      if(MAIN.indexOf(x[0])<0&&SECONDARY_IDS.indexOf(x[0])<0){
        list.push({
          id:x[0],
          label:t(x[1]),
          svg:x[2],
          onClick:function(){go(x[0]);}
        });
      }
    });
    PORTAL_LINKS.forEach(function(item){
      list.push({
        id:item.tab,
        label:item.label[l]||item.label.en,
        svg:typeof icp==="function"?icp(item.icon):"<circle cx='12' cy='12' r='9'/>",
        onClick:function(){window.location.assign(portalHref(item.tab));}
      });
    });
    return list;
  };

  window.buildTabs=function(){
    var cur=TABMAP[S.tab]||S.tab;
    var nd=typeof dueTotal==="function"?dueTotal():0;
    var unread=typeof unreadTotal==="function"?unreadTotal():0;
    var l=langCode();

    syncSidebarChrome();

    // 1. Mobile Bottom Bar: Strictly 5 essential tabs (Home, Search, Universities, Community, Account)
    var main=MAIN.map(function(id){return TABS.find(function(x){return x[0]===id;});}).filter(Boolean);
    var mobileNodes=main.map(function(x){
      return renderNavButton(x,cur,nd,unread,"");
    });

    var tabsEl=document.getElementById("tabs");
    if(tabsEl)tabsEl.replaceChildren.apply(tabsEl,mobileNodes);

    // 2. Desktop Sidebar: Primary 5 + Secondary Study Tools (Zero duplication)
    var sideEl=document.getElementById("side-tabs");
    if(sideEl){
      var sideNodes=[];
      main.forEach(function(x){
        sideNodes.push(renderNavButton(x,cur,nd,unread,""));
      });

      var secItems=SECONDARY_IDS.map(function(id){return TABS.find(function(x){return x[0]===id;});}).filter(Boolean);
      var extra=TABS.filter(function(x){return MAIN.indexOf(x[0])<0&&SECONDARY_IDS.indexOf(x[0])<0;});
      var allTools=secItems.concat(extra);
      if(allTools.length||PORTAL_LINKS.length){
        sideNodes.push(h("div",{class:"sidebar-group-title"},{ar:"أدوات الدراسة والبحث",en:"Study & Research Tools",fr:"Outils d'étude"}[l]||"Tools"));
        allTools.forEach(function(x){
          sideNodes.push(renderNavButton(x,cur,nd,unread,""));
        });
        PORTAL_LINKS.forEach(function(item){
          sideNodes.push(renderPortalButton(item,l,""));
        });
      }
      sideEl.replaceChildren.apply(sideEl,sideNodes);
    }

    if(typeof window.refreshHeaderToolsMenu==="function")window.refreshHeaderToolsMenu();
    if(typeof window.paintDot==="function")window.paintDot();
  };

  window.buildTabs();
})();
