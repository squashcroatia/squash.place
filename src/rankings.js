import rankings from "./content/psa-rankings.json" with { type: "json" };
import { psaSnapshot } from "./feed-schema.js";

const snapshot = psaSnapshot.parse(rankings);

export const officialPsa = "https://www.psasquashtour.com/rankings/";
export const esfRankings = {
  juniors: "https://esf.tournamentsoftware.com/ranking/ranking.aspx?rid=217",
  masters: "https://esf.tournamentsoftware.com/ranking/ranking.aspx?rid=203",
};

export const rankingPages = [
  { slug: "muski-psa", label: "Muška PSA ljestvica", tab: "Muškarci", players: snapshot.men },
  { slug: "zenski-psa", label: "Ženska PSA ljestvica", tab: "Žene", players: snapshot.women },
];

export const rankingDate = snapshot.date;
export const croatianPlayers = snapshot.croatianPlayers;
