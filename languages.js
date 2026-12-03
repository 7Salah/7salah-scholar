/* 7Salah Scholar — قسم اللغات (الإنجليزية A1) — ملف مستقل: لا يعدّل أي ملف آخر.
   يعتمد على app.js: S, T, h, LS, uid, newDeck, deckBy, startStudy, startQuiz, TABS, VIEWS.
   كل وحدة تتحوّل إلى حزمة عادية في «حزمي»، فتعمل عليها المراجعة المتباعدة الموجودة دون أي تغيير. */
(function(){
"use strict";
if(typeof TABS==="undefined"||typeof VIEWS==="undefined"||typeof h!=="function"||typeof newDeck!=="function")return;

var DATA_URL="lang-en-a1.json",MAP_KEY="7s_lang_units",pack=null,loading=false,failed=false,openUnit=null;
var L=function(ar,en,fr){return S.lang==="ar"?ar:S.lang==="fr"?(fr||en):en};

T.ar.nLangs="اللغات";T.en.nLangs="Languages";T.fr.nLangs="Langues";
if(!TABS.some(function(x){return x[0]==="langs"}))
 TABS.push(["langs","nLangs",typeof icp==="function"?icp("languages"):"<path d='m5 8 6 6'/><path d='m4 14 6-6 2-3'/><path d='M2 5h12'/><path d='M7 2h1'/><path d='m22 22-5-10-5 10'/><path d='M14 18h6'/>"]);

function load(cb){
 if(pack)return cb();if(loading)return;loading=true;failed=false;
 fetch(DATA_URL,{cache:"no-cache"}).then(function(r){if(!r.ok)throw 0;return r.json()})
  .then(function(j){if(!j||!Array.isArray(j.units))throw 0;pack=j;loading=false;cb()})
  .catch(function(){loading=false;failed=true;cb()});
}
function esc(s){return String(s).replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}
function say(txt){try{if(!window.speechSynthesis)return;var u=new SpeechSynthesisUtterance(txt);u.lang="en-US";u.rate=.9;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}}
function deckOf(u){var id=LS.get(MAP_KEY,{})[u.id];return id?(deckBy(id)||null):null}
// كل كلمة = بطاقة (إنجليزي ← عربي) + بطاقة ملء فراغ من جملة المثال إن وُجدت الكلمة فيها
function buildCards(u){
 var src={t:"7Salah Scholar · English "+(pack.level||"A1")+" · "+u.title_en,own:1},out=[];
 u.cards.forEach(function(w){
  out.push({id:uid(),t:"q",q:w.word,a:w.ar,src:src});
  var m=w.example&&w.example.match(new RegExp("\\b"+esc(w.word)+"\\b","i"));
  if(m)out.push({id:uid(),t:"c",q:w.example.replace(m[0],"_____")+"  —  "+(w.example_ar||""),a:m[0],src:src});
 });
 return out;
}
function ensureDeck(u){
 var d=deckOf(u);if(d)return d;
 d=newDeck(L(u.title_ar,u.title_en)+" · English "+(pack.level||"A1"),buildCards(u),{emoji:"🦁"});
 var m=LS.get(MAP_KEY,{});m[u.id]=d.id;LS.set(MAP_KEY,m);
 try{award("deck")}catch(e){}
 return d;
}
function unitCard(u,i){
 var d=deckOf(u),seen=d?d.cards.filter(function(c){return c.sr}).length:0,tot=d?d.cards.length:0,
  pc=tot?Math.round(seen/tot*100):0,open=openUnit===u.id;
 var kids=[
  h("h3",{dir:"auto"},(i+1)+". "+L(u.title_ar,u.title_en)),
  h("div",{class:"meta"},u.cards.length+" "+L("كلمة","words","mots")+(d?" · "+seen+"/"+tot+" "+L("بطاقة مدروسة","cards studied","cartes étudiées"):"")),
  h("div",{class:"mini"},h("i",{style:"width:"+pc+"%"})),
  h("div",{class:"btns"},
   h("button",{class:"btn fill",onclick:function(){startStudy(ensureDeck(u).id)}},L(seen?"تابع الدراسة":"ابدأ الوحدة",seen?"Continue":"Start unit",seen?"Continuer":"Commencer")),
   d?h("button",{class:"btn",onclick:function(){startQuiz(d.id)}},L("اختبار","Quiz","Quiz")):null,
   h("button",{class:"btn",onclick:function(){openUnit=open?null:u.id;render()}},open?L("إخفاء الكلمات","Hide words","Masquer"):L("الكلمات","Words","Mots")))
 ];
 if(open)kids.push(h("div",{class:"lg-words"},u.cards.map(function(w){
  return h("div",{class:"lg-w"},
   h("button",{class:"lg-say",type:"button","aria-label":"audio",onclick:function(){say(w.word)}},typeof ic==="function"?ic("volume",{s:18}):"Audio"),
   h("div",{class:"lg-wt"},h("b",{dir:"ltr"},w.word),h("span",{dir:"auto"},w.ar),h("small",{dir:"ltr"},w.example||"")));
 })));
 return h("div",{class:"card"},kids);
}
function renderLangs(v){
 var tips=[
  L("أهلاً! أنا صلاح · خمس عشرة دقيقة يومياً تكفي. اضغط زر الصوت لتسمع النطق.","Hi! I'm Salah · Fifteen minutes a day is enough. Tap the speaker icon to hear pronunciation.","Salut ! Je suis Salah · Quinze minutes par jour suffisent. Touchez l'icône audio."),
  L("كل كلمة تأتيك مرتين: ترجمة ثم جملة بفراغ. هكذا تثبت في الذاكرة.","Every word comes twice: translation, then a fill-in-the-blank sentence.","Chaque mot revient deux fois : traduction, puis phrase à trous."),
  L("ما نسيته سيعود قريباً، وما أتقنته سيتأخر. المراجعة تعمل عنك.","What you forget returns soon; what you master comes later.","Ce que vous oubliez revient vite ; ce que vous maîtrisez revient plus tard.")];
 v.append(h("div",{class:"lg-hero"},
  h("img",{class:"lg-lion",src:"lion.png",alt:"",width:60,height:60}),
  h("div",{class:"lg-ht"},h("h1",{},L("تعلّم الإنجليزية","Learn English","Apprendre l'anglais")),
   h("p",{},L("مستوى A1 · دروس قصيرة وبطاقات تراجعها بذكاء","Level A1 · short lessons and smart-review cards","Niveau A1 · leçons courtes et cartes à révision espacée")))));
 v.append(h("div",{class:"lg-salah-row"},
  h("img",{class:"lg-salah",src:"salah-face.png",alt:"Salah",width:56,height:56}),
  h("div",{class:"lg-bubble",dir:"auto"},tips[new Date().getDate()%tips.length])));
 v.append(h("div",{class:"chips"},h("button",{class:"chip on",type:"button"},"English"),
  h("button",{class:"chip",type:"button",disabled:true},L("الفرنسية قريباً","French — soon","Français — bientôt"))));
 if(!pack){
  if(!loading&&!failed)load(function(){if(S.tab==="langs")render()});
  v.append(h("div",{class:"msg"},failed?L("تعذّر تحميل الدروس. تأكد من الإنترنت ثم أعد فتح القسم.","Could not load the lessons. Check your connection and reopen.","Impossible de charger les leçons."):L("جارٍ تحميل الدروس…","Loading lessons…","Chargement…")));
  return;
 }
 v.append(h("div",{class:"sec"},L("الوحدات","Units","Unités")));
 pack.units.forEach(function(u,i){v.append(unitCard(u,i))});
 v.append(h("div",{class:"note"},L("كل وحدة تظهر في «حزمي» كحزمة عادية، ويمكنك فتحها هناك أيضاً.","Each unit also appears in “Decks” as a normal deck.","Chaque unité apparaît aussi dans « Paquets ».")));
}
VIEWS.langs=renderLangs;
window.__lgBuildCards=function(u,p){pack=p||pack;return buildCards(u)};
})();
