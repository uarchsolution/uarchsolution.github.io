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
let currentKey="";
function show(){const key=$("section").value; currentKey=key; $("value").value=JSON.stringify(draft[key],null,2);}
function switchSection(){const next=$("section").value;if(!currentKey||next===currentKey)return;const edited=$("value").value!==JSON.stringify(draft[currentKey],null,2);if(edited&&!confirm("Discard unsaved changes in this section? Save the section first to keep them.")){$("section").value=currentKey;return;}show();}
function apply(){
  const key=$("section").value;
  if (!Object.hasOwn(original,key)) throw Error("Unknown section.");
  if ($("value").value.length > 1000000) throw Error("Section exceeds draft size limit.");
  const value=JSON.parse($("value").value);
  if(!sectionShape(key,value)) throw Error("Content structure must match the section schema.");
  validateSection(key,value);
  const candidate={...draft,[key]:clean(value)};
  validateDraft(candidate);
  draft=candidate;
}
function run(fn){try{fn()}catch(e){status(e.message)}}
async function init(){
  const response=await fetch("../studio.json",{cache:"no-store",credentials:"omit",redirect:"error"});
  if(!response.ok) throw Error("Content could not be loaded.");
  const raw=await response.text();
  if (raw.length > 1000000) throw Error("Content exceeds draft size limit.");
  const source=JSON.parse(raw);
  if (!source || typeof source !== "object" || Array.isArray(source)) throw Error("Invalid content root.");
  if (!safeTree(source) || Object.keys(source).length === 0) throw Error("Invalid content structure.");
  original=clean(source);
  validateDraft(original);
  draft=structuredClone(original);
  for(const key of Object.keys(original)){const option=document.createElement("option");option.value=key;option.textContent=key;$("section").append(option);}
  show(); $("controls").disabled=false; status("Draft loaded. No changes are published.");
}
$("section").addEventListener("change",switchSection);
$("apply").addEventListener("click",()=>run(()=>{apply();status("Section saved in memory.");}));
$("reset").addEventListener("click",()=>run(()=>{if(confirm("Discard all draft changes?")){draft=structuredClone(original);show();status("Draft reset.");}}));
$("export").addEventListener("click",()=>run(()=>{apply();const url=URL.createObjectURL(new Blob([validateDraft(draft)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="studio.draft.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status("Draft exported for review. Nothing published.");}));
$("import").addEventListener("change",async()=>{const file=$("import").files[0];if(!file)return;try{if(file.size>1000000)throw Error("Draft exceeds size limit.");const next=JSON.parse(await file.text());validateDraft(next);if(confirm("Replace the current draft with the selected file?")){draft=structuredClone(next);show();status("Draft imported. Nothing published.");}}catch(e){status(e.message)}finally{$("import").value="";}});
init().catch(e=>status(e.message));
