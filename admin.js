// الشروط والخصوصية، حذف الحساب، ولوحة الإدارة. يُحمَّل بعد chat.js.
function legalModal(){const P=(t0,iName,...a)=>[h("h3",{},ic(iName),t0),...a.map(x=>h("div",{dir:"auto",class:"meta",style:"line-height:1.9"},"• "+x))];
 const m=modal(...P("شروط الاستخدام","file-text",
  "المنصة للتبادل الأكاديمي: بحوث وتجارب ومناقشات. أنت مسؤول عما تنشره.",
  "يُمنع: التحرّش والإساءة، ونسب أبحاث أو نصوص لغير أصحابها، والإعلانات المزعجة، والمحتوى غير القانوني أو الخطير، وانتحال الشخصية.",
  "ملفك ومنشوراتك وتعليقاتك عامة. الرسائل خاصة بأطرافها لكنها غير مشفّرة طرفًا لطرف.",
  "للإدارة حذف أي محتوى مخالف وإغلاق الحساب دون إنذار عند التكرار أو الخطورة.",
  "يجب ألا يقل عمرك عن 16 سنة.",
  "المحتوى يعبّر عن أصحابه، وليس نصيحة طبية أو قانونية أو مهنية. الخدمة تُقدَّم كما هي دون ضمان."),
  ...P("سياسة الخصوصية","lock",
  "نحفظ: بريدك، واسمك واسم المستخدم، وصورتك ونبذتك، ومنشوراتك وتعليقاتك وإعجاباتك ومتابعاتك، ورسائلك وملفاتك، وبلاغاتك.",
  "نستخدمها لتشغيل الخدمة فقط. لا نبيعها ولا نعرض إعلانات.",
  "الجهات المشغّلة: Supabase (قاعدة البيانات والمصادقة والتخزين)، وNetlify (الاستضافة)، وjsDelivr وcdnjs (مكتبات)، وOpenAlex وويكيبيديا (البحث)، ويوتيوب عند تشغيل فيديو مضمّن، وMyMemory عند ضغط زر الترجمة (يُرسَل إليها النص المراد ترجمته فقط).",
  "المكالمات مباشرة بين الطرفين (WebRTC) ولا تُسجَّل، لكن قد تكشف عنوان الإنترنت (IP) لكل طرف للآخر، وتُستخدم خوادم STUN عامة لإتمام الاتصال.",
  "الرسائل والمنشورات المُبلَّغ عنها يطّلع عليها المشرفون للمراجعة.",
  "حقوقك: تعديل بياناتك، أو حذف حسابك نهائيًا من «تعديل ملفي» ويُحذف معه محتواك. قد تبقى نسخ احتياطية أو ملفات مرفوعة مدة قصيرة حتى تنظيفها.",
  "للتواصل: "+((window.APP&&APP.contact)||"—")),
  h("div",{class:"acts"},h("button",{class:"btn",onclick:()=>m.remove()},t("cancel"))))}
async function deleteAccount(){if(!confirm("سيُحذف حسابك وكل منشوراتك ورسائلك نهائيًا ولا يمكن التراجع. متابعة؟"))return;
 const u=SC.me&&SC.me.username;if(prompt("للتأكيد اكتب اسم المستخدم: "+u)!==u)return toast("لم يتطابق الاسم، أُلغي الحذف");
 try{const r=await SC.sb.rpc("delete_my_account");if(r.error)return toast(r.error.message);
  document.querySelectorAll(".modal").forEach(x=>x.remove());await SC.sb.auth.signOut();SC.view="feed";toast("تم حذف حسابك")}catch(e){toast("تعذر إتمام عملية الحذف مؤقتًا.")}}
async function adminAcademicResources(box){
 const panel=h("section",{class:"card",style:"margin-bottom:14px"},h("h3",{},ic("book"),"مراجعة المحتوى الجامعي"),h("div",{class:"meta"},"الملفات المرسلة من الطلاب وتحتاج إلى اعتماد."));box.append(panel);
 const list=h("div",{});panel.append(list);
 try{
  const r=await SC.sb.rpc("admin_academic_resources");
  if(r.error){list.append(h("div",{class:"meta"},"المكتبة السحابية المشتركة غير متاحة مؤقتًا."));return}
  if(!r.data||!r.data.length){list.append(h("div",{class:"meta"},"لا توجد ملفات بانتظار المراجعة."));return}
  r.data.forEach(x=>{const card=h("div",{class:"card",style:"margin:10px 0"},h("b",{dir:"auto"},x.title),h("div",{class:"meta",dir:"auto"},[x.university,x.faculty,x.department,x.level,x.semester,x.course,x.content_type].filter(Boolean).join(" · ")||"دون تصنيف"),x.description?h("p",{dir:"auto"},x.description):null,h("div",{class:"meta"},(x.file_name||"PDF")+" · "+new Date(x.created_at).toLocaleString("ar")));
   const actions=h("div",{class:"btns"});
   const review=async(status)=>{try{const note=status==="rejected"?(prompt("سبب الرفض (اختياري):")||""):"";const z=await SC.sb.rpc("review_academic_resource",{resource_id:x.id,decision:status,review_note:note});if(z.error)return toast(z.error.message);toast(status==="approved"?"تم اعتماد الملف ✓":"تم رفض الملف");render()}catch(e){toast("تعذر تنفيذ المراجعة مؤقتًا.")}};
   actions.append(h("button",{class:"btn fill",onclick:()=>review("approved")},"اعتماد ونشر"),h("button",{class:"btn danger",onclick:()=>review("rejected")},"رفض"));
   const open=h("button",{class:"btn",onclick:async()=>{try{const z=await SC.sb.storage.from("academic-library").createSignedUrl(x.file_path,300);if(z.error)return toast(z.error.message);if(z.data&&z.data.signedUrl)window.open(z.data.signedUrl,"_blank","noopener")}catch(e){toast("تعذر فتح الملف مؤقتًا.")}}},"معاينة PDF");actions.append(open);card.append(actions);list.append(card)
  });
 }catch(e){list.append(h("div",{class:"meta"},"المكتبة السحابية المشتركة غير متاحة مؤقتًا."))}
}
async function adminView(v){
 const ar=typeof S!=="undefined"&&S.lang==="ar";
 if(!window.__7SALAH_IS_ADMIN__){
  v.append(h("div",{class:"card"},
   h("h3",{},ic("shield")," ",ar?"لوحة المسؤول الموثّقة":"Verified Admin Dashboard"),
   h("div",{class:"meta"},ar?"هذه اللوحة مخصّصة لحساب المسؤول الموثّق فقط (208sportiv@gmail.com). يرجى تسجيل الدخول بحساب Google المصرّح به.":"This panel is restricted to the verified administrator account.")
  ));
  return;
 }
 const analyticsUrl=(typeof location!=="undefined"&&/^\/7salah-scholar(?:\/|$)/.test(location.pathname))?"/7salah-scholar/?tab=admin":"/admin";
 const box=h("div",{});
 box.append(
  h("div",{class:"card"},
   h("div",{style:"display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap"},
    h("div",{},
     h("h3",{style:"margin:0"},ic("shield")," ",ar?"لوحة الإدارة الكاملة":"Administrator Control Center"),
     h("div",{class:"meta",style:"margin-top:4px"},ar?"حساب مسؤول موثّق · إدارة الباحثين، المنشورات، ودليل الجامعات":"Verified admin · Moderate scholars, community posts & university directory")
    ),
    h("div",{class:"btns",style:"margin:0"},
     h("a",{class:"btn fill",href:analyticsUrl,style:"text-decoration:none"},ic("trophy")," ",ar?"لوحة التحليلات المتقدمة":"Full Analytics"),
     h("button",{class:"btn",type:"button",onclick:()=>{if(typeof window.openUniversitiesAdminModal==="function")window.openUniversitiesAdminModal()}},ic("building")," ",ar?"إدارة الجامعات":"Manage Universities")
    )
   )
  )
 );
 const livePanel=h("div",{});
 box.append(livePanel);
 v.append(box);

 const getTok=async()=>{try{return window.ScholarAuth&&await window.ScholarAuth.getFreshIdToken()}catch(_){return null}};
 const loadOverview=async()=>{
  livePanel.replaceChildren(h("div",{class:"card meta"},"⏳ "+(ar?"جارٍ تحميل بيانات المسؤول…":"Loading admin overview…")));
  try{
   const tok=await getTok();
   if(!tok)throw new Error(ar?"انتهت الجلسة، أعد تسجيل الدخول.":"Session expired.");
   const res=await fetch("/api/admin/overview",{headers:{Authorization:"Bearer "+tok}});
   const data=await res.json().catch(()=>({}));
   if(!res.ok)throw new Error(data.error||(ar?"تعذر الوصول إلى بيانات الإدارة.":"Admin access failed."));
   const kpis=data.counts||data.kpis||{};
   const users=Array.isArray(data.users)?data.users:[];
   const posts=Array.isArray(data.posts)?data.posts:[];

   const kpiCard=h("div",{class:"card"},
    h("div",{class:"stats",style:"margin:0"},
     h("div",{},h("b",{},String(kpis.totalUsers!=null?kpis.totalUsers:users.length)),ar?"الباحثون":"Scholars"),
     h("div",{},h("b",{},String(kpis.verifiedUsers!=null?kpis.verifiedUsers:users.filter(u=>u.verified).length)),ar?"موثّقون":"Verified"),
     h("div",{},h("b",{},String(kpis.totalPosts!=null?kpis.totalPosts:posts.length)),ar?"المنشورات":"Posts"),
     h("div",{},h("b",{},String(kpis.totalMoments!=null?kpis.totalMoments:posts.filter(p=>p.kind==="moment").length)),ar?"اللحظات":"Moments"),
     h("div",{},h("b",{},String(kpis.totalRooms||0)),ar?"الغرف":"Rooms")
    )
   );

   const usersCard=h("div",{class:"card"},
    h("h3",{},ic("users")," ",ar?"إدارة الباحثين والحسابات ("+users.length+")":"Scholar Accounts ("+users.length+")"),
    users.length?users.slice(0,30).map(u=>{
     const uHandle=u.handle||u.username||"";
     return h("div",{class:"row",style:"gap:10px;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid var(--line)"},
      h("div",{style:"flex:1;min-width:160px"},
       h("b",{dir:"auto"},(u.name||uHandle||u.email||u.id),u.verified?h("span",{class:"premium-badge"},ic("check",{w:2.6})):null,u.isProfessor?h("span",{class:"teacher-badge"},ic("cap"),ar?"أستاذ":"Prof"):null,u.isModerator?h("span",{class:"tag",style:"margin-inline-start:6px;background:rgba(217,173,69,.18);color:#725313"},ar?"مشرف":"Mod"):null,u.banned?h("span",{class:"tag",style:"margin-inline-start:6px;background:rgba(185,44,59,.14);color:#b92c3b"},ar?"محظور":"Banned"):null),
       h("div",{class:"meta"},[uHandle?"@"+uHandle:"",u.email||"",u.university||""].filter(Boolean).join(" · "))
      ),
      h("div",{class:"btns",style:"margin:0;flex-wrap:wrap"},
       h("button",{class:u.verified?"btn fill":"btn",type:"button",onclick:async()=>{
        const tk=await getTok();if(!tk)return;
        const r=await fetch("/api/admin/users/"+encodeURIComponent(u.id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+tk},body:JSON.stringify({verified:!u.verified})});
        if(!r.ok)return toast(ar?"فشل التحديث":"Update failed");
        toast(ar?"تم تحديث التوثيق ✓":"Updated ✓");loadOverview();
       }},u.verified?(ar?"✓ موثّق":"✓ Verified"):(ar?"توثيق":"Verify")),
       h("button",{class:u.isProfessor?"btn fill":"btn",type:"button",onclick:async()=>{
        const tk=await getTok();if(!tk)return;
        const r=await fetch("/api/admin/users/"+encodeURIComponent(u.id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+tk},body:JSON.stringify({isProfessor:!u.isProfessor})});
        if(!r.ok)return toast(ar?"فشل التحديث":"Update failed");
        toast(ar?"تم تحديث الصفة ✓":"Updated ✓");loadOverview();
       }},u.isProfessor?(ar?"✓ أستاذ":"✓ Prof"):(ar?"شارة أستاذ":"Set Prof")),
       h("button",{class:u.isModerator?"btn fill":"btn",type:"button",onclick:async()=>{
        const tk=await getTok();if(!tk)return;
        const r=await fetch("/api/admin/users/"+encodeURIComponent(u.id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+tk},body:JSON.stringify({isModerator:!u.isModerator})});
        if(!r.ok)return toast(ar?"فشل التحديث":"Update failed");
        toast(ar?"تم تحديث الإشراف ✓":"Moderator updated ✓");loadOverview();
       }},u.isModerator?(ar?"✓ مشرف":"✓ Mod"):(ar?"تعيين مشرف":"Set Mod")),
       h("button",{class:u.banned?"btn fill":"btn danger",type:"button",onclick:async()=>{
        if(!u.banned&&!confirm(ar?"حظر هذا الحساب من النشر والتفاعل؟":"Ban this user from posting?"))return;
        const tk=await getTok();if(!tk)return;
        const r=await fetch("/api/admin/users/"+encodeURIComponent(u.id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+tk},body:JSON.stringify({banned:!u.banned})});
        if(!r.ok){const er=await r.json().catch(()=>({}));return toast(er.error||(ar?"فشل التحديث":"Update failed"))}
        toast(u.banned?(ar?"تم إلغاء الحظر ✓":"Unbanned ✓"):(ar?"تم الحظر ✓":"Banned ✓"));loadOverview();
       }},u.banned?(ar?"إلغاء الحظر":"Unban"):(ar?"حظر":"Ban"))
      )
     );
    }):h("div",{class:"meta"},ar?"لا يوجد باحثون مسجلون بعد.":"No registered scholars yet.")
   );

   const postsCard=h("div",{class:"card"},
    h("h3",{},ic("file-text")," ",ar?"المنشورات واللحظات الجامعية ("+posts.length+")":"Posts & Campus Moments ("+posts.length+")"),
    posts.length?posts.slice(0,30).map(p=>h("div",{class:"row",style:"gap:10px;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid var(--line)"},
     p.mediaUrl&&p.mediaType==="image"?h("img",{src:p.mediaUrl,alt:p.title||"Moment",style:"width:54px;height:54px;object-fit:cover;border-radius:10px;border:1px solid var(--line);flex:none"}):null,
     h("div",{style:"flex:1;min-width:160px"},
      h("b",{dir:"auto"},(p.pinned?"📌 ":"")+(p.title||(ar?"منشور":"Post"))),
      h("div",{class:"meta"},[p.authorName||p.authorHandle||"",p.kind==="moment"?(ar?"✨ لحظة جامعية":"✨ Moment"):(p.kind||""),p.views!=null?("👁 "+p.views):"",p.createdAt?new Date(p.createdAt).toLocaleDateString(S.lang):""].filter(Boolean).join(" · "))
     ),
     h("div",{class:"btns",style:"margin:0"},
      h("button",{class:p.pinned?"btn fill":"btn",type:"button",onclick:async()=>{
       const tk=await getTok();if(!tk)return;
       const r=await fetch("/api/admin/posts/"+encodeURIComponent(p.id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+tk},body:JSON.stringify({pinned:!p.pinned})});
       if(!r.ok)return toast(ar?"فشل التثبيت":"Pin update failed");
       toast(p.pinned?(ar?"تم إلغاء التثبيت ✓":"Unpinned ✓"):(ar?"تم تثبيت المنشور ✓":"Pinned ✓"));loadOverview();
      }},p.pinned?(ar?"✓ مثبّت":"✓ Pinned"):(ar?"تثبيت":"Pin")),
      h("button",{class:"btn danger",type:"button",onclick:async()=>{
       if(!confirm(ar?"حذف هذا المنشور نهائيًا؟":"Delete this post permanently?"))return;
       const tk=await getTok();if(!tk)return;
       const r=await fetch("/api/admin/posts/"+encodeURIComponent(p.id),{method:"DELETE",headers:{Authorization:"Bearer "+tk}});
       if(!r.ok)return toast(ar?"فشل الحذف":"Delete failed");
       toast(ar?"تم حذف المنشور ✓":"Post deleted ✓");loadOverview();
      }},ic("trash")," ",ar?"حذف":"Delete")
     )
    )):h("div",{class:"meta"},ar?"لا توجد منشورات بعد.":"No community posts yet.")
   );

   livePanel.replaceChildren(kpiCard,usersCard,postsCard);
  }catch(err){
   livePanel.replaceChildren(h("div",{class:"card meta"},String((err&&err.message)||err||(ar?"تعذر تحميل لوحة الإدارة.":"Admin overview unavailable."))));
  }
 };
 loadOverview();

 if(window.SC&&SC.sb){
  try{
   const r=await SC.sb.rpc("admin_reports");
   if(!r.error&&r.data&&r.data.length){
    const act=async(a,id)=>{try{const x=await SC.sb.rpc("admin_act",{act:a,tid:id});if(x.error)return toast(x.error.message);toast("تم تنفيذ الإجراء ✓");render()}catch(_){}};
    const repBox=h("div",{class:"card"},h("h3",{},ic("flag")," ",ar?"البلاغات المفتوحة":"Open Reports"));
    r.data.forEach(b=>repBox.append(h("div",{style:"padding:8px 0;border-top:1px solid var(--line)"},
     h("div",{class:"meta"},new Date(b.rcreated).toLocaleString(S.lang)+" · "+(b.rreason||"-")),
     h("div",{dir:"auto"},"@"+(b.tname||"؟")),
     h("div",{class:"btns"},
      b.pid?h("button",{class:"btn",onclick:()=>confirm("حذف المنشور؟")&&act("delete_post",b.pid)},"حذف المنشور"):null,
      h("button",{class:"btn",onclick:()=>act("resolve",b.rid)},ic("check",{s:14}),"تم الحل")
     )
    )));
    box.append(repBox);
   }
  }catch(_){}
 }
}
