import {fetchPublishedContent} from "./lib/sanity.js";
import {articleFromSanity,courtFromSanity,safeUrl} from "./lib/content.js";
import {articles as legacy} from "./legacy-articles.js";
import legacyCourts from "./content/squash-tereni.json";
export const categories=[
 {name:"Hrvatska",slug:"hrvatska"},{name:"Svijet",slug:"svijet"},{name:"Za početnike",slug:"za-pocetnike"},{name:"Trening",slug:"trening"},{name:"Oprema",slug:"oprema"},{name:"Media",slug:"media-clanci"}
];
const offline=import.meta.env?.SANITY_OFFLINE==="1" || (typeof process!=="undefined"&&process.env.SANITY_OFFLINE==="1");
const data=offline?{articles:[],courts:[],media:[]}:await fetchPublishedContent();
export const articles=(offline?legacy:data.articles.map(articleFromSanity).filter(Boolean)).map(a=>a.category==="Junior Squash"?{...a,category:"Hrvatska",tags:[...new Set([...(a.tags||[]),"Juniori"])]}:a).sort((a,b)=>(b.publishedAt||b.date).localeCompare(a.publishedAt||a.date)||a.slug.localeCompare(b.slug));
if(new Set(articles.map(a=>a.slug)).size!==articles.length) throw new Error("Duplicate article slugs in published Sanity content");
const renamed={"Orašac":"Dubrovnik (Orašac)","Buzdohanj":"Čavle (Buzdohanj)","Tar":"Poreč (Tar)","Brijest":"Osijek"};
export const courts=offline?legacyCourts.map(c=>({...c,city:renamed[c.city]||c.city,location:c.city,address:c.address+", "+c.postal+" "+c.city,...(c.city==="Brijest"?{name:"Squasher",email:"hello@squasher.hr",phone:"091 203 2444",contactUrl:"https://www.squasher.hr/"}:{})})):data.courts.map(courtFromSanity);
export const media=data.media.filter(m=>safeUrl(m.url)).map(m=>({...m,url:safeUrl(m.url)}));
export const newsArticles=articles.filter(a=>!["Za početnike","Trening","Oprema"].includes(a.category)).sort((a,b)=>b.date.localeCompare(a.date)||b.publishedAt?.localeCompare(a.publishedAt||"")||a.slug.localeCompare(b.slug));
export const lead=newsArticles[0];
