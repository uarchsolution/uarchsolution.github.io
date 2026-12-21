import{O as e,T as t,b as categories,d as useContent,g as getProjects,t as Header,u as useLanguage,w as jsxRuntime,x as CloseIcon}from"./index-uas-20261221r2.js";
const React=e(t()),{jsx,jsxs}=jsxRuntime();
const FEATURED_ID="uas-exterior-urban-apartment";
const FEATURED_FALLBACK={"id":"uas-exterior-urban-apartment","img":"/media/portfolio/uas-exterior-urban-apartment.webp","title":"Urban Apartment Residence","cat":"Exterior","type":"Residential","floors":"Not specified","style":"Contemporary","area":"Not specified","features":"Layered massing, contrasting facade accents, balconies and landscape setting.","status":"3D Visualization"};
function preventMenu(event){event.preventDefault()}
function Portfolio(){
 const {content,ready}=useContent();
 const {t,lang,tx}=useLanguage();
 const all=getProjects(content).filter(project=>project.id!=="night"&&project.img!=="/media/work-night.jpg");
 const featured=all.find(project=>project.id===FEATURED_ID)||(!ready?FEATURED_FALLBACK:all.find(project=>project.cat==="Exterior")||all[0]);
 const ordered=[...categories].sort((a,b)=>(a.en==="Exterior"?-1:0)-(b.en==="Exterior"?-1:0));
 const groups=ordered.map(category=>({...category,items:all.filter(project=>project.cat===category.en&&project.id!==featured?.id).sort((a,b)=>category.en==="Exterior"?Number(a.id==="apt")-Number(b.id==="apt"):0)})).filter(category=>category.items.length);
 const [selected,setSelected]=React.useState(null);
 const closeRef=React.useRef(null);
 React.useEffect(()=>{
  if(!selected)return;
  const active=document.activeElement,oldOverflow=document.body.style.overflow;
  document.body.style.overflow="hidden";closeRef.current?.focus();
  const keydown=event=>{if(event.key==="Escape"){event.preventDefault();setSelected(null)}else if(event.key==="Tab"){event.preventDefault();closeRef.current?.focus()}};
  document.addEventListener("keydown",keydown);
  return()=>{document.removeEventListener("keydown",keydown);document.body.style.overflow=oldOverflow;active?.focus?.()};
 },[selected]);
 const translated=(project,field)=>tx(project[field],"work."+project.id+"."+field);
 const textLabel=(english,bengali)=>lang==="bn"?bengali:english;
 const imageButton=(project,isFeatured=false)=>jsx("button",{type:"button",className:"uas-project-media"+(isFeatured?" uas-project-media--featured":""),"aria-label":textLabel("View full image: ","সম্পূর্ণ ছবি দেখুন: ")+translated(project,"title"),onClick:()=>setSelected(project),children:jsx("img",{src:project.img,alt:translated(project,"title"),draggable:false,onContextMenu:preventMenu,loading:isFeatured?"eager":"lazy",decoding:"async",...(isFeatured?{fetchPriority:"high"}:{})})});
 const details=project=>jsxs("dl",{className:"uas-project-details",children:["type","floors","style","area"].map(field=>jsxs("div",{children:[t(field)," ",jsx("span",{children:translated(project,field)})]},field))});
 const card=(project,isFeatured=false)=>jsxs("article",{className:"uas-project-card"+(isFeatured?" uas-project-card--featured":""),children:[imageButton(project,isFeatured),jsxs("div",{className:"uas-project-copy",children:[jsxs("div",{className:"uas-project-titleline",children:[jsx("h3",{children:translated(project,"title")}),jsx("span",{className:"uas-project-status",children:translated(project,"status")})]}),details(project),jsx("p",{className:"uas-project-description",children:translated(project,"features")})]})]},project.id);
 return jsxs("div",{className:"pb-20",children:[
  jsx(Header,{kicker:t("worksKicker"),title:tx(content.portfolioTitle,"portfolioTitle"),lede:tx(content.portfolioLede,"portfolioLede")}),
  jsxs("div",{className:"uas-portfolio-showcase",children:[
   featured&&jsxs("section",{className:"uas-featured-project",children:[jsx("h2",{className:"uas-showcase-heading",children:textLabel("Featured Project","নির্বাচিত প্রকল্প")}),card(featured,true)]}),
   groups.map(group=>jsxs("section",{className:"uas-gallery-section",children:[jsx("h2",{className:"uas-showcase-heading",children:lang==="bn"?content.bn["section."+group.en]||group.bn:group.en}),jsx("div",{className:"uas-project-grid",children:group.items.map(project=>card(project))})]},group.en)),
   !featured&&groups.length===0&&jsx("p",{className:"text-sm text-muted",children:t("empty")})
  ]}),
  selected&&jsxs("div",{className:"uas-image-dialog",role:"dialog","aria-modal":true,"aria-label":translated(selected,"title"),onClick:()=>setSelected(null),children:[jsx("button",{type:"button",ref:closeRef,"aria-label":t("close"),className:"uas-image-close",onClick:()=>setSelected(null),children:jsx(CloseIcon,{className:"size-5"})}),jsx("img",{src:selected.img,alt:translated(selected,"title"),draggable:false,onContextMenu:preventMenu,onClick:event=>event.stopPropagation()})]})
 ]})
}
export{Portfolio as component};
