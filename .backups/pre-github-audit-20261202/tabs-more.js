(function(){
  var MAIN=["home","decks","com","ai"];
  function lbl(){return{ar:"المزيد",en:"More",fr:"Plus"}[S.lang]||"More"}
  function closeSheet(){var s=document.getElementById("msheet");if(s)s.remove()}
  function openSheet(rest,cur){
    closeSheet();
    var wrap=h("div",{id:"msheet",class:"msheet",onclick:function(e){if(e.target===wrap)closeSheet()}},
      h("div",{class:"mpanel",role:"dialog"},
        h("div",{class:"mgrab"}),
        h("div",{class:"mgrid"},rest.map(function(x){
          var b=h("button",{type:"button",class:"mtile"+(cur===x[0]?" on":""),
            onclick:function(){closeSheet();go(x[0])}});
          b.innerHTML="<svg viewBox='0 0 24 24'>"+x[2]+"</svg>";
          b.append(h("span",{},t(x[1])));
          return b;
        }))));
    document.body.append(wrap);
  }
  window.buildTabs=function(){
    var cur=TABMAP[S.tab]||S.tab,nd=dueTotal();
    var main=MAIN.map(function(id){return TABS.find(function(x){return x[0]===id})}).filter(Boolean);
    var rest=TABS.filter(function(x){return MAIN.indexOf(x[0])<0});
    var nodes=main.map(function(x){
      var b=h("button",{class:cur===x[0]?"on":"",onclick:function(){closeSheet();go(x[0])}});
      b.innerHTML="<svg viewBox='0 0 24 24'>"+x[2]+"</svg>";
      b.append(h("span",{},t(x[1])));
      if(x[0]==="decks"&&nd)b.append(h("span",{class:"dot"},nd>99?"99+":nd));
      return b;
    });
    if(rest.length){
      var on=rest.some(function(x){return x[0]===cur});
      var m=h("button",{type:"button",class:on?"on":"",onclick:function(){openSheet(rest,cur)}});
      m.innerHTML="<svg viewBox='0 0 24 24'><rect x='3.5' y='3.5' width='7' height='7' rx='1.8'/><rect x='13.5' y='3.5' width='7' height='7' rx='1.8'/><rect x='3.5' y='13.5' width='7' height='7' rx='1.8'/><rect x='13.5' y='13.5' width='7' height='7' rx='1.8'/></svg>";
      m.append(h("span",{},lbl()));
      nodes.push(m);
    }
    var tabs=document.getElementById("tabs");
    tabs.replaceChildren.apply(tabs,nodes);
  };
  window.buildTabs();
})();
