// Corrections apply only while the same asset still carries the old wording.
export function photoText(ref,alt,caption) {
  if(ref==="image-fba704ae5d0167ae24ddfbf7c06d1923129e7fde-960x1533-webp"){
    if(alt==="LA 2028 logo") alt="Šareni znak Igara u Los Angelesu 2028. iznad olimpijskih krugova";
    if(caption==="Universal Studios, lokacija olimpijskog turnira u squashu 2028. Fotografija iz 2024. Peter Zakhary / World Squash")
      caption="Znak Olimpijskih igara u Los Angelesu 2028.";
  }
  if(ref==="image-6466b9383bcb5ff9a4e7203b11cb077a3d3f5fc4-996x1327-png"){
    if(alt==="SJO 2026, medalje za U13") alt="Trojica juniora s medaljama u kategoriji do 13 godina u dvorani Squash Land";
    if(caption==="Mađarski junior na Slovenian Junior Openu u Ljubljani, 2026. Mađarski squash savez")
      caption="Osvajači medalja na Slovenian Junior Openu u Ljubljani 2026. · Mađarski squash savez";
  }
  if(ref==="image-409216692568a9a0109462439df428595a9e6d71-1200x1600-jpg"){
    if(alt==="Osvajači medalja u kategoriji BU15 na postolju na Slovak Junior Openu 2026. u Bratislavi")
      alt="Trojica dječaka s peharima na pobjedničkom postolju na terenu u Bratislavi";
    caption ||= "Slovak Junior Open 2026. u Bratislavi, kategorija dječaka do 15 godina.";
  }
  return {alt,caption};
}

// A source, host or federation is not necessarily the photographer.
const creators=[
  ["Foto Gzzz","Gzzz"],["Paul Harries / PSA World Championships","Paul Harries"],
  ["Lennard Jessen / DSQV","Lennard Jessen"],["Jens Buurgaard Nielsen","Jens Buurgaard Nielsen"],
  ["© whatnathansaw / World Squash","whatnathansaw"],
  ["© Rogue Gun Photography and Media / ESF","Rogue Gun Photography and Media","Organization"]
];

export function indexPhotos(article) {
  if(!article) return [];
  const images=[article.photo,...(article.inlinePhotos||[]),...(article.galleryPhotos||[])];
  const unique=new Map();
  for(const p of images) {
    if(!p?.sanitySrc || p.previewOnly || p.ai || !p.alt?.trim() || unique.has(p.src)) continue;
    unique.set(p.src,p);
  }
  return [...unique.values()];
}

export function imageObject(p) {
  const match=creators.find(([text])=>p.caption?.endsWith(text) || p.caption?.includes(text+" ·"));
  const width=Math.min(p.width,1600);
  return {"@type":"ImageObject",url:p.src,contentUrl:p.src,width,height:Math.round(width*p.height/p.width),
    description:p.alt,caption:p.caption || undefined,creditText:match?.[0],
    creator:match ? {"@type":match[2] || "Person",name:match[1]} : undefined,
    license:p.licenseUrl,isBasedOn:p.source};
}
