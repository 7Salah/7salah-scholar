function authMsg(err){const m=String((err&&err.message)||err||"").toLowerCase(),c=err&&(err.status||err.code);
 if(c===429||/rate limit|too many|over_email|security purposes/.test(m))return "تجاوزتَ عدد المحاولات المسموح مؤقتًا. انتظر بضع دقائق ثم حاول مجددًا.";
 if(/invalid login|invalid credentials/.test(m))return "البريد أو كلمة المرور غير صحيحة.";
 if(/not confirmed/.test(m))return "لم يُؤكَّد بريدك بعد. افتح رسالة التأكيد في بريدك ثم سجّل الدخول.";
 if(/already registered|already been registered|user_already_exists/.test(m))return "هذا البريد مسجّل من قبل. جرّب تسجيل الدخول.";
 if(/password/.test(m)&&/(short|least|weak|characters)/.test(m))return "كلمة المرور ضعيفة أو قصيرة. استخدم 8 أحرف على الأقل.";
 return (err&&err.message)||"تعذّر إكمال العملية.";}

// المجتمع الأكاديمي العالمي: منشورات وتفريغات محاضرات وحزم بطاقات وطلبات تواصل ومجموعات
const SC={blocked:new Set(),sb:null,user:null,me:null,view:"feed",kind:"",field:"",uid:null,q:"",showFilters:false,netMode:"dir"};
window.SC=SC;
Object.assign(T.ar,{nCom:"المجتمع"});
Object.assign(T.en,{nCom:"Community"});
Object.assign(T.fr,{nCom:"Communauté"});
TABS.splice(4,0,["com","nCom",icp("users")]);
VIEWS.com=renderCom;buildTabs();

const sTr=(a,e,f)=>S.lang==="ar"?a:S.lang==="fr"?(f||e):e;
const okU=u=>/^https:\/\//i.test(u||"");
const UUID_RX=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid=v=>typeof v==="string"&&UUID_RX.test(v.trim());
const cancelB=m=>h("div",{class:"acts"},h("button",{class:"btn",type:"button",onclick:()=>m.remove()},t("cancel")));

let _lp=null;
const loadSb=()=>{
 if(!(window.SUPA&&SUPA.url&&SUPA.key))return Promise.reject(new Error("no-supa"));
 return _lp||(_lp=new Promise((ok,no)=>{
  const s=document.createElement("script");
  s.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js";
  s.onload=async()=>{
   SC.sb=supabase.createClient(SUPA.url,SUPA.key);
   await setUser((await SC.sb.auth.getSession()).data.session);
   if(window.startNotif)startNotif();
   SC.sb.auth.onAuthStateChange((_e,ss)=>{
    setTimeout(async()=>{await setUser(ss);if(window.startNotif)startNotif();if(S.tab==="com")render()},0);
   });
   ok();
  };
  s.onerror=()=>{_lp=null;no()};
  document.head.append(s);
 }));
};

async function setUser(ss){
 SC.user=ss?ss.user:null;SC.me=null;SC.blocked=new Set();
 if(SC.user&&SC.sb){
  try{
   const pr=await SC.sb.from("profiles").select("id,username,name,full_name,field,university,avatar_url,verified,academic_level,level_set,level_verified,hide_rank,points,is_admin").eq("id",SC.user.id).maybeSingle();
   if(!pr.error)SC.me=pr.data||null;
  }catch(_){}
  try{
   const bl=await SC.sb.from("blocks").select("blocked").eq("blocker",SC.user.id);
   if(!bl.error&&Array.isArray(bl.data))SC.blocked=new Set(bl.data.map(x=>x.blocked));
  }catch(_){}
 }
 if(window.Net)try{Net.syncDirectory()}catch(_){}
}

function renderCom(v){
 if(window.SUPA&&SUPA.url&&SUPA.key&&!SC.sb){
  loadSb().then(()=>{if(S.tab==="com")render()}).catch(()=>{});
 }
 v.replaceChildren();
 comBody(v);
 if(SC.view==="chat")return;
 if(window.connBanner&&SC.sb)connBanner(v);
}

function comNav(u){
 const unread=typeof unreadTotal==="function"?unreadTotal():0,V=SC.view||"feed";
 const reqCount=(window.Net&&Net.incomingCount)||0;
 const isAdmin=Boolean(window.__7SALAH_IS_ADMIN__);
 const isFeed=V==="feed"||V==="search"||V==="post";
 const isNet=V==="net"||V==="rank";
 const isChats=V==="chats"||V==="chat";

 const tabBtn=(icon,label,on,fn,badge)=>h("button",{
  class:"ctab"+(on?" on":""),
  type:"button",
  "aria-current":on?"page":null,
  onclick:fn
 },ic(icon),h("span",{},label),badge?h("i",{class:"cbadge"},badge>99?"99+":String(badge)):null);

 const tabs=[
  tabBtn("home",sTr("المنشورات والنقاشات","Posts & Discussions","Publications"),isFeed,()=>{SC.view="feed";render()}),
  tabBtn("users",sTr("الباحثون","Researchers","Chercheurs"),isNet,()=>{SC.view="net";render()},reqCount),
  tabBtn("message",sTr("المجموعات والغرف","Groups & Rooms","Groupes & Salles"),isChats,()=>{SC.view="chats";render()},unread)
 ];
 if(isAdmin){
  tabs.push(tabBtn("shield",sTr("الإدارة","Admin","Admin"),V==="admin",()=>{SC.view="admin";render()}));
 }

 return h("nav",{class:"cnav-bar","aria-label":sTr("المجتمع","Community","Communauté")},
  h("div",{class:"cnav-tabs",style:"--n:"+tabs.length},tabs),
  h("div",{class:"cnav-right"},
   h("button",{class:"cpost-sm",type:"button",onclick:postModal},ic("plus"),h("span",{},sTr("نشر","Post","Publier")))
  )
 );
}

function comBody(v){
 const u=SC.user;
 if(window.stopChat)stopChat();
 if(SC.view!=="chat")v.append(comNav(u));
 if(SC.view==="net")return netView(v);
 if(SC.view==="rank")return typeof rankView==="function"&&rankView(v);
 if(SC.view==="chats")return chatList(v);
 if(SC.view==="admin")return typeof adminView==="function"&&adminView(v);
 if(SC.view==="search")return searchView(v);
 if(SC.view==="chat")return chatRoom(v);

 const activeCount=(SC.field?1:0)+(SC.kind?1:0);
 const searchInp=h("input",{
  class:"cin csearch-in",
  type:"search",
  placeholder:sTr("ابحث عن باحث أو تخصص أو منشور…","Search researchers, fields, or posts…","Rechercher…"),
  value:SC.q||"",
  enterkeyhint:"search",
  onkeydown:e=>{
   if(e.key==="Enter"){
    const q=(typeof sq==="function"?sq(searchInp.value):searchInp.value.trim());
    if(q.length<2)return toast(sTr("اكتب حرفين على الأقل","Enter at least 2 characters","Au moins 2 caractères"));
    SC.q=q;SC.view="search";render();
   }
  }
 });

 const filterBtn=h("button",{
  class:"cfilter-toggle"+(SC.showFilters||activeCount?" on":""),
  type:"button",
  "aria-expanded":SC.showFilters?"true":"false",
  onclick:()=>{SC.showFilters=!SC.showFilters;render()}
 },
  ic("sliders",{s:16}),
  h("span",{},sTr("تصفية","Filter","Filtrer")),
  activeCount?h("i",{class:"cfilter-count"},String(activeCount)):null
 );

 const trBtnTop=h("button",{
  class:"ibtn",
  type:"button",
  title:sTr("لغة الترجمة","Translate language","Langue"),
  "aria-label":sTr("لغة الترجمة","Translate language","Langue"),
  onclick:trModal
 },ic("globe"));

 v.append(h("div",{class:"csearch-row"},searchInp,filterBtn,trBtnTop));

 const quickTypes=[
  ["",sTr("الكل","All","Tout")],
  ["moment",sTr("✨ اللحظات الجامعية","✨ Campus Moments","✨ Moments campus")],
  ["research",sTr("أبحاث","Research","Recherches")],
  ["question",sTr("أسئلة","Questions","Questions")],
  ["deck",sTr("بطاقات","Decks","Fiches")]
 ];
 v.append(h("div",{class:"tscroll cfilter-chips",style:"margin:8px 0 6px;padding:0 2px"},
  quickTypes.map(([k,lbl])=>h("button",{
   class:"tchip"+(SC.kind===k?" on":""),
   type:"button",
   onclick:()=>{SC.kind=k;render();}
  },lbl))
 ));

 v.append(h("div",{class:"com-moment-cta"},
  h("div",{class:"com-moment-copy"},
   h("b",{},ic("sparkles",{s:16,cls:"gold"})," ",sTr("اللحظات الجامعية","Campus Moments","Moments campus")),
   h("div",{class:"meta"},sTr("شارك لقطات الدراسة، المختبرات، والأنشطة الجامعية بصورة أو فيديو قصير.","Share study snapshots, labs, and campus initiatives via photo or short video.","Partagez vos moments universitaires en photo ou vidéo courte."))
  ),
  h("button",{class:"pri",type:"button",onclick:()=>postModal("moment")},ic("camera",{s:16})," ",sTr("نشر لحظة جامعية","Share Moment","Partager"))
 ));

 // Influencers Spotlight Strip ("الطلبة المؤثرون والمبادرون")
 const infHost=h("div",{});
 v.append(infHost);
 if(window.Net){
  Net.apiGet("/api/community/influencers?limit=8").then(res=>{
   if(S.tab!=="com"||SC.view!=="feed")return;
   const infs=Array.isArray(res&&res.influencers)?res.influencers:[];
   if(!infs.length)return;
   infHost.replaceChildren(
    h("section",{class:"influencer-rail","aria-label":sTr("الطلبة المؤثرون والمبادرون","Influential & Initiative Students","Étudiants influents")},
     h("div",{class:"influencer-head"},
      h("b",{},ic("award",{s:16,cls:"gold"})," ",sTr("الطلبة المؤثرون والمبادرون","Influential & Initiative Students","Étudiants influents")),
      h("button",{class:"dash-link",type:"button",onclick:()=>{SC.view="net";SC.netMode="rank";render();}},sTr("الترتيب الكامل","Full Leaderboard","Classement"))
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
        h("small",{dir:"auto"},[inf.university,inf.momentsCount?sTr(inf.momentsCount+" لحظة",inf.momentsCount+" moments",inf.momentsCount+" moments"):""].filter(Boolean).join(" · ")||("@"+(inf.handle||"scholar"))),
        h("span",{class:"inf-score"},sTr("تأثير "+inf.impactScore,"Impact "+inf.impactScore,"Impact "+inf.impactScore))
       )
      ))
     )
    )
   );
  }).catch(()=>{});
 }

 if(SC.showFilters){
  const pick=k=>()=>{SC.kind=k;render()};
  const TK=[
   ["","layers",sTr("الكل","All","Tout")],
   ["moment","sparkles",sTr("اللحظات الجامعية","Campus Moments","Moments campus")],
   ["post","message",sTr("نقاشات","Discussions","Discussions")],
   ["question","help",sTr("أسئلة علمية","Questions","Questions")],
   ["research","file-text",sTr("أبحاث","Research","Recherches")],
   ["deck","cards",sTr("حزم بطاقات","Flashcards","Fiches")],
   ["transcript","headphones",sTr("تفريغ محاضرات","Transcripts","Transcriptions")],
   ["experience","flask",sTr("تجارب","Experiments","Expériences")],
   ["video","video",sTr("فيديو","Video","Vidéo")]
  ];
  const panel=h("div",{class:"cfilter-panel"},
   u?h("div",{class:"seg",style:"margin:0 0 8px",role:"tablist"},[["foryou","sparkles",sTr("لك","For You","Pour vous")],["","layers",sTr("الكل","All","Tout")],["following","user-plus",sTr("متابَعوني","Following","Abonnements")]].map(([k,i,n])=>h("button",{role:"tab","aria-selected":SC.kind===k?"true":"false",class:SC.kind===k?"on":"",onclick:pick(k)},ic(i),n))):null,
   window.Net?h("div",{class:"cfilter-group"},
    h("label",{class:"cfilter-lbl"},sTr("التخصص","Discipline","Discipline")),
    h("div",{class:"tscroll cfilter-chips"},Net.DISCIPLINES.map(d=>h("button",{class:"tchip"+(SC.field===d.id?" on":""),type:"button",onclick:()=>{SC.field=d.id;render()}},d[S.lang]||d.en)))
   ):null,
   h("div",{class:"cfilter-group"},
    h("label",{class:"cfilter-lbl"},sTr("نوع المنشور","Post type","Type")),
    h("div",{class:"tscroll cfilter-chips"},TK.map(([k,i,n])=>h("button",{class:"tchip"+(SC.kind===k?" on":""),type:"button",onclick:pick(k)},ic(i),n)))
   ),
   activeCount?h("div",{style:"display:flex;justify-content:flex-end;margin-top:6px"},
    h("button",{class:"btn",type:"button",onclick:()=>{SC.field="";SC.kind="";render()}},sTr("إعادة ضبط التصفية","Reset filters","Réinitialiser"))
   ):null
  );
  v.append(panel);
 }

 if(u&&typeof storiesBar==="function")v.append(storiesBar());

 const box=h("div",{});v.append(box);
 if(SC.kind==="foryou"&&u&&SC.sb)loadForYou(box);
 else if(SC.kind==="topdecks"&&SC.sb)loadTopDecks(box);
 else if(SC.kind==="following"&&u&&SC.sb)Promise.resolve(SC.sb.from("follows").select("followee").eq("follower",u.id)).then(r=>loadPosts(box,{uids:((r&&r.data)||[]).map(x=>x.followee)})).catch(()=>loadPosts(box,{kind:"",field:SC.field||""}));
 else loadPosts(box,{kind:SC.kind&&SC.kind!=="following"&&SC.kind!=="foryou"?SC.kind:"",field:SC.field||""});
}

const av=(p,n)=>{
 const d=h("div",{class:"cav",style:"width:"+n+"px;height:"+n+"px;font-size:"+Math.round(n*.46)+"px"});
 if(p&&p.avatar_url&&(typeof SUPA==="undefined"||p.avatar_url.startsWith(SUPA.url+"/")||/^https:\/\//.test(p.avatar_url)))d.append(h("img",{src:p.avatar_url,alt:""}));
 else d.textContent=((p&&(p.name||p.username))||"?").slice(0,1).toUpperCase();
 return d;
};

function vid(u){
 const m=(u||"").match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/);
 return m?h("iframe",{class:"cvid",src:"https://www.youtube-nocookie.com/embed/"+m[1],allowfullscreen:"",loading:"lazy"}):(okU(u)?h("a",{class:"btn",href:u,target:"_blank",rel:"noopener noreferrer"},"▶ "+sTr("مشاهدة الفيديو","Watch video","Voir la vidéo")):null);
}

// Dual-source community post loader (merges collaborative server feed + Supabase posts)
async function loadPosts(box,f){
 f=f||{};
 if(typeof window.skCards==="function")box.replaceChildren(window.skCards(3));
 const items=[];
 // 1) Load collaborative server posts (/api/community/feed)
 if(window.Net&&!f.uids&&!f.ids){
  try{
   const qs=new URLSearchParams();
   if(f.field)qs.set("field",f.field);
   if(f.kind)qs.set("kind",f.kind);
   if(f.q)qs.set("q",f.q);
   const res=await Net.apiGet("/api/community/feed?"+qs.toString());
   (res.posts||[]).forEach(sp=>{
    if(f.uid&&sp.userId!==f.uid)return;
    items.push({
     id:sp.id,
     _server:true,
     user_id:sp.userId,
     kind:sp.kind,
     topic:sp.field,
     title:sp.title,
     body:sp.body,
     doi:sp.doi,
     video_url:sp.videoUrl,
     media_url:sp.mediaUrl,
     media_type:sp.mediaType,
     _views:Number(sp.views)||0,
     _pinned:Boolean(sp.pinned),
     deckPayload:sp.deckPayload,
     transcriptPayload:sp.transcriptPayload,
     created_at:new Date(sp.createdAt).toISOString(),
     _likes:sp.likes||[],
     _comments:sp.comments||[],
     profiles:{
      id:sp.userId,
      username:sp.authorHandle,
      name:sp.authorName,
      field:sp.authorField,
      university:sp.authorUniversity,
      authorAvatar:sp.authorAvatar
     }
    });
   });
  }catch(e){}
 }

 // 2) Load Supabase posts if configured, reachable, and uid filter (if any) is a valid UUID
 const canQuerySupa=SC.sb&&f.kind!=="transcript"&&f.kind!=="moment"&&(!f.uid||isUuid(f.uid));
 if(canQuerySupa){
  try{
   const mk=tp=>{
    let q=SC.sb.from("posts").select("*,likes(count),comments(count)").order("created_at",{ascending:false}).limit(f.limit||25);
    if(f.kind)q=f.kind==="post"?q.in("kind",["post","quote"]):q.eq("kind",f.kind);
    if(f.field&&tp)q=q.ilike("topic","*"+f.field+"*");
    if(f.q)q=q.neq("kind","repost");
    if(f.ids){const validIds=(f.ids||[]).filter(isUuid);q=q.in("id",validIds.length?validIds:["00000000-0000-0000-0000-000000000000"])}
    if(f.uid)q=q.eq("user_id",f.uid);
    if(f.uids){const validUids=(f.uids||[]).filter(isUuid);q=q.in("user_id",validUids.length?validUids:["00000000-0000-0000-0000-000000000000"])}
    if(f.q)q=q.or("title.ilike.*"+f.q+"*,body.ilike.*"+f.q+"*"+(tp?",topic.ilike.*"+f.q+"*":""));
    return q;
   };
   let {data,error}=await mk(true);
   if(error&&(f.q||f.field)&&/topic/i.test(error.message||""))({data,error}=await mk(false));
   if(!error&&data){
    if(f.rank)data=f.rank(data).slice(0,30);
    const ids=[...new Set(data.map(p=>p.user_id))].filter(isUuid);
    if(ids.length){
     const pr=await SC.sb.from("profiles").select("id,username,name,avatar_url,verified,is_teacher,field,university").in("id",ids),m={};
     (pr.data||[]).forEach(x=>m[x.id]=x);
     data.forEach(p=>p.profiles=m[p.user_id]||null);
    }
    if(window.xPrep){try{await xPrep(data)}catch(e){}data=data.filter(p=>!(p.thread_pos>1&&!f.q)&&!p._hide)}
    const mine=new Set();
    if(SC.user&&data.length){
     ((await SC.sb.from("likes").select("post_id").eq("user_id",SC.user.id).in("post_id",data.map(p=>p.id))).data||[]).forEach(x=>mine.add(x.post_id));
    }
    data.forEach(p=>{p._liked=mine.has(p.id);items.push(p)});
   }
  }catch(e){}
 }

 items.sort((a,b)=>(b._pinned?1:0)-(a._pinned?1:0)||new Date(b.created_at)-new Date(a.created_at));
 const visible=items.filter(p=>!SC.blocked.has(p.user_id));
 box.replaceChildren();
 if(!visible.length){
  box.append(h("div",{class:"card cempty"},
   ic("users",{s:32}),
   h("b",{},sTr("لا منشورات مطابقة بعد","No matching posts yet","Aucune publication")),
   h("div",{class:"meta"},sTr("شارك أول سؤال علمي، لحظة جامعية، أو حزمة بطاقات مع زملائك.","Share the first scholarly inquiry, Campus Moment, or flashcard deck.","Partagez la première publication."))
  ));
  return;
 }
 visible.forEach((p,idx)=>{
  const c=postCard(p,!!p._liked);
  c.classList.add("stagger-in");
  c.style.setProperty("--st-i",String(idx));
  if(p._why)c.prepend(h("div",{class:"meta",style:"font-size:12px;opacity:.75;margin-bottom:4px"},p._why));
  box.append(c);
 });
}

function serverDeckWidget(p){
 const d=p.deckPayload;if(!d||!Array.isArray(d.cards)||!d.cards.length)return null;
 return h("div",{class:"card",style:"padding:12px;margin:8px 0;border:1px dashed rgba(213,168,62,.6)"},
  h("div",{style:"display:flex;gap:10px;align-items:center"},
   h("span",{style:"font-size:30px"},String(d.emoji||"📘").slice(0,4)),
   h("div",{},h("b",{dir:"auto"},d.title||p.title),h("div",{class:"meta"},"🃏 "+d.cards.length+" "+t("cards")))
  ),
  h("ol",{class:"meta",dir:"auto",style:"margin:8px 0;padding-inline-start:20px"},d.cards.slice(0,3).map(c=>h("li",{},String(c.q||"").slice(0,110)))),
  h("div",{class:"btns"},
   h("button",{class:"btn fill",type:"button",onclick:()=>{newDeck(d.title||p.title,d.cards.map(c=>Object.assign({},c,{id:uid(),sr:undefined})),{emoji:d.emoji||"📘"});toast(t("qDeckSaved"))}},ic("download"),sTr("أضف إلى حزمي","Save to My Decks","Enregistrer")),
   window.openRoomCreator?h("button",{class:"btn",type:"button",onclick:()=>openRoomCreator({title:sTr("مناقشة: ","Review: ","Révision : ")+(d.title||p.title),field:p.topic||"",linkedItem:{kind:"deck",title:d.title||p.title,emoji:d.emoji||"📘",index:0,revealed:false,cards:d.cards.slice(0,40)}})},ic("video"),sTr("ناقش في غرفة فيديو","Discuss in Video Room","Salle vidéo")):null
  )
 );
}

function transcriptWidget(p){
 const tr=p.transcriptPayload;if(!tr)return null;
 const segs=Array.isArray(tr.segments)?tr.segments:[];
 const pts=Array.isArray(tr.summaryPoints)?tr.summaryPoints:[];
 const cards=Array.isArray(tr.cards)?tr.cards:[];
 return h("div",{class:"card transcript-card"},
  h("div",{class:"transcript-head"},
   h("b",{dir:"auto"},ic("headphones",{s:16,cls:"gold"})," ",tr.title||p.title),
   tr.confidence!=null?h("span",{class:"badge g"},tr.confidence+"% "+sTr("دقة التفريغ","Confidence","Confiance")):null
  ),
  tr.lang?h("div",{class:"meta"},tr.lang+(tr.durationMin?" · "+tr.durationMin+" "+sTr("د","min","min"):"")):null,
  pts.length?h("ul",{class:"transcript-pts",dir:"auto"},pts.slice(0,4).map(x=>h("li",{},x))):null,
  segs.length?h("div",{class:"transcript-segs"},segs.slice(0,3).map(sg=>h("p",{dir:"auto"},
   sg.t!=null?h("span",{class:"lec-t"},pad(Math.floor(sg.t/60))+":"+pad(Math.floor(sg.t%60))):null," ",sg.text
  ))):null,
  h("div",{class:"btns"},
   cards.length?h("button",{class:"btn fill",type:"button",onclick:()=>{
    newDeck(tr.title||p.title,cards.map(c=>({id:uid(),t:"q",q:c.q,a:c.a,src:{t:tr.title||p.title,own:1}})),{emoji:"🎙️"});
    toast(t("qDeckSaved"));
   }},ic("cards"),sTr("حفظ البطاقات ("+cards.length+")","Import Cards ("+cards.length+")","Importer ("+cards.length+")")):null,
   window.openRoomCreator?h("button",{class:"btn",type:"button",onclick:()=>openRoomCreator({title:tr.title||p.title,field:p.topic||"",linkedItem:Object.assign({kind:"transcript"},tr)})},ic("video"),sTr("مراجعة في غرفة فيديو","Review in Video Room","Salle vidéo")):null
  )
 );
}

function postCard(p,liked){
 const a=p.profiles||{};
 const isSrv=!!p._server;
 const myId=window.Net?Net.ensurePeerId():(SC.user&&SC.user.id);
 const cnt=x=>isSrv?(x==="likes"?(p._likes||[]).length:(p._comments||[]).length):((p[x]&&p[x][0]&&p[x][0].count)||0);
 let lk=cnt("likes"),lked=isSrv?(p._likes||[]).includes(myId):liked;

 const lb=h("button",{class:"pbtn like","aria-label":sTr("إعجاب","Like","J'aime")}),cb=h("div",{}),tr=h("div",{class:"trout",dir:"auto"});
 const paint=()=>{lb.className="pbtn like"+(lked?" on":"");lb.setAttribute("aria-pressed",lked?"true":"false");lb.replaceChildren(ic("heart",{fill:lked}),h("span",{},String(lk)))};
 paint();

 lb.onclick=async()=>{
  if(isSrv){
   try{
    const res=await Net.apiPost("/api/community/posts/"+encodeURIComponent(p.id)+"/like",{userId:myId});
    p._likes=res.likes||[];lk=p._likes.length;lked=p._likes.includes(myId);paint();
   }catch(_){}
   return;
  }
  if(!SC.user||!SC.sb)return authModal();
  lked=!lked;lk+=lked?1:-1;paint();
  try{
   const r=lked?await SC.sb.from("likes").insert({post_id:p.id,user_id:SC.user.id}):await SC.sb.from("likes").delete().match({post_id:p.id,user_id:SC.user.id});
   if(r.error)throw r.error;
  }catch(_){lked=!lked;lk+=lked?1:-1;paint()}
 };

 const own=(isSrv&&p.user_id===myId)||(SC.user&&SC.user.id===p.user_id);
 const K={
  moment:["sparkles",sTr("✨ لحظة جامعية","✨ Campus Moment","✨ Moment campus")],
  post:["message",sTr("نقاش","Discussion","Discussion")],
  question:["help",sTr("سؤال","Question","Question")],
  deck:["cards",sTr("حزمة","Deck","Paquet")],
  transcript:["headphones",sTr("تفريغ محاضرة","Transcript","Transcription")],
  research:["file-text",sTr("بحث","Research","Recherche")],
  experience:["flask",sTr("تجربة","Experiment","Expérience")],
  video:["video",sTr("فيديو","Video","Vidéo")],
  lesson:["cap",sTr("مادة تعليمية","Lesson","Cours")]
 },kk=K[p.kind];
 const tb=trBtn(()=>p.title+(p.body?"\n\n"+p.body:""),tr,"pbtn");tb.setAttribute("aria-label",sTr("ترجمة","Translate","Traduire"));

 const extra=p.deckPayload?serverDeckWidget(p):p.transcriptPayload?transcriptWidget(p):null;
 const mediaBox=p.media_url?h("div",{class:"moment-media"},
  p.media_type==="video"
   ?h("video",{src:p.media_url,controls:"",playsinline:"",preload:"metadata"})
   :h("img",{src:p.media_url,alt:p.title||sTr("لحظة جامعية","Campus Moment","Moment campus"),loading:"lazy"})
 ):null;

 const viewsSpan=isSrv?h("span",{class:"pviews",title:sTr("المشاهدات","Views","Vues")},ic("eye",{s:14}),h("span",{},String(p._views||0))):null;

 const shareBtn=h("button",{class:"pbtn","aria-label":sTr("مشاركة","Share","Partager"),onclick:async()=>{
  const url=typeof window.unifiedProfileHref==="function"
   ?(location.origin+window.unifiedProfileHref(a.username||a.id||p.user_id))
   :location.href;
  try{
   if(navigator.share){await navigator.share({title:p.title||"7Salah Scholar",url});return;}
  }catch(e){if(e&&e.name==="AbortError")return;}
  try{if(navigator.clipboard)await navigator.clipboard.writeText(url);}catch(_){}
  toast(sTr("تم نسخ الرابط ✓","Link copied ✓","Lien copié ✓"));
 }},ic("share"));

 const cardEl=h("article",{class:"card post"+(p._pinned?" is-pinned":""),"data-pid":p.id},
  h("div",{class:"phead"},
   h("div",{class:"phd",onclick:()=>openProf(a.id||p.user_id)},av(a,44),
    h("div",{class:"pwho"},
     h("b",{dir:"auto"},(a.name||a.username||"?"),a.verified?h("span",{class:"premium-badge","aria-label":sTr("حساب موثّق","Verified","Vérifié")},ic("check",{w:2.6})):null,a.is_teacher?h("span",{class:"teacher-badge"},ic("cap"),sTr("أستاذ","Professor","Professeur")):null,p._pinned?h("span",{class:"pinned-badge"},sTr("📌 مثبّت","📌 Pinned","📌 Épinglé")):null),
     h("div",{class:"meta"},h("span",{class:"ltr-handle"},"@"+(a.username||"")),p.topic?" · "+Net.discLabel(p.topic):""," · "+new Date(p.created_at).toLocaleDateString(S.lang))
    )
   ),
   h("span",{class:"kchip"},kk?[ic(kk[0]),kk[1]]:p.kind)
  ),
  h("h3",{dir:"auto"},p.title),
  p.body?h("div",{class:"pbody",dir:"auto"},p.body):null,
  mediaBox,
  extra,
  tr,
  p.doi?h("div",{class:"btns"},h("a",{class:"btn",href:"https://doi.org/"+encodeURI(p.doi),target:"_blank",rel:"noopener noreferrer"},ic("link"),"DOI: "+p.doi)):null,
  vid(p.video_url),
  h("div",{class:"pfoot"},
   h("div",{class:"pacts"},
    lb,
    h("button",{class:"pbtn","data-k":"com","aria-label":sTr("التعليقات","Comments","Commentaires"),onclick:()=>cb.childNodes.length?cb.replaceChildren():loadComments(p,cb)},ic("message"),h("span",{},String(cnt("comments")))),
    viewsSpan,
    tb,
    shareBtn
   ),
   own?h("button",{class:"pbtn danger","aria-label":sTr("حذف","Delete","Supprimer"),onclick:async()=>{
    if(!confirm(sTr("حذف المنشور؟","Delete this post?","Supprimer ?")))return;
    try{
     if(isSrv){await Net.apiDel("/api/community/posts/"+encodeURIComponent(p.id)+"?userId="+encodeURIComponent(myId));render();return}
     if(SC.sb){
      if(p.file_path)await SC.sb.storage.from("posts").remove([p.file_path]).catch(()=>{});
      await SC.sb.from("posts").delete().eq("id",p.id);
     }
     render();
    }catch(_){toast(sTr("تعذر حذف المنشور مؤقتًا.","Could not delete post right now.","Suppression impossible"))}
   }},ic("trash")):
   (!isSrv?h("button",{class:"pbtn","aria-label":sTr("إبلاغ","Report","Signaler"),onclick:()=>reportModal({post_id:p.id,target_user:p.user_id})},ic("flag")):null)
  ),
  cb
 );

 // Deduplicated real view recording when post is visible on screen
 if(isSrv&&typeof IntersectionObserver!=="undefined"){
  window.__7sViewedPosts=window.__7sViewedPosts||new Set();
  if(!window.__7sViewedPosts.has(p.id)){
   const obs=new IntersectionObserver(entries=>{
    entries.forEach(en=>{
     if(!en.isIntersecting)return;
     obs.disconnect();
     if(window.__7sViewedPosts.has(p.id))return;
     window.__7sViewedPosts.add(p.id);
     fetch("/api/community/posts/"+encodeURIComponent(p.id)+"/view",{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({viewerId:myId})
     }).then(r=>r.ok?r.json():null).then(d=>{
      if(d&&typeof d.views==="number"&&viewsSpan){
       p._views=d.views;
       const sp=viewsSpan.querySelector("span");
       if(sp)sp.textContent=String(d.views);
      }
     }).catch(()=>{});
    });
   },{threshold:0.45});
   obs.observe(cardEl);
  }
 }

 return cardEl;
}

async function loadComments(p,box){
 if(p._server){
  const me=Net.myIdentity();
  const rows=p._comments||[];
  box.replaceChildren(...rows.map(c=>h("div",{class:"meta",dir:"auto",style:"padding:4px 0"},h("b",{},c.authorName||c.authorHandle||"?"),": "+c.body)));
  const inp=h("input",{class:"cin",placeholder:sTr("اكتب تعليقًا…","Write a comment…","Écrire un commentaire…"),maxlength:"500"});
  const go=async()=>{
   const b=inp.value.trim();if(!b)return;
   try{
    const r=await Net.apiPost("/api/community/posts/"+encodeURIComponent(p.id)+"/comments",{userId:me.id,authorName:me.name,authorHandle:me.username,body:b});
    p._comments=r.comments||[];
    const cntSpan=box.closest("article")&&box.closest("article").querySelector('[data-k="com"] span');
    if(cntSpan)cntSpan.textContent=String(p._comments.length);
    loadComments(p,box);
   }catch(err){toast((err&&err.message)||sTr("تعذر إرسال التعليق مؤقتًا.","Could not post comment right now.","Erreur d'envoi"))}
  };
  inp.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)go()};
  box.append(h("div",{class:"ccomp"},inp,h("button",{class:"sendb",type:"button","aria-label":sTr("إرسال","Send","Envoyer"),onclick:go},ic("send"))));
  return;
 }
 try{
  const {data}=await SC.sb.from("comments").select("*,profiles(username,name)").eq("post_id",p.id).order("created_at").limit(50);
  box.replaceChildren(...(data||[]).filter(c=>!SC.blocked.has(c.user_id)).map(c=>{const o=h("div",{class:"trout"});return h("div",{class:"meta",dir:"auto"},h("b",{},(c.profiles&&(c.profiles.name||c.profiles.username))||"?"),": "+c.body,trBtn(()=>c.body,o,"flag"),o)}));
 }catch(_){box.replaceChildren(h("div",{class:"meta"},sTr("تعذر تحميل التعليقات مؤقتًا.","Comments temporarily unavailable.","Commentaires indisponibles")))}
 const inp=h("input",{class:"cin",placeholder:sTr("اكتب تعليقًا…","Write a comment…","Commenter…"),maxlength:"500"});
 box.append(h("div",{class:"ccomp"},inp,h("button",{class:"sendb","aria-label":sTr("إرسال","Send","Envoyer"),onclick:async()=>{const b=inp.value.trim();if(!b)return;if(!SC.user||!SC.sb)return authModal();
  try{const r=await SC.sb.from("comments").insert({post_id:p.id,user_id:SC.user.id,body:b});if(r.error)return toast(r.error.message);loadComments(p,box)}catch(_){toast(sTr("تعذر إرسال التعليق مؤقتًا.","Could not post comment.","Erreur"))}}},ic("send"))));
}

// ---- Global Network & Leaderboard Sub-view ("الباحثون") ----
async function netView(v){
 const myId=Net.ensurePeerId();
 const modeBar=h("div",{class:"seg net-mode-switch",role:"tablist"},
  h("button",{role:"tab","aria-selected":SC.netMode!=="rank"?"true":"false",class:SC.netMode!=="rank"?"on":"",type:"button",onclick:()=>{SC.netMode="dir";render()}},ic("users",{s:16}),sTr("دليل الباحثين والتواصل","Directory & Connections","Annuaire")),
  h("button",{role:"tab","aria-selected":SC.netMode==="rank"?"true":"false",class:SC.netMode==="rank"?"on":"",type:"button",onclick:()=>{SC.netMode="rank";render()}},ic("trophy",{s:16}),sTr("أبرز الباحثين والمساهمين","Academic Leaderboard","Classement"))
 );
 v.append(modeBar);

 if(SC.netMode==="rank"){
  if(typeof rankView==="function")return rankView(v);
 }

 const box=h("div",{});v.append(box);
 box.append(typeof window.skCards==="function"?window.skCards(3,"row"):h("div",{class:"msg"},"⏳"));
 const [connData,dirData]=await Promise.all([
  Net.apiGet("/api/connections?peerId="+encodeURIComponent(myId)).catch(()=>({incoming:[],outgoing:[],accepted:[]})),
  Net.apiGet("/api/directory").catch(()=>({profiles:[]}))
 ]);
 if(S.tab!=="com"||SC.view!=="net"||SC.netMode==="rank")return;
 box.replaceChildren();

 const onlineSet=new Set((Net.onlinePeers||[]).map(x=>x.peerId));
 const incoming=connData.incoming||[],accepted=connData.accepted||[],outgoing=connData.outgoing||[];
 const connMap=new Map();
 (connData.connections||[]).forEach(c=>{
  const otherId=c.fromId===myId?c.toId:c.fromId;
  connMap.set(otherId,c);
 });

 const me=Net.myIdentity();

 // Incoming requests
 if(incoming.length){
  box.append(h("div",{class:"sec"},sTr("طلبات التواصل الواردة ("+incoming.length+")","Incoming Connection Requests ("+incoming.length+")","Demandes reçues")));
  incoming.forEach(req=>{
   box.append(h("div",{class:"card phd"},
    h("div",{class:"cav",style:"width:44px;height:44px;font-size:20px"},(req.fromName||"?").slice(0,1)),
    h("div",{style:"flex:1;min-width:0"},
     h("b",{dir:"auto"},req.fromName," ",h("span",{class:"meta ltr-handle"},"@"+req.fromHandle)),
     h("div",{class:"meta",dir:"auto"},[req.fromField&&Net.discLabel(req.fromField),req.fromUniversity].filter(Boolean).join(" · "))
    ),
    h("div",{class:"btns",style:"margin-top:0"},
     h("button",{class:"btn fill",type:"button",onclick:async()=>{await Net.apiPost("/api/connections/respond",{id:req.id,peerId:myId,action:"accept"});Net.refreshConnectionCount();render()}},ic("check"),sTr("قبول","Accept","Accepter")),
     h("button",{class:"btn",type:"button",onclick:async()=>{await Net.apiPost("/api/connections/respond",{id:req.id,peerId:myId,action:"decline"});Net.refreshConnectionCount();render()}},ic("x"))
    )
   ));
  });
 }

 // Connected Peers
 box.append(h("div",{class:"sec"},sTr("شبكة زملائي ("+accepted.length+")","My Academic Connections ("+accepted.length+")","Mes connexions ("+accepted.length+")")));
 if(!accepted.length){
  box.append(h("div",{class:"card meta"},sTr("لا توجد اتصالات مقبولة بعد. أرسل طلب تواصل لأي باحث أدناه أو شارك رابط ملفك.","No accepted connections yet. Send a request below or share your profile link.","Aucune connexion pour l'instant.")));
 }else{
  accepted.forEach(c=>{
   const isFrom=c.fromId===myId;
   const pid=isFrom?c.toId:c.fromId,pname=isFrom?c.toName:c.fromName,phandle=isFrom?c.toHandle:c.fromHandle,pfield=isFrom?c.toField:c.fromField;
   const isOn=onlineSet.has(pid);
   box.append(h("div",{class:"card phd"},
    h("div",{class:"cav",style:"width:42px;height:42px;font-size:18px;cursor:pointer",onclick:()=>openProf(pid)},(pname||"?").slice(0,1)),
    h("div",{style:"flex:1;min-width:0;cursor:pointer",onclick:()=>openProf(pid)},
     h("b",{dir:"auto"},pname," ",isOn?h("span",{class:"online-dot",title:sTr("متصل الآن","Online","En ligne")}):null),
     h("div",{class:"meta",dir:"auto"},h("span",{class:"ltr-handle"},"@"+phandle),pfield?" · "+Net.discLabel(pfield):"")
    ),
    h("div",{class:"btns",style:"margin-top:0"},
     h("button",{class:"ibtn",type:"button",title:sTr("مكالمة فيديو","Video Call","Appel vidéo"),onclick:()=>window.startPeerCall&&startPeerCall(pid,pname,true)},ic("video")),
     h("button",{class:"ibtn",type:"button",title:sTr("مكالمة صوتية","Voice Call","Appel audio"),onclick:()=>window.startPeerCall&&startPeerCall(pid,pname,false)},ic("phone"))
    )
   ));
  });
 }

 // Global Researcher Directory
 const qInp=h("input",{class:"cin",type:"search",placeholder:sTr("ابحث عن باحثين بالاسم أو الجامعة أو التخصص…","Search global directory by name, university, field…","Rechercher un chercheur…")});
 const dirBox=h("div",{});
 const paintDir=()=>{
  const q=qInp.value.trim().toLowerCase();
  const rows=(dirData.profiles||[]).filter(p=>p.id!==myId&&(!q||[p.name,p.username,p.field,p.university].some(x=>(x||"").toLowerCase().includes(q))));
  if(!rows.length){
   dirBox.replaceChildren(h("div",{class:"card meta"},sTr("لا يوجد باحثون آخرون مسجلون حالياً في الدليل. شارك رابط ملفك لدعوة زملائك.","No other researchers in the directory yet. Share your profile link to invite peers.","Aucun autre chercheur dans l'annuaire.")));
   return;
  }
  dirBox.replaceChildren(...rows.map(p=>{
   const c=connMap.get(p.id);
   const isOn=p.online||onlineSet.has(p.id);
   let actBtn;
   if(c&&c.status==="accepted")actBtn=h("span",{class:"badge g"},ic("user-check",{s:12}),sTr("متصلان","Connected","Connecté"));
   else if(c&&c.status==="pending"&&c.fromId===myId)actBtn=h("span",{class:"badge n"},sTr("تم الإرسال","Pending","En attente"));
   else if(c&&c.status==="pending"&&c.toId===myId)actBtn=h("button",{class:"btn fill",type:"button",onclick:async()=>{await Net.apiPost("/api/connections/respond",{id:c.id,peerId:myId,action:"accept"});Net.refreshConnectionCount();render()}},ic("check"),sTr("قبول","Accept","Accepter"));
   else actBtn=h("button",{class:"btn",type:"button",onclick:async()=>{await Net.apiPost("/api/connections/request",{fromId:myId,fromName:me.name,fromHandle:me.username,fromField:me.field,fromUniversity:me.university,toId:p.id,toName:p.name,toHandle:p.username,toField:p.field});toast(sTr("أُرسل طلب التواصل ✓","Connection request sent ✓","Demande envoyée ✓"));render()}},ic("user-plus"),sTr("تواصل","Connect","Se connecter"));

   return h("div",{class:"card phd"},
    h("div",{class:"cav",style:"width:44px;height:44px;font-size:20px;cursor:pointer",onclick:()=>openProf(p.id)},p.avatar||(p.name||"?").slice(0,1)),
    h("div",{style:"flex:1;min-width:0;cursor:pointer",onclick:()=>openProf(p.id)},
     h("b",{dir:"auto"},p.name," ",isOn?h("span",{class:"online-dot"}):null),
     h("div",{class:"meta",dir:"auto"},h("span",{class:"ltr-handle"},"@"+p.username)," · ",[p.field&&Net.discLabel(p.field),p.university].filter(Boolean).join(" · "))
    ),
    h("div",{class:"btns",style:"margin-top:0"},
     actBtn,
     h("button",{class:"ibtn",type:"button",title:sTr("مكالمة فيديو","Video Call","Vidéo"),onclick:()=>window.startPeerCall&&startPeerCall(p.id,p.name,true)},ic("video"))
    )
   );
  }));
 };
 qInp.oninput=paintDir;
 box.append(h("div",{class:"sec"},sTr("دليل الباحثين العالمي","Global Researcher Directory","Annuaire des chercheurs")),h("div",{style:"padding:6px 16px"},qInp),dirBox);
 paintDir();
}

function openProf(id){
 const myId=window.Net?Net.ensurePeerId():(SC.user&&SC.user.id);
 const isSelf=!id||id===myId||(SC.user&&id===SC.user.id);
 if(typeof window.unifiedProfileHref==="function"){
  location.assign(window.unifiedProfileHref(isSelf?null:id));
  return;
 }
 const base=(typeof location!=="undefined"&&/^\/7salah-scholar(?:\/|$)/.test(location.pathname))?"/7salah-scholar/?tab=profile":"/profile";
 location.assign(base+(!isSelf&&id?((base.includes("?")?"&":"?")+"u="+encodeURIComponent(id)):""));
}
window.openProf=openProf;

const square=(f,n)=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>{const c=document.createElement("canvas");c.width=c.height=n;const s=Math.min(i.width,i.height);
 c.getContext("2d").drawImage(i,(i.width-s)/2,(i.height-s)/2,s,s,0,0,n,n);c.toBlob(ok,"image/jpeg",.85)};i.onerror=no;i.src=URL.createObjectURL(f)});
const wide=(f,w,hh)=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>{const c=document.createElement("canvas");c.width=w;c.height=hh;const r=Math.max(w/i.width,hh/i.height),dw=i.width*r,dh=i.height*r;c.getContext("2d").drawImage(i,(w-dw)/2,(hh-dh)/2,dw,dh);c.toBlob(ok,"image/jpeg",.82)};i.onerror=no;i.src=URL.createObjectURL(f)});

function editModal(){
 if(typeof window.unifiedProfileHref==="function"){
  location.assign(window.unifiedProfileHref(null));
  return;
 }
 openProf(null);
}

function postModal(defaultKind){
 const initKind=typeof defaultKind==="string"?defaultKind:"post";
 const kinds=[
  ["moment",sTr("✨ لحظة جامعية (صورة / فيديو قصير)","✨ Campus Moment (Photo / Short Video)","✨ Moment campus (Photo / Vidéo)")],
  ["post",sTr("💬 نقاش أكاديمي","💬 Academic Discussion","💬 Discussion")],
  ["question",sTr("❓ استفسار علمي","❓ Research Question","❓ Question")],
  ["deck",sTr("🃏 مشاركة حزمة بطاقات","🃏 Share Flashcard Deck","🃏 Partager des fiches")],
  ["transcript",sTr("🎙️ تبادل تفريغ محاضرة","🎙️ Share Lecture Transcript","🎙️ Partager transcription")],
  ["research",sTr("📄 ملخص بحث علمي","📄 Research Summary","📄 Résumé de recherche")],
  ["experience",sTr("🧪 تجربة / ملاحظات مخبرية","🧪 Lab / Field Notes","🧪 Expérience")],
  ["video",sTr("🎬 فيديو تعليمي","🎬 Educational Video","🎬 Vidéo")]
 ];
 const kind=h("select",{class:"cin"},kinds.map(([k,n])=>h("option",{value:k,selected:k===initKind?"selected":null},n)));
 const fd=h("select",{class:"cin"},Net.DISCIPLINES.map(d=>h("option",{value:d.id||(S.prof&&S.prof.field)||"Sociology",selected:((SC.field||(S.prof&&S.prof.field))===d.id)?"selected":null},d.id?(d[S.lang]||d.en):sTr("عام","General","Général"))));
 const ti=h("input",{class:"cin",placeholder:sTr("العنوان","Title","Titre"),maxlength:"150"});
 const bd=h("textarea",{class:"cta",placeholder:sTr("اكتب أفكارك أو وصف اللحظة أو ملخصك للباحثين…","Write your inquiry, Campus Moment caption, or lecture notes…","Rédigez votre message…"),maxlength:"3000"});
 const vd=h("input",{class:"cin",dir:"ltr",placeholder:sTr("رابط فيديو يوتيوب أو DOI (اختياري)","YouTube link (optional)","Lien vidéo (optionnel)")});

 // Campus Moment media uploader (photo / short video)
 let chosenFile=null;
 let previewObjectUrl="";
 const fileIn=h("input",{type:"file",accept:"image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime",style:"display:none"});
 const previewBox=h("div",{style:"display:none;margin-top:8px"});
 const clearMedia=()=>{
  chosenFile=null;
  if(previewObjectUrl){try{URL.revokeObjectURL(previewObjectUrl);}catch(_){}previewObjectUrl="";}
  fileIn.value="";
  previewBox.replaceChildren();
  previewBox.style.display="none";
 };
 fileIn.onchange=()=>{
  const f=fileIn.files&&fileIn.files[0];
  if(!f)return;
  const isVid=f.type.startsWith("video/");
  const maxBytes=isVid?22*1024*1024:8*1024*1024;
  if(f.size>maxBytes){
   toast(sTr(isVid?"الحد الأقصى للفيديو 22 ميجابايت.":"الحد الأقصى للصورة 8 ميجابايت.",isVid?"Video max size is 22MB.":"Image max size is 8MB."));
   fileIn.value="";
   return;
  }
  chosenFile=f;
  if(previewObjectUrl)try{URL.revokeObjectURL(previewObjectUrl);}catch(_){}
  previewObjectUrl=URL.createObjectURL(f);
  previewBox.replaceChildren(
   h("div",{class:"moment-media",style:"margin:0"},
    isVid
     ?h("video",{src:previewObjectUrl,controls:"",playsinline:""})
     :h("img",{src:previewObjectUrl,alt:"Preview"})
   ),
   h("button",{class:"btn",type:"button",style:"margin-top:6px",onclick:clearMedia},ic("x",{s:14})," ",sTr("إزالة الوسائط","Remove media","Retirer"))
  );
  previewBox.style.display="";
 };
 const mediaRow=h("div",{style:"margin:6px 0"},
  fileIn,
  h("button",{class:"btn",type:"button",onclick:()=>fileIn.click()},ic("camera",{s:16})," ",sTr("إرفاق صورة أو فيديو قصير (للحظة الجامعية)","Attach photo or short video","Joindre photo / vidéo")),
  previewBox
 );

 const dks=(S.decks||[]).filter(d=>d&&Array.isArray(d.cards)&&d.cards.length);
 const dkSel=h("select",{class:"cin"},dks.map((d,i)=>h("option",{value:i},(d.emoji||"📘")+" "+String(d.title||"").slice(0,50)+" · "+d.cards.length)));
 const dw=h("div",{style:"display:none"},
  h("div",{class:"meta"},dks.length?sTr("اختر حزمة البطاقات لمشاركتها في المجتمع:","Select a flashcard deck to share:","Choisissez un paquet :"):sTr("أنشئ حزمة من تبويب «حزمي» أولًا.","Create a deck from My Decks first.","Créez d'abord un paquet.")),
  dks.length?dkSel:null
 );
 const trBox=h("div",{style:"display:none"},
  h("div",{class:"meta"},sTr("الصق نص تفريغ المحاضرة أو نقاطها (ستُنشأ بطاقات تلقائيًا للمجتمع):","Paste lecture transcript or timestamped notes (flashcards will be attached automatically):","Collez la transcription du cours :")),
  h("textarea",{class:"cta",rows:"4",placeholder:sTr("00:15 مفهوم التنشئة الاجتماعية…","00:15 Key concept…","00:15 Concept clé…")})
 );
 const show=()=>{
  dw.style.display=kind.value==="deck"?"":"none";
  trBox.style.display=kind.value==="transcript"?"":"none";
  vd.style.display=(kind.value==="video"||kind.value==="research"||kind.value==="experience")?"":"none";
  mediaRow.style.display=(kind.value==="moment"||kind.value==="post"||kind.value==="experience")?"":"none";
 };
 kind.onchange=show;show();

 const pubBtn=h("button",{class:"pri",type:"button",onclick:async()=>{
  const k=kind.value,DK=k==="deck"?dks[+dkSel.value]:null;
  if(k==="deck"&&!DK)return toast(sTr("اختر حزمة أولًا","Select a deck first","Choisissez un paquet"));
  const trRaw=k==="transcript"?trBox.querySelector("textarea").value.trim():"";
  const title=(ti.value.trim()||(DK?DK.title:bd.value.trim().slice(0,90))||(trRaw?trRaw.slice(0,80):"")||(chosenFile?sTr("لحظة جامعية","Campus Moment","Moment campus"):"")).slice(0,150);
  if(!title)return toast(sTr("اكتب عنوانًا أو محتوى أو أرفق صورة/فيديو","Enter content or attach media","Entrez un titre"));
  const me=Net.myIdentity();
  pubBtn.disabled=true;
  pubBtn.textContent=chosenFile?sTr("جارٍ رفع الوسائط والنشر…","Uploading media…","Envoi…"):sTr("جارٍ النشر…","Publishing…","Publication…");

  try{
   let mediaUrl,mediaType;
   if(chosenFile){
    const dataUrl=await new Promise((res,rej)=>{
     const rd=new FileReader();
     rd.onload=()=>typeof rd.result==="string"?res(rd.result):rej(new Error("Read failed"));
     rd.onerror=()=>rej(new Error("Read failed"));
     rd.readAsDataURL(chosenFile);
    });
    const token=window.ScholarAuth&&typeof window.ScholarAuth.getFreshIdToken==="function"?await window.ScholarAuth.getFreshIdToken():null;
    if(!token)throw new Error(sTr("يجب تسجيل الدخول لرفع الوسائط","Sign in to upload media"));
    const upRes=await fetch("/api/community/media",{
     method:"POST",
     headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
     body:JSON.stringify({userId:me.id,fileName:chosenFile.name,mimeType:chosenFile.type,dataUrl})
    });
    const upData=await upRes.json().catch(()=>({}));
    if(!upRes.ok||!upData.mediaUrl)throw new Error(upData.error||sTr("فشل رفع الوسائط","Media upload failed"));
    mediaUrl=upData.mediaUrl;
    mediaType=upData.mediaType;
   }

   let transcriptPayload=null;
   if(k==="transcript"){
    const lines=(trRaw||bd.value.trim()).split(/\r?\n/).filter(Boolean);
    const segs=lines.slice(0,12).map((ln,i)=>({t:i*45,text:ln}));
    const cards=notesToCards(trRaw||bd.value.trim(),title).slice(0,25);
    transcriptPayload={title,lang:S.lang,confidence:94,segments:segs,summaryPoints:lines.slice(0,4),cards};
   }

   await Net.apiPost("/api/community/posts",{
    userId:me.id,authorName:me.name,authorHandle:me.username,authorField:me.field,authorUniversity:me.university,authorAvatar:me.avatar,
    kind:k,field:fd.value,title,body:bd.value.trim(),videoUrl:vd.value.trim()||undefined,
    mediaUrl,mediaType,
    deckPayload:DK?{title:DK.title,emoji:DK.emoji||"📘",cards:DK.cards.slice(0,40)}:null,
    transcriptPayload
   });

   if(SC.user&&SC.sb&&k!=="transcript"&&k!=="moment"){
    try{
     await SC.sb.from("posts").insert({user_id:SC.user.id,kind:k==="post"||k==="question"||k==="deck"||k==="research"||k==="experience"||k==="video"?k:"post",title,body:bd.value.trim()||null,topic:fd.value||null,video_url:okU(vd.value.trim())?vd.value.trim():null});
    }catch(e){}
   }
   clearMedia();
   m.remove();SC.view="feed";toast(sTr("تم النشر في المجتمع ✓","Published to Community ✓","Publié ✓"));render();
  }catch(err){
   toast((err&&err.message)||sTr("تعذر النشر مؤقتًا.","Could not publish right now."));
   pubBtn.disabled=false;
   pubBtn.textContent=sTr("نشر","Publish","Publier");
  }
 }},sTr("نشر","Publish","Publier"));

 const m=modal(
  h("h3",{},ic("plus")," ",sTr("نشر في المجتمع العلمي","Post to Academic Community","Publier dans la communauté")),
  kind,fd,ti,bd,mediaRow,dw,trBox,vd,pubBtn,
  cancelB({remove:()=>{clearMedia();m.remove()}})
 );
}

function authModal(){
 const m=modal(
  h("div",{class:"auth-glass-head"},
   h("span",{class:"auth-glass-pill"},ic("cap",{s:14})," 7Salah Scholar"),
   h("h3",{style:"justify-content:center;margin:4px 0"},sTr("أهلاً بك في 7Salah Scholar","Welcome to 7Salah Scholar","Bienvenue sur 7Salah Scholar")),
   h("p",{class:"meta",style:"line-height:1.7"},sTr("سجّل الدخول بنقرة واحدة عبر حساب Google لحفظ ملفك الأكاديمي وتخصصك ومزامنة أبحاثك باستمرار.","Sign in with one tap using Google to sync your academic profile, university track, and research permanently.","Connectez-vous avec Google pour synchroniser votre profil académique."))
  ),
  h("button",{class:"pri",type:"button",onclick:async()=>{
   try{
    if(window.ScholarAuth&&typeof window.ScholarAuth.signInWithGoogle==="function"){
     await window.ScholarAuth.signInWithGoogle();
     m.remove();
     return;
    }
    toast(sTr("خدمة الدخول غير مهيأة حالياً.","Sign-in service unavailable right now.","Service indisponible."));
   }catch(err){
    if(!err||err.code!=="auth/popup-closed-by-user"){
     toast(sTr("تعذر تسجيل الدخول عبر Google.","Could not sign in with Google.","Connexion Google impossible."));
    }
   }
  }},ic("login",{s:16})," ",sTr("المتابعة باستخدام Google","Continue with Google","Continuer avec Google")),
  h("div",{class:"acts"},h("button",{class:"btn",type:"button",onclick:()=>m.remove()},t("cancel")))
 );
}
