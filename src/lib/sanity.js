// Build-time public content API. No credentials in the client or generated pages.
const projectId = import.meta.env?.PUBLIC_SANITY_PROJECT_ID || "lcj9mo6y";
const dataset = import.meta.env?.PUBLIC_SANITY_DATASET || "production";
const apiVersion = "2026-12-15";
const imageFields = 'alt,credit,crop,hotspot,"url":asset->url,"width":asset->metadata.dimensions.width,"height":asset->metadata.dimensions.height';
const query = `{
 "articles": *[_type == "article" && defined(slug.current) && !(_id in path("drafts.**")) && !(_id in path("versions.**"))]{
  _id,_createdAt,title,slug,excerpt,category,tags,author,publishedAt,eventDate,seoTitle,seoDescription,results[]{player,division,placement},sources[]{label,url},photoGalleryUrl,
  mainImage{${imageFields}},gallery[]{${imageFields}},
  body[]{..., _type == "image" => {${imageFields}}}
 },
 "courts": *[_type == "court" && !(_id in path("drafts.**")) && !(_id in path("versions.**"))]{_id,title,slug,city,location,address,phone,email,website,aliases,description,image{${imageFields}}},
 "media": *[_type == "mediaSource" && !(_id in path("drafts.**")) && !(_id in path("versions.**"))]{_id,title,description,url,group,access,image{${imageFields}}}
}`;
export async function fetchPublishedContent() {
 if (!/^[a-z0-9]+$/.test(projectId) || !/^[a-z0-9_-]+$/.test(dataset)) throw new Error("Invalid Sanity configuration");
 const endpoint = new URL(`https://${projectId}.api.sanity.io/v${apiVersion}/data/query/${dataset}`);
 endpoint.searchParams.set("perspective","published");
 endpoint.searchParams.set("query",query);
 let error;
 for(let attempt=0;attempt<3;attempt++){
  try {
   const response = await fetch(endpoint,{signal:AbortSignal.timeout(15000),headers:{Accept:"application/json"}});
   if(!response.ok) throw new Error("Sanity HTTP "+response.status);
   const payload=await response.json();
   if(!payload.result || !["articles","courts","media"].every(k=>Array.isArray(payload.result[k]))) throw new Error("Invalid Sanity response");
   return payload.result;
  } catch(e) { error=e; if(attempt<2) await new Promise(resolve=>setTimeout(resolve,300*(attempt+1))); }
 }
 // Fail the build rather than reintroducing unpublished content. Cloudflare retains the last successful deployment.
 throw new Error("Sanity content fetch failed; keeping the last successful deployment.",{cause:error});
}
