// Repeatable migration for the original public content. Dry run by default.
// SANITY_MIGRATION_TOKEN must be supplied only in the environment, never committed.
import {readFile} from "node:fs/promises";
const project=process.env.PUBLIC_SANITY_PROJECT_ID||"lcj9mo6y";
const dataset=process.env.PUBLIC_SANITY_DATASET||"production";
const token=process.env.SANITY_MIGRATION_TOKEN;
const apply=process.argv.includes("--apply");
if(apply&&!token)throw new Error("SANITY_MIGRATION_TOKEN is required for --apply");
const base=new URL(`https://${project}.api.sanity.io/v2026-12-15/`);
const headers=token?{Authorization:"Bearer "+token}:{};
async function request(path,options={}){
 const response=await fetch(new URL(path,base),{...options,headers:{...headers,...options.headers}});
 if(!response.ok)throw new Error("Sanity request failed: HTTP "+response.status);
 return response.json();
}
const read=path=>readFile(new URL("../"+path,import.meta.url),"utf8");
const source=await read("src/legacy-articles.js");
const raw=source.slice(source.indexOf("const originalArticles = [")+"const originalArticles = ".length,source.indexOf(";\n\nexport const categories"));
const original=JSON.parse(raw.replace(/([{,]\s*)([a-zA-Z]\w*):/g,'$1"$2":').replace(/,\s*([}\]])/g,'$1'));
const articles=[...original];
for(const [i,name] of ["hrvatska","svijet"].entries()){
 for(const a of JSON.parse(await read("src/content/"+name+".json")))articles.push({...a,category:i?"Svijet":"Hrvatska",photo:a.slug.includes("junior")?original[2].photo:original[0].photo});
}
const oldCourts=JSON.parse(await read("src/content/squash-tereni.json"));
const slugify=s=>s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const renamed={"Orašac":"Dubrovnik (Orašac)","Buzdohanj":"Čavle (Buzdohanj)","Tar":"Poreč (Tar)","Brijest":"Osijek"};
const query='*[_type in ["article","court"]]{_id,_type,title,"slug":slug.current}';
const queryUrl="data/query/"+dataset+"?perspective="+(token?"raw":"published")+"&query="+encodeURIComponent(query);
const current=(await request(queryUrl)).result;
const exists=(type,slug,id)=>current.some(d=>d._type===type&&(d.slug===slug||d._id===id||d._id==="drafts."+id));
const pendingArticles=articles.filter(a=>!exists("article",a.slug,"legacy-"+a.slug));
const pendingCourts=oldCourts.filter(c=>{const slug=slugify(c.city==="Brijest"?"Squasher":c.name);return !exists("court",slug,"legacy-court-"+slug);});
console.log({articlesToCreate:pendingArticles.length,courtsToCreate:pendingCourts.length,mode:apply?"apply":"dry run",draftCheck:!!token});
if(!apply)process.exit(0);
const uploaded=new Map();
async function photoRef(photo){
 if(uploaded.has(photo.src))return uploaded.get(photo.src);
 const filename=photo.src.split("/").at(-1);
 const bytes=await readFile(new URL("../public"+photo.src,import.meta.url));
 const result=await request("assets/images/"+dataset+"?filename="+encodeURIComponent(filename),{method:"POST",headers:{"Content-Type":"image/webp"},body:bytes});
 const ref=result.document?._id;if(!ref)throw new Error("Image upload did not return an ID");
 uploaded.set(photo.src,ref);return ref;
}
const block=(text,i)=>({_type:"block",_key:"b"+i,style:"normal",markDefs:[],children:[{_type:"span",_key:"s"+i,text,marks:[]}]});
const mutations=[];
for(const a of pendingArticles){
 const photo=a.photo;
 mutations.push({createIfNotExists:{_type:"article",_id:"legacy-"+a.slug,title:a.title,slug:{_type:"slug",current:a.slug},excerpt:a.summary,body:a.paragraphs.map(block),category:a.category,publishedAt:a.date+"T00:00:00Z",mainImage:{_type:"image",asset:{_type:"reference",_ref:await photoRef(photo)},alt:photo.alt,credit:photo.caption+" "+photo.author+" · "+photo.license},sources:[...a.sources,{name:"Izvor fotografije",url:photo.source},{name:photo.license,url:photo.licenseUrl}].map((s,i)=>({_type:"source",_key:"s"+i,label:s.name,url:s.url})),seoTitle:a.title,seoDescription:a.summary}});
}
for(const c of pendingCourts){
 const special=c.city==="Brijest",title=special?"Squasher":c.name,slug=slugify(title);
 mutations.push({createIfNotExists:{_type:"court",_id:"legacy-court-"+slug,title,slug:{_type:"slug",current:slug},city:renamed[c.city]||c.city,...(renamed[c.city]?{location:c.city,aliases:[c.city,renamed[c.city].split(" (")[0],...(special?["Squasher"]:[])]}:{}),address:special?"Ul. Zapadno predgrađe bb, 31000 Brijest":c.address+", "+c.postal+" "+c.city,...(c.phone?{phone:special?"091 203 2444":c.phone}:{}),...(special?{email:"hello@squasher.hr"}:c.email?{email:c.email}:{}),website:special?"https://www.squasher.hr/":c.contactUrl,description:[c.note,c.contactLabel?"Vrsta kontakta: "+c.contactLabel:"",c.source?"Izvor podataka: "+c.source:""].filter(Boolean).join("\n")}});
}
for(let i=0;i<mutations.length;i+=10)await request("data/mutate/"+dataset,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mutations:mutations.slice(i,i+10)})});
console.log("Migration complete; no existing documents overwritten.");
