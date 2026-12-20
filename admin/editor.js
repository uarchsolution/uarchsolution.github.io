// UAS draft editor: no credentials, no network writes.
const $ = id => document.getElementById(id);
let original, draft;
const blocked = new Set(["gate","__proto__","constructor","prototype"]);
function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).filter(([k])=>!blocked.has(k)).map(([k,v])=>[k,clean(v)]));
  return value;
}
function safeTree(value) {
  if (Array.isArray(value)) return value.every(safeTree);
  if (value !== null && typeof value === "object")
    return Object.entries(value).every(([k,v]) => !blocked.has(k) && safeTree(v));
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
function status(message){ $("status").textContent=message; }
function show(){const key=$("section").value; $("value").value=JSON.stringify(draft[key],null,2);}
function apply(){
  const key=$("section").value;
  if (!Object.hasOwn(original,key)) throw Error("Unknown section.");
  const value=JSON.parse($("value").value);
  if(!sameShape(original[key],value)) throw Error("Content structure must match the original. Empty source arrays require a reviewed schema before adding items.");
  draft[key]=clean(value);
}
function run(fn){try{fn()}catch(e){status(e.message)}}
async function init(){
  const response=await fetch("../studio.json",{cache:"no-store",credentials:"omit"});
  if(!response.ok) throw Error("Content could not be loaded.");
  const source=await response.json();
  if (!source || typeof source !== "object" || Array.isArray(source)) throw Error("Invalid content root.");
  original=clean(source);
  if (!safeTree(original) || Object.keys(original).length === 0) throw Error("Invalid content structure.");
  draft=structuredClone(original);
  for(const key of Object.keys(original)){const option=document.createElement("option");option.value=key;option.textContent=key;$("section").append(option);}
  show(); $("controls").disabled=false; status("Draft loaded. No changes are published.");
}
$("section").addEventListener("change",show);
$("apply").addEventListener("click",()=>run(()=>{apply();status("Section saved in memory.");}));
$("reset").addEventListener("click",()=>run(()=>{if(confirm("Discard all draft changes?")){draft=structuredClone(original);show();status("Draft reset.");}}));
$("export").addEventListener("click",()=>run(()=>{apply();const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)+"\n"],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="studio.draft.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status("Draft exported for review. Nothing published.");}));
init().catch(e=>status(e.message));
