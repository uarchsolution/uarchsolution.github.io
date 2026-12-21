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
function validateSection(key, value) {
  const imagePath = v => typeof v === "string" && /^\/media\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:png|jpe?g|webp|avif)$/i.test(v);
  const nonempty = v => typeof v === "string" && v.trim().length > 0;
  if (["projects","interiors"].includes(key)) {
    const ids = new Set();
    for (const item of value) {
      if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(item.id) || ids.has(item.id)) throw Error("Invalid or duplicate card ID.");
      ids.add(item.id);
      if (key === "projects" && !imagePath(item.img)) throw Error("Project images must use a local /media/ raster image path.");
      if (key === "interiors" && item.img !== "") throw Error("Interior cards are service-only until verified imagery is approved.");
      for (const field of Object.keys(item)) if (field !== "img" && !nonempty(item[field])) throw Error("Required card field: " + field);
    }
  }
  if (["logoLockup","logoMark","heroImage"].includes(key) && value !== "" && !imagePath(value)) throw Error("Use a local /media/ raster image path.");
  if (["construction","design"].includes(key) && value.some(item => !Number.isFinite(item.rate) || item.rate <= 0)) throw Error("Rates must be positive finite numbers.");
  if (["phonePrimary","phoneSecondary"].includes(key) && !/^\+8801[3-9]\d{2}-?\d{6}$/.test(value)) throw Error("Use a valid Bangladesh mobile number in international format.");
  if (key === "email" && !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(value)) throw Error("Use a plain email address without URL parameters.");
  if (["mapLat","mapLng"].includes(key) && (!nonempty(value) || !/^-?\d+(?:\.\d+)?$/.test(value) || Math.abs(Number(value)) > (key === "mapLat" ? 90 : 180))) throw Error("Invalid map coordinate.");
}
function validateDraft(candidate) {
  if (!safeTree(candidate) || !sameShape(original,candidate)) throw Error("Invalid draft structure.");
  for (const [key,value] of Object.entries(candidate)) validateSection(key,value);
  const serialized=JSON.stringify(candidate,null,2)+"\n";
  if (serialized.length > 1000000) throw Error("Draft exceeds total size limit.");
  return serialized;
}
function status(message){ $("status").textContent=message; }
function show(){const key=$("section").value; $("value").value=JSON.stringify(draft[key],null,2);}
function apply(){
  const key=$("section").value;
  if (!Object.hasOwn(original,key)) throw Error("Unknown section.");
  if ($("value").value.length > 1000000) throw Error("Section exceeds draft size limit.");
  const value=JSON.parse($("value").value);
  if(!sameShape(original[key],value)) throw Error("Content structure must match the original. Empty source arrays require a reviewed schema before adding items.");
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
$("section").addEventListener("change",show);
$("apply").addEventListener("click",()=>run(()=>{apply();status("Section saved in memory.");}));
$("reset").addEventListener("click",()=>run(()=>{if(confirm("Discard all draft changes?")){draft=structuredClone(original);show();status("Draft reset.");}}));
$("export").addEventListener("click",()=>run(()=>{apply();const url=URL.createObjectURL(new Blob([validateDraft(draft)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="studio.draft.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status("Draft exported for review. Nothing published.");}));
init().catch(e=>status(e.message));
