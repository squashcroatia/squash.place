export const normalize = value => String(value ?? "").toLocaleLowerCase("hr").normalize("NFD").replace(/\p{Diacritic}/gu,"").replace(/đ|dj/g,"d");
export function safeUrl(value, internal = false) {
 if(typeof value !== "string" || !value || /[\u0000-\u0020\\]/.test(value)) return null;
 if(internal && value.startsWith("/") && !value.startsWith("//")) return value;
 try { const u=new URL(value); return ["https:","http:"].includes(u.protocol) && !u.username && !u.password ? u.href : null; } catch {return null;}
}
export function imageUrl(image,width=1200,height=0){
 const url=safeUrl(image?.url);
 if(!url || new URL(url).hostname!=="cdn.sanity.io") return null;
 const u=new URL(url); u.searchParams.set("auto","format");u.searchParams.set("w",String(width));u.searchParams.set("q","82");
 if(height>0){u.searchParams.set("h",String(height));u.searchParams.set("fit","crop");
  const x=image.hotspot?.x,y=image.hotspot?.y;
  if(Number.isFinite(x)&&Number.isFinite(y)){u.searchParams.set("crop","focalpoint");u.searchParams.set("fp-x",String(Math.max(0,Math.min(1,x))));u.searchParams.set("fp-y",String(Math.max(0,Math.min(1,y))));}
 }else{u.searchParams.set("fit","max");}
 return u.href;
}
export function plainText(body=[]){return (body||[]).filter(b=>b?._type==="block").map(b=>(b.children||[]).map(s=>s.text||"").join("")).join(" ");}
export const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function inline(block){return (block.children||[]).map(span=>{
 if(span._type!=="span") return "";
 let h=escapeHtml(span.text).replace(/\n/g,"<br>");
 for(const mark of span.marks||[]){
  const tag={strong:"strong",em:"em",underline:"u","strike-through":"s",code:"code"}[mark];
  if(tag){h="<"+tag+">"+h+"</"+tag+">";continue;}
  const annotation=(block.markDefs||[]).find(d=>d._key===mark);
  const href=annotation?._type==="link"?safeUrl(annotation.href,true):null;
  if(href)h='<a href="'+escapeHtml(href)+'"'+(href.startsWith("/")?"":' target="_blank" rel="noopener noreferrer"')+'>'+h+'</a>';
 }
 return h;
}).join("");}
export function portableHtml(body=[]){
 let html="",list=[];
 function flush(){if(!list.length)return;let stack=[];
  for(const item of list){const level=Math.max(1,Math.min(6,item.level||1));const tag=item.listItem==="number"?"ol":"ul";
   while(stack.length>level){html+="</li></"+stack.pop()+">";}
   if(stack.length===level&&stack.at(-1)!==tag){html+="</li></"+stack.pop()+">";}
   if(stack.length===level){html+="</li><li>"+inline(item);}
   else{while(stack.length<level){html+="<"+tag+"><li>";stack.push(tag);}html+=inline(item);}
  }while(stack.length)html+="</li></"+stack.pop()+">";list=[];
 }
 for(const block of body||[]){
  if(block?._type==="block"&&block.listItem){list.push(block);continue;}flush();
  if(block?._type==="block"){const tag=({h1:"h2",h2:"h2",h3:"h3",h4:"h4",h5:"h5",h6:"h6",blockquote:"blockquote"})[block.style]||"p";html+="<"+tag+">"+inline(block)+"</"+tag+">";}
  else if(block?._type==="image"){const src=imageUrl(block,1000);if(src)html+='<figure class="article-photo"><img loading="lazy" decoding="async" src="'+escapeHtml(src)+'" alt="'+escapeHtml(block.alt)+'">'+(block.credit?'<figcaption>'+escapeHtml(block.credit)+'</figcaption>':"")+'</figure>';}
 }flush();return html;
}
export function articleFromSanity(a){
 const slug=a.slug?.current;
 if(!slug || !/^[a-zA-Z0-9][a-zA-Z0-9._~-]*$/.test(slug)) return null;
 const body=Array.isArray(a.body)?a.body:[];
 const date=(a.eventDate||a.publishedAt||a._createdAt||"").slice(0,10);
 const parsed=new Date(date);
 const dateLabel=Number.isNaN(parsed.valueOf())?"":new Intl.DateTimeFormat("hr-HR",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(parsed);
 return {slug,title:a.title||"Članak",summary:a.excerpt||"",category:a.category||"Vijesti",tags:a.tags||[],author:a.author||"",date,dateLabel,publishedAt:a.publishedAt||a._createdAt||"",eventDate:a.eventDate||"",body,paragraphs:body.filter(b=>b._type==="block").map(b=>(b.children||[]).map(s=>s.text||"").join("")),minutes:Math.max(1,Math.ceil(plainText(body).trim().split(/\s+/).filter(Boolean).length/180)),
 photo:a.mainImage?.url?a.mainImage:null,gallery:(a.gallery||[]).filter(g=>g.url),results:a.results||[],sources:(a.sources||[]).filter(s=>safeUrl(s.url,true)).map(s=>({name:s.label||"Izvor",url:safeUrl(s.url,true)})),photoGalleryUrl:safeUrl(a.photoGalleryUrl),seoTitle:a.seoTitle||a.title,seoDescription:a.seoDescription||a.excerpt};
}
export function courtFromSanity(c){
 const lines=(c.description||"").split("\n");
 return {id:c._id,slug:c.slug?.current,name:c.title||"",city:c.city||"",location:c.location||"",address:c.address||"",phone:c.phone,email:c.email,aliases:c.aliases||[],note:lines.filter(l=>!l.startsWith("Izvor podataka: ")&&!l.startsWith("Vrsta kontakta: ")).join("\n"),source:safeUrl(lines.find(l=>l.startsWith("Izvor podataka: "))?.slice("Izvor podataka: ".length)),contactLabel:lines.find(l=>l.startsWith("Vrsta kontakta: "))?.slice("Vrsta kontakta: ".length),contactUrl:safeUrl(c.website),image:c.image};
}
export function searchTerms(value){return normalize(value).trim().split(/\s+/).filter(Boolean);}
export function matches(text,query){return searchTerms(query).every(t=>normalize(text).includes(t));}
export const medal=placement=>({"1":"🥇","2":"🥈","3":"🥉"}[String(placement).trim().replace(/\.$/,"")]||"");
