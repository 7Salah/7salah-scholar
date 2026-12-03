(function(){
  var bar=document.getElementById("header-actions");
  if(!bar||document.getElementById("hmenu-btn"))return;
  var items=["theme-toggle","help","lang"]
    .map(function(i){return document.getElementById(i)}).filter(Boolean);
  if(!items.length)return;
  var lng=(document.documentElement.lang||"ar").slice(0,2);
  var L={ar:["المزيد","اللغة"],en:["More","Language"],fr:["Plus","Langue"]}[lng]||["More","Language"];
  var btn=document.createElement("button");
  btn.type="button";btn.id="hmenu-btn";btn.className="lang hbtn";
  btn.setAttribute("aria-label",L[0]);
  btn.setAttribute("aria-haspopup","true");
  btn.setAttribute("aria-expanded","false");
  btn.innerHTML='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/></svg>';
  var panel=document.createElement("div");
  panel.id="hmenu";panel.hidden=true;panel.setAttribute("role","menu");
  items.forEach(function(el){
    if(!el.getAttribute("aria-label"))el.setAttribute("aria-label",L[1]);
    panel.appendChild(el);
  });
  bar.appendChild(btn);bar.appendChild(panel);
  function close(){panel.hidden=true;btn.setAttribute("aria-expanded","false")}
  btn.addEventListener("click",function(e){
    e.stopPropagation();
    var open=panel.hidden;panel.hidden=!open;
    btn.setAttribute("aria-expanded",String(open));
  });
  panel.addEventListener("click",function(){setTimeout(close,0)});
  document.addEventListener("click",function(e){
    if(!panel.hidden&&!panel.contains(e.target))close();
  });
  document.addEventListener("keydown",function(e){if(e.key==="Escape")close()});
})();
