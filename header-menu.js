(function(){
  var bar=document.getElementById("header-actions");
  if(!bar||document.getElementById("hmenu-btn"))return;
  var items=["theme-toggle","help","lang"]
    .map(function(i){return document.getElementById(i)}).filter(Boolean);
  if(!items.length)return;

  function lng(){
    return ((typeof S!=="undefined"&&S.lang)||document.documentElement.lang||"ar").slice(0,2);
  }
  function labels(){
    var l=lng();
    return {
      ar:["أدوات وتفضيلات","اللغة","أدوات الدراسة"],
      en:["Tools & Preferences","Language","Study Tools"],
      fr:["Outils & Préférences","Langue","Outils d'étude"]
    }[l]||["Tools & Preferences","Language","Study Tools"];
  }

  var L=labels();
  var btn=document.createElement("button");
  btn.type="button";btn.id="hmenu-btn";btn.className="lang hbtn";
  btn.setAttribute("aria-label",L[0]);
  btn.setAttribute("aria-haspopup","true");
  btn.setAttribute("aria-expanded","false");
  btn.innerHTML='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/></svg>';

  var panel=document.createElement("div");
  panel.id="hmenu";panel.hidden=true;panel.setAttribute("role","menu");

  var toolsWrap=document.createElement("div");
  toolsWrap.className="hmenu-tools";
  var divider=document.createElement("div");
  divider.className="hmenu-sep";
  var sysWrap=document.createElement("div");
  sysWrap.className="hmenu-sys";

  items.forEach(function(el){
    if(!el.getAttribute("aria-label"))el.setAttribute("aria-label",L[1]);
    sysWrap.appendChild(el);
  });

  panel.appendChild(toolsWrap);
  panel.appendChild(divider);
  panel.appendChild(sysWrap);

  bar.appendChild(btn);bar.appendChild(panel);

  window.refreshHeaderToolsMenu=function(){
    var curL=labels();
    btn.setAttribute("aria-label",curL[0]);
    toolsWrap.textContent="";
    var list=typeof window.getSecondaryNavItems==="function"?window.getSecondaryNavItems():[];
    if(!list.length){
      toolsWrap.hidden=true;
      divider.hidden=true;
      return;
    }
    toolsWrap.hidden=false;
    divider.hidden=false;
    var cap=document.createElement("div");
    cap.className="hmenu-cap";
    cap.textContent=curL[2];
    toolsWrap.appendChild(cap);
    var curTab=(typeof S!=="undefined"&&((typeof TABMAP!=="undefined"&&TABMAP[S.tab])||S.tab))||"";
    list.forEach(function(item){
      var b=document.createElement("button");
      b.type="button";
      b.className="hmenu-item"+(curTab===item.id?" on":"");
      b.setAttribute("role","menuitem");
      b.innerHTML='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+item.svg+'</svg><span></span>';
      b.querySelector("span").textContent=item.label;
      b.addEventListener("click",function(){
        close();
        item.onClick();
      });
      toolsWrap.appendChild(b);
    });
  };

  function close(){panel.hidden=true;btn.setAttribute("aria-expanded","false")}
  btn.addEventListener("click",function(e){
    e.stopPropagation();
    if(typeof window.refreshHeaderToolsMenu==="function")window.refreshHeaderToolsMenu();
    var open=panel.hidden;panel.hidden=!open;
    btn.setAttribute("aria-expanded",String(open));
  });
  panel.addEventListener("click",function(){setTimeout(close,0)});
  document.addEventListener("click",function(e){
    if(!panel.hidden&&!panel.contains(e.target)&&e.target!==btn)close();
  });
  document.addEventListener("keydown",function(e){if(e.key==="Escape")close()});
})();
