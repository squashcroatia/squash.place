// Juniorke, seniorke i veteranke, zatim iste dobne skupine za muškarce.
function categoryOrder(division) {
  const label = (division ?? "").trim();
  const women = /^(?:G|W|Ž|Seniorke|Juniorke|Veteranke|Djevoj)|Girls|Women/i.test(label);
  const age = Number(label.match(/\d+/)?.[0] ?? (/^junior/i.test(label) ? 19 : 30));
  return (women ? 0 : 1000) + age;
}

export function carouselSelection(articles) {
  const timestamp = item => Date.parse(item.publishedAt || item.order || item.date);
  return [...articles].sort((a, b) => timestamp(b) - timestamp(a)).slice(0, 3);
}

export function orderedResults(rows) {
  return rows?.filter(Boolean).sort((a,b) =>
    categoryOrder(a.division) - categoryOrder(b.division) ||
    parseInt(a.placement,10) - parseInt(b.placement,10));
}

// Oznake ostaju dostupne i u pretrazi koja ne preuzima cijelu tablicu.
export function articleTags(article) {
  const players = article.resultPlayers ?? article.results?.map(row => row?.player) ?? [];
  const tags = [...(article.tags ?? []), ...players];
  return [...new Set(tags.filter(tag => typeof tag === "string")
    .map(tag => tag.trim().replace(/\s+/g," ").normalize("NFC")).filter(Boolean))];
}

export function articleSources(sources = []) {
  let hasESF = false;
  return sources.filter(source => {
    if (!source?.url || !URL.canParse(source.url)) return false;
    const {hostname,pathname,protocol} = new URL(source.url);
    if (!["https:", "http:"].includes(protocol)) return false;
    if (/\b(?:popis|lista)\s+(?:svih\s+)?(?:prijavljenih|sudionika|igrača|igračica|natjecatelja|prijava)\b/i.test(source.label ?? source.name ?? "")) return false;
    if (hostname === "esf.tournamentsoftware.com") {
      if (hasESF || !/\/(winners\.aspx|winners|results)\/?$/i.test(pathname)) return false;
      hasESF = true;
    }
    return !/(^|\.)tournamentsoftware\.com$/.test(hostname) || !/\/(players|teams)(\.aspx)?\/?$/i.test(pathname);
  });
}
