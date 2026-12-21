import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import borders from "./content/court-borders.json";
import locations from "./content/court-cities.json";

export interface MapController { update(cards: HTMLElement[]): void }
const cities = locations as Record<string,{lat:number,lng:number}>;

export function createMap(panel: HTMLElement): MapController {
  const box = panel.querySelector<HTMLElement>("#court-map")!;
  const reset = panel.querySelector<HTMLButtonElement>("#map-reset")!;
  const map = L.map(box, { minZoom:5,maxZoom:10,zoomSnap:.25, scrollWheelZoom:false, attributionControl:false,
    zoomControl:false, maxBounds:[[39,9],[51,24]] });
  L.control.zoom({zoomInTitle:"Približi",zoomOutTitle:"Udalji"}).addTo(map);
  for (const [region, paths] of Object.entries(borders)) {
    const home = region === "croatia";
    for (const path of paths) {
      L.polygon(path as L.LatLngTuple[],{color:home ? "#8faaa0":"#ccd6db",weight:home?1.3:0.8,
        fillColor:home?"#faffed":"#f2f5f5",fillOpacity:1,interactive:false}).addTo(map);
    }
  }
  const layer = L.layerGroup().addTo(map);
  let entries: HTMLElement[] = [];
  function draw() {
    layer.clearLayers();
    const groups: {center:L.LatLng, cities:Set<string>, cards:HTMLElement[]}[] = [];
    for (const card of entries) {
      const city = card.dataset.city!;
      const location = cities[city];
      if (!location) continue;
      const point = L.latLng(location);
      let group = groups.find(g => map.latLngToLayerPoint(point).distanceTo(map.latLngToLayerPoint(g.center)) < 34);
      if (!group) {
        group = {center:point,cities:new Set(),cards:[]};
        groups.push(group);
      }
      group.cards.push(card);
      group.cities.add(city);
    }
    for (const {center, cities, cards} of groups) {
      const labels = Array.from(cities).join(", ");
      const marker = L.marker(center, {
        title:labels,
        icon:L.divIcon({className:"city-dot",html:String(cards.length),iconSize:[32,32]}),
      }).addTo(layer);
      marker.getElement()?.setAttribute("aria-label", labels + " · " + cards.length);
      const popup = document.createElement("div");
      popup.className = "city-links";
      const title = document.createElement("b");
      title.textContent = labels;
      popup.append(title);
      for (const card of cards) {
        const link = document.createElement("a");
        link.href = "#" + card.id;
        link.textContent = card.querySelector("h2")!.textContent;
        link.addEventListener("click",()=>{ map.closePopup(); card.focus({preventScroll:true}); });
        popup.append(link);
      }
      marker.bindPopup(popup,{maxHeight:208,maxWidth:225,closeButton:false});
      if (map.getZoom() > 7.5 || /Zagreb|Čakovec|Brijest|Slavonski Brod|Orašac|Pula|Kutina/.test(labels)) {
        const name = document.createElement("span");
        name.textContent = cards[0].dataset.city!;
        marker.bindTooltip(name,{permanent:true, direction:center.lng>17.5 ? "left":"right",className:"town-name",offset:[center.lng>17.5?-12:12,0]});
      }
    }
  }
  function fit() {
    if (!entries.length || panel.hidden) return;
    map.invalidateSize();
    const points = entries.map(c => cities[c.dataset.city!]).filter(Boolean);
    if (!points.length) return;
    map.fitBounds(L.latLngBounds(points),{maxZoom:8.75,padding:[36,57],animate:false});
    draw();
    reset.hidden = true;
  }
  map.on("zoomend", draw);
  map.on("dragend zoomend",()=>{ reset.hidden=false; });
  reset.addEventListener("click",fit);
  new ResizeObserver(fit).observe(box);
  return {update(cards) { entries = cards; fit(); }};
}
