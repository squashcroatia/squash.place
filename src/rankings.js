import snapshot from "./content/psa-rankings.json";

export const officialPsa = "https://www.psasquashtour.com/rankings/";
export const esfRankings = {
  juniors: "https://esf.tournamentsoftware.com/ranking/ranking.aspx?rid=217",
  masters: "https://esf.tournamentsoftware.com/ranking/ranking.aspx?rid=203",
};

export const rankingPages = [
  { slug: "muski-psa", label: "Muški PSA ranking", players: snapshot.men },
  { slug: "zenski-psa", label: "Ženski PSA ranking", players: snapshot.women },
];

export const rankingDate = snapshot.date;
