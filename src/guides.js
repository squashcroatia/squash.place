import {production} from "./domains.js";
import snapshot from "./content/guide-preview.json" with {type:"json"};

// Public routes are stable even when the editor changes the headline.
export const topics = [
  {slug:"sto-je-squash",group:"Osnove igre",see:["pravila","dimenzije-terena","squash-ili-padel"]},
  {slug:"pravila",group:"Osnove igre",see:["dimenzije-terena","rjecnik","sto-je-squash"]},
  {slug:"dimenzije-terena",group:"Osnove igre",see:["pravila","sto-je-squash","rjecnik"]},
  {slug:"reketi",group:"Oprema i troškovi",see:["loptice","tenisice","cijene"]},
  {slug:"loptice",group:"Oprema i troškovi",see:["reketi","djeca","pravila"]},
  {slug:"tenisice",group:"Oprema i troškovi",see:["reketi","cijene","sto-je-squash"]},
  {slug:"cijene",group:"Oprema i troškovi",see:["reketi","loptice","tenisice"]},
  {slug:"djeca",group:"Osnove igre",see:["loptice","reketi","pravila"]},
  {slug:"povijest",group:"Sport i povijest",see:["olimpijske-igre","dimenzije-terena","sto-je-squash"]},
  {slug:"olimpijske-igre",group:"Sport i povijest",see:["povijest","pravila","rjecnik"]},
  {slug:"squash-ili-padel",group:"Sport i povijest",see:["sto-je-squash","pravila","cijene"]},
  {slug:"rjecnik",group:"Osnove igre",see:["pravila","dimenzije-terena","olimpijske-igre"]},
];
export const topicFor = slug => topics.find(t=>"vodic-"+t.slug===slug);
export const guideHome="/squash/";
export const guideURL = slug => guideHome+slug+"/";

export function firstVisit(guide) {
  if (production || guide?.title !== "Squash za početnike") return guide;
  return {...guide,...snapshot.first,summary:snapshot.first.excerpt};
}

// Never query Sanity drafts from a public Worker. Only the preview may use the reviewed copy.
export function guides(portal, live=production) {
  return topics.flatMap(topic=>{
    const published=portal?.guides?.find(a=>a.slug==="vodic-"+topic.slug);
    const copy=live ? null : snapshot[topic.slug];
    if (!published && !copy) return [];
    const article=published ?? {
      ...copy, modified:"2026-12-21",author:"Squash.place",
      body:copy.body.map(line=>({_type:"block",style:line.startsWith("#")?"h2":"normal",
        children:[{_type:"span",text:line.replace(/^#/,"")}]}))
    };
    return [{...article,...topic,section:"za-pocetnike",category:"Squash vodič",href:guideURL(topic.slug)}];
  });
}
