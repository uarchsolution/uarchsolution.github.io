// UAS draft editor: no credentials, no network writes.
const $ = id => document.getElementById(id);
let original, draft;
const blocked = new Set(["gate","__proto__","constructor","prototype"]);
function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).filter(([k])=>!blocked.has(k)).map(([k,v])=>[k,clean(v)]));
  return value;
}
function safeTree(value, depth = 0) {
  if (depth > 32) return false;
  if (Array.isArray(value)) return value.every(item => safeTree(item, depth + 1));
  if (value !== null && typeof value === "object")
    return Object.entries(value).every(([k,v]) => !blocked.has(k) && safeTree(v, depth + 1));
  return typeof value !== "number" || Number.isFinite(value);
}
function sameShape(a,b) {
  if (!safeTree(b)) return false;
  if (a === null || b === null) return a === b;
  if (Array.isArray(a)) return Array.isArray(b) &&
    b.every(item => a.some(sample => sameShape(sample,item)));
  if (typeof a === "object") return typeof b === "object" && !Array.isArray(b) &&
    Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every(k => Object.hasOwn(b,k) && sameShape(a[k],b[k]));
  return typeof a === typeof b;
}
function sectionShape(key,value) {
  if (!safeTree(value)) return false;
  if (key === "bn") return value !== null && typeof value === "object" && !Array.isArray(value) && Object.entries(value).every(([k,v])=>k.length > 0 && k.length <= 80 && typeof v==="string" && v.length<=500);
  if (key === "labels") return value !== null && typeof value === "object" && !Array.isArray(value) && Object.entries(value).every(([k,v])=>k.length>0 && k.length<=40 && v && typeof v==="object" && !Array.isArray(v) && Object.keys(v).length===2 && typeof v.en==="string" && typeof v.bn==="string" && v.en.length<=320 && v.bn.length<=320);
  return sameShape(original[key],value);
}
function validateSection(key, value) {
  const listLimits={projects:300,interiors:12,services:8,construction:8,design:8,faqs:20,timeline:8,coverageModes:8,coverageFacts:8};
  if (Object.hasOwn(listLimits,key) && (!Array.isArray(value) || !value.length || value.length>listLimits[key])) throw Error("Invalid number of items in "+key+".");
  if (["phonePrimary","phoneSecondary"].includes(key) && !/^\+?[0-9 ()-]{7,32}$/.test(value)) throw Error("Invalid telephone number.");
  if (key==="email" && !/^[A-Za-z0-9.!#$%&\x27*+/=^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(value)) throw Error("Invalid email address.");
  const limits={phonePrimary:32,phoneSecondary:32,email:80,address1:120,address2:120,hours:240,about:900,brand:60,assistantName:40,nudge:120,welcome:400,principal:80,licenseNote:120,aboutExtra:500,homeTitle:140,homeAboutKicker:60,homeAboutTitle:120,servicesTitle:120,servicesLede:240,portfolioTitle:120,portfolioLede:240,interiorTitle:120,interiorLede:280,coverageTitle:120,coverageLede:320,coverageQuote:280,contactTitle:120,contactLede:240,calculatorTitle:120,calculatorLede:280,aboutTitle:120,mapLat:16,mapLng:16};
  if (Object.hasOwn(limits,key) && (typeof value!=="string" || !value.trim() || value.length>limits[key])) throw Error("Invalid or oversized "+key+".");

  const imagePath = v => typeof v === "string" && v.length < 240 && /^\/media\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:png|jpe?g|webp|avif)$/i.test(v);
  const nonempty = v => typeof v === "string" && v.trim().length > 0;
  if (["projects","interiors"].includes(key)) {
    const ids = new Set();
    for (const item of value) {
      if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(item.id) || ids.has(item.id)) throw Error("Invalid or duplicate card ID.");
      ids.add(item.id);
      if (key === "projects" && !["Architectural Drawing","Structural Design","3D Render","Interior Design","Approval Sheet","Exterior"].includes(item.cat)) throw Error("Unknown project category.");
      if (key === "projects" && !imagePath(item.img)) throw Error("Project images must use a local /media/ raster image path.");
      if (key === "interiors" && item.img !== "") throw Error("Interior cards are service-only until verified imagery is approved.");
      const lengths=key==="projects"?{id:80,title:120,cat:40,type:40,floors:24,style:40,area:40,features:180,status:40}:{id:24,label:40,desc:220};
      for (const [field,max] of Object.entries(lengths)) if (!nonempty(item[field]) || item[field].length>max) throw Error("Invalid or oversized card field: "+field);
    }
  }
  if (["logoLockup","logoMark","heroImage"].includes(key) && value !== "" && !imagePath(value)) throw Error("Use a local /media/ raster image path.");
  if (["construction","design"].includes(key) && value.some(item => !Number.isInteger(item.rate) || item.rate < (key==="construction"?500:5) || item.rate > (key==="construction"?20000:500))) throw Error("Rates must be positive finite numbers.");
  if (["mapLat","mapLng"].includes(key) && (!nonempty(value) || !/^-?\d+(?:\.\d+)?$/.test(value) || Math.abs(Number(value)) > (key === "mapLat" ? 90 : 180))) throw Error("Invalid map coordinate.");
}
function validateDraft(candidate) {
  if (!safeTree(candidate) || !candidate || typeof candidate !== "object" || Array.isArray(candidate) || Object.keys(candidate).length !== Object.keys(original).length || !Object.keys(original).every(key => Object.hasOwn(candidate,key) && sectionShape(key,candidate[key]))) throw Error("Invalid draft structure.");
  for (const [key,value] of Object.entries(candidate)) validateSection(key,value);
  const serialized=JSON.stringify(candidate,null,2)+"\n";
  if (serialized.length > 1000000) throw Error("Draft exceeds total size limit.");
  return serialized;
}
function status(message){ $("status").textContent=message; }

const categories=["Exterior","3D Render","Architectural Drawing","Structural Design","Interior Design","Approval Sheet"];
const names={projects:'প্রজেক্ট',title:'নাম',cat:'ক্যাটাগরি',floors:'তলা',area:'আয়তন',type:'ধরন',style:'স্টাইল',features:'বিশেষত্ব',status:'কাজের অবস্থা',phonePrimary:'প্রধান ফোন',phoneSecondary:'অন্য ফোন',email:'ইমেইল',address1:'ঠিকানা ১',address2:'ঠিকানা ২',hours:'অফিসের সময়',about:'আমাদের সম্পর্কে',services:'সেবা',design:'ডিজাইন রেট',construction:'নির্মাণ রেট',faqs:'প্রশ্নোত্তর',interiors:'ইন্টেরিয়র',homeTitle:'হোমপেজ শিরোনাম',heroImage:'প্রধান ছবি',bn:'বাংলা অনুবাদ',labels:'বাংলা ও ইংরেজি',desc:'বিবরণ',rate:'দর',brand:'প্রতিষ্ঠানের নাম'};
const el=(tag,t)=>{let n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n};
const options=(s,list)=>list.forEach(k=>s.add(new Option(names[k]||k,k)));
let db,assets=new Map(),urls=[],pending=false,busy=false,stale=false;
const key="studio-v1";
function storage(write){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction("draft",write?"readwrite":"readonly"),s=tx.objectStore("draft");
  const req=write?s.put(write,key):s.get(key);
  tx.oncomplete=()=>resolve(req.result);
  tx.onabort=()=>reject(Error("খসড়া সংরক্ষণ করা যায়নি।"));
 });
}
function notice(msg,bad=false){status(msg);$("status").classList.toggle("bad",bad)}
function run(fn){return async()=>{try{await fn()}catch(e){if($("editor").open)$("error").textContent=e.message;else notice(e.message,true)}}}
function changed(){return Object.keys(original).filter(k=>JSON.stringify(original[k])!==JSON.stringify(draft[k]))}
function info(){
 notice((stale?"সাইটের তথ্য বদলেছে। প্রকাশের আগে মিলিয়ে নিন। ":"")+(changed().length?"খসড়া · "+(db?"এই ব্রাউজারে সংরক্ষিত":"শুধু এই ট্যাবে আছে")+"। প্রকাশ হয়নি।":"সাইটের তথ্য দেখছেন। পরিবর্তন খসড়ায় থাকবে।"),stale||!db);
}
async function commit(next,files=assets,reset=false){
 if(busy)throw Error("সংরক্ষণ চলছে।");
 validateDraft(next);
 const kept=new Map([...files].filter(([path])=>next.projects.some(p=>p.img===path)));
 busy=true;
 try{
  if(db)await storage({base:reset||!stale?original:null,data:next,files:kept});
  if(reset)stale=false;
  draft=next;assets=kept;pending=false;info();render();
 }finally{busy=false}
}
function download(file,name){
 const a=el("a");a.href=URL.createObjectURL(file);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function source(path){
 if(!assets.has(path))return path;
 const url=URL.createObjectURL(assets.get(path));urls.push(url);return url;
}
function action(parent,title,fn,disabled=false){
 const b=el("button",title);b.onclick=run(fn);b.disabled=disabled;parent.append(b);return b;
}
function render(){
 urls.forEach(url=>URL.revokeObjectURL(url));urls=[];
 const cards=$("cards"),q=$("search").value.toLowerCase().trim(),cat=$("category").value;
 cards.replaceChildren();
 draft.projects.forEach((p,i)=>{
  if((cat&&cat!==p.cat)||!Object.values(p).join(" ").toLowerCase().includes(q))return;
  const card=el("article"),img=el("img"),body=el("div"),foot=el("footer");
  img.alt=p.title;img.src=source(p.img);img.loading="lazy";
  img.onerror=()=>img.alt="ছবি পাওয়া যায়নি · "+p.img;
  body.append(el("span",String(i+1).padStart(2,"0")+"   /   "+p.cat),el("b",p.title),el("p",[p.floors,p.area,p.status].join(" · ")));
  action(foot,"সম্পাদনা",()=>edit(i));
  for(const [label,to] of [["প্রথমে",0],["ওপরে",i-1],["নিচে",i+1]]){
   const b=action(foot,label,async()=>{
    const next=structuredClone(draft);next.projects.splice(to,0,...next.projects.splice(i,1));await commit(next);
   },to<0||to===i||to>=draft.projects.length);
   b.title=label==="প্রথমে"?"প্রথমে রাখুন":"এক ধাপ "+label;
   b.setAttribute("aria-label",b.title);
  }
  card.append(img,body,foot);cards.append(card);
 });
 $("count").textContent=cards.childElementCount+" / "+draft.projects.length;
 if(!cards.childElementCount)cards.append(el("p","কোনো প্রজেক্ট মেলেনি।"));
 $("summary").textContent=changed().map(k=>names[k]||k).join(", ")||"কোনো পরিবর্তন নেই।";
 $("downloads").replaceChildren();
 for(const [path,file] of assets)action($("downloads"),"ছবি · "+path.split("/").pop(),()=>download(file,path.split("/").pop()));
}
function field(parent,label,obj,k,list){
 const l=el("label",label),v=obj[k],input=el(list?"select":String(v).length>75?"textarea":"input");
 if(list)options(input,list);
 if(typeof v==="number")input.type="number";
 if(input.tagName==="TEXTAREA")input.rows=4;
 input.value=v;input.oninput=()=>{obj[k]=typeof v==="number"?input.valueAsNumber:input.value;pending=true};
 l.append(input);parent.append(l);return input;
}
let section,copy;
function show(){
 section=$("section").value;copy=structuredClone(draft);const root=$("fields");root.replaceChildren();
 function walk(obj,k,label){
  const v=obj[k];
  if(v&&typeof v==="object"){
   if(label)root.append(el("h2",label));
   for(const sub of Object.keys(v)){
    if(section==="interiors"&&sub==="img")continue;
    walk(v,sub,Array.isArray(v)?"#"+(Number(sub)+1):names[sub]||sub);
   }
  }else field(root,label||names[k]||k,obj,k);
 }
 walk(copy,section,"");pending=false;
}
function discard(){return !busy&&(!pending||confirm("সংরক্ষণ না করা পরিবর্তন বাদ দেবেন?"))}
function tab(id){
 if(!draft||!discard())return;
 pending=false;info();
 for(const [button,page] of Object.entries({work:"portfolio",site:"content",files:"backup"})){
  $(button).setAttribute("aria-pressed",button===id);$(page).hidden=button!==id;
 }
 if(id==="site")show();
}
let item,index,photo,temp;
function edit(i){
 index=i;photo=null;$("save").disabled=false;
 item=i<0?{id:"uas-"+crypto.randomUUID(),img:"",title:"",cat:$("category").value||categories[0],type:"",floors:"",style:"",area:"",features:"",status:""}:structuredClone(draft.projects[i]);
 $("heading").textContent=i<0?"নতুন প্রজেক্ট":"প্রজেক্ট সম্পাদনা";
 $("remove").hidden=i<0;$("error").textContent="";$("photo").value="";
 $("preview").hidden=!item.img;if(item.img)$("preview").src=source(item.img);
 const form=$("form"),grid=el("div");grid.className="grid";form.replaceChildren();
 field(form,names.title,item,"title");form.append(grid);
 for(const k of ["cat","type","floors","area","style","status"])field(grid,names[k],item,k,k==="cat"?categories:null);
 field(form,names.features,item,"features");$("editor").showModal();
}
function closeEditor(){
 if(temp)URL.revokeObjectURL(temp);temp=null;pending=false;$("editor").close();
}
$("photo").onchange=run(async()=>{
 const file=$("photo").files[0];if(!file)return;
 const ext={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif"}[file.type];
 if(!ext||file.size>10000000)throw Error("সঠিক ফরম্যাটে ১০ MB-এর মধ্যে ছবি দিন।");
 $("save").disabled=true;
 try{const bitmap=await createImageBitmap(file);bitmap.close()}
 finally{if($("photo").files[0]===file)$("save").disabled=false}
 if($("photo").files[0]!==file||!$("editor").open)return;
 if(temp)URL.revokeObjectURL(temp);
 temp=URL.createObjectURL(file);$("preview").src=temp;$("preview").hidden=false;
 photo=file;item.img="/media/portfolio/uas-"+crypto.randomUUID()+"."+ext;pending=true;$("error").textContent="";
});
$("save").onclick=run(async()=>{
 if(!item.img)throw Error("একটি ছবি বাছুন।");
 for(const k of Object.keys(item))if(!item[k].trim())throw Error((names[k]||k)+" লিখুন।");
 const next=structuredClone(draft),files=new Map(assets);
 if(photo)files.set(item.img,photo);
 if(index<0)next.projects.unshift(item);else next.projects[index]=item;
 await commit(next,files);closeEditor();$("search").value="";$("category").value="";render();
});
$("remove").onclick=run(async()=>{
 if(!confirm("খসড়া থেকে প্রজেক্টটি বাদ দেবেন?"))return;
 const next=structuredClone(draft);next.projects.splice(index,1);await commit(next);closeEditor();
});
$("editor").oncancel=e=>{e.preventDefault();$("close").click()};
$("close").onclick=()=>{if(discard())closeEditor()};
$("add").onclick=()=>edit(-1);
$("section").onchange=()=>{if(discard())show();else $("section").value=section};
$("apply").onclick=run(async()=>{await commit(structuredClone(copy));show();window.scrollTo(0,0)});
$("export").onclick=run(()=>download(new Blob([validateDraft(draft)],{type:"application/json"}),"studio.draft.json"));
$("bundle").onclick=run(async()=>{
 const pack={version:1,data:draft,images:[]};
 let size=0;
 for(const [path,file] of assets){
  size+=file.size;
  if(size>60000000)throw Error("ছবি ৬০ MB ছাড়িয়েছে। ধাপ ২ থেকে ফাইলগুলো আলাদা করে নামান।");
  const data=await new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result.split(",")[1]);
   reader.onerror=()=>reject(reader.error);
   reader.readAsDataURL(file);
  });
  pack.images.push([path,data]);
 }
 download(new Blob([JSON.stringify(pack)],{type:"application/json"}),"UAS-Studio-Backup.json");
});
$("import").onchange=run(async()=>{
 const file=$("import").files[0];$("import").value="";if(!file)return;
 if(file.size>85000000)throw Error("ফাইলটি অনেক বড়।");
 const pack=JSON.parse(await file.text()),bundle=pack.version===1;
 const next=bundle?pack.data:pack;validateDraft(next);
 const files=new Map(assets);
 if(bundle){
  if(!Array.isArray(pack.images)||pack.images.length>300)throw Error("ব্যাকআপ সঠিক নয়।");
  for(const [path,data] of pack.images){
   const type={jpg:"jpeg",webp:"webp",png:"png",avif:"avif"}[String(path).split(".").pop()];
   if(!type||!next.projects.some(p=>p.img===path)||typeof data!=="string"||data.length>13333336)throw Error("ছবি সঠিক নয়।");
   const blob=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:"image/"+type});
   const bitmap=await createImageBitmap(blob);bitmap.close();files.set(path,blob);
  }
 }
 if(confirm("বর্তমান খসড়া ও অপ্রয়োজনীয় স্থানীয় ছবি সরিয়ে এই ফাইল খুলবেন?"))await commit(next,files);
});
$("reset").onclick=run(async()=>{if(confirm("সব খসড়া ও নতুন ছবি বাদ দেবেন?"))await commit(structuredClone(original),new Map(),true)});
window.onbeforeunload=e=>{if(pending||busy||(!db&&draft&&changed().length)){e.preventDefault();e.returnValue=true}};
async function init(){
 const response=await fetch("../studio.json",{cache:"no-store",credentials:"omit",redirect:"error"});
 if(!response.ok)throw Error("সাইটের তথ্য আনা যায়নি।");
 const raw=await response.text();if(raw.length>1000000)throw Error("Content exceeds size limit.");
 original=JSON.parse(raw);validateDraft(original);draft=structuredClone(original);
 let saved;
 try{
  db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open("uas-studio",1);
   req.onupgradeneeded=()=>req.result.createObjectStore("draft");
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  saved=await storage();
 }catch{db=null}
 if(saved){
  try{
   validateDraft(saved.data);
   if(JSON.stringify(saved.data)!==JSON.stringify(saved.base)){
    stale=JSON.stringify(saved.base)!==JSON.stringify(original);
    draft=saved.data;assets=saved.files;
   }
  }catch{db=null;stale=true}
 }
 for(const id of ["work","site","files"])$(id).onclick=()=>tab(id);
 options($("section"),Object.keys(original).filter(k=>k!=="projects"));
 $("category").add(new Option("সব ক্যাটাগরি",""));options($("category"),categories);
 $("search").oninput=render;$("category").onchange=render;
 tab("work");render();
}
run(init)();
