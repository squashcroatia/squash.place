import croatia from "./content/hrvatska.json";
import world from "./content/svijet.json";

const originalArticles = [
  {
    slug: "squash-olimpijske-igre-la28",
    category: "Svijet",
    photo: {
      src: "/photos/la28.webp",
      alt: "Dvoje igrača na squash terenu s crvenim linijama",
      caption: "Arhivska fotografija squash meča u Haagu, 2006.",
      author: "Jens Buurgaard Nielsen",
      source: "https://commons.wikimedia.org/wiki/File:Squash_court.JPG",
      license: "CC BY-SA 3.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    },
    date: "2026-06-22",
    dateLabel: "22. lipnja 2026.",
    title: "Squash prvi put na Olimpijskim igrama",
    summary: "U Los Angelesu će se za prve olimpijske medalje u squashu natjecati 16 igračica i 16 igrača.",
    paragraphs: [
      "Međunarodni olimpijski odbor u listopadu 2023. u Mumbaiju uvrstio je squash u program Igara u Los Angelesu 2028. Squash će se na Igrama prvi put igrati u dvije pojedinačne konkurencije, muškoj i ženskoj.",
      "Kvalifikacijski sustav iz lipnja 2026. predviđa po 16 mjesta u svakoj konkurenciji. Od toga pet mjesta dolazi s kontinentalnih igara, a osam se dodjeljuje prema svjetskoj ljestvici PSA od 22. svibnja 2028.",
      "Preostala tri mjesta u svakoj konkurenciji predviđena su za zemlju domaćina, mjesto po načelu univerzalnosti i završni svjetski kvalifikacijski turnir.",
    ],
    sources: [
      { name: "Međunarodni olimpijski odbor · odluka o programu LA28", url: "https://newsroom.olympics.com/record/1285/media_id/3882" },
      { name: "World Squash i MOO · službeni kvalifikacijski sustav", url: "https://stillmed.olympics.com/media/Documents/Olympic-Games/LA28/SQU-LA28-Qualification-System.pdf" },
    ],
  },
  {
    slug: "amina-orfi-mostafa-asal-giza-2026",
    category: "Svijet",
    photo: {
      src: "/photos/asal.webp",
      alt: "Mostafa Asal i Ali Farag na staklenom squash terenu",
      caption: "Mostafa Asal i Ali Farag u finalu PSA World Tour Finals 2023./24.",
      author: "Nettrom",
      source: "https://commons.wikimedia.org/wiki/File:Ali_Farag_and_Mostafa_Asal_at_the_2023-24_PSA_World_Tour_Finals-01.jpg",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    },
    date: "2026-05-16",
    dateLabel: "16. svibnja 2026.",
    title: "Orfi osvojila svjetski naslov, Asal obranio titulu",
    summary: "Amina Orfi dobila je odlučujuću igru protiv Nour El Sherbini s 14:12. Mostafa Asal slavio je u tri igre.",
    paragraphs: [
      "U Gizi su 16. svibnja 2026. na Svjetskom prvenstvu PSA odigrana dva egipatska finala. Amina Orfi svladala je braniteljicu naslova Nour El Sherbini nakon 106 minuta igre. Mostafa Asal u muškom je finalu pobijedio Youssefa Ibrahima.",
      "Orfi je izgubila prvu igru sa 6:11, preokrenula na 2:1, a nakon izjednačenja dobila petu igru s 14:12. Tom pobjedom istodobno je držala juniorski i seniorski svjetski naslov.",
      "Asal je do drugog svjetskog naslova došao rezultatom 11:4, 11:1 i 12:10. Ibrahimu je to bilo prvo finale svjetskog prvenstva.",
    ],
    sources: [
      { name: "PSA World Championships · izvještaj i rezultati finala", url: "https://worldsquashchamps.com/2026-finals/" },
    ],
  },
  {
    slug: "croatian-junior-open-zagreb-2026",
    category: "Hrvatska",
    photo: {
      src: "/photos/juniori.webp",
      alt: "Squash meč na juniorskom svjetskom prvenstvu u Poljskoj",
      caption: "Arhivska fotografija sa Svjetskog juniorskog prvenstva u Bielsko-Białoj, 2016.",
      author: "Silar",
      source: "https://commons.wikimedia.org/wiki/File:02016_0039_World_Junior_Squash_Championships,_Bielsko_Biala.jpg",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    },
    date: "2026-03-15",
    dateLabel: "15. ožujka 2026.",
    title: "Zagreb ugostio Croatian Junior Open",
    summary: "Zagrebački turnir od 13. do 15. ožujka bio je dio juniorskog kalendara Europske squash federacije.",
    paragraphs: [
      "Croatian Junior Open 2026 održan je u Zagrebu od 13. do 15. ožujka. Europska squash federacija uvrstila je turnir u svoj juniorski ciklus s oznakom Bronze.",
      "Prema izvještaju mađarskog squash saveza, u Zagrebu je nastupilo osam mađarskih igrača, a pet ih je završilo na postolju. Ákos Lőrinczi osvojio je turnir u svojoj kategoriji. U finalu U15 pobijedio je sunarodnjaka Samua Polányija s 3:0.",
      "Ždrijeb i raspored po kategorijama dostupni su preko stranice događaja Europske squash federacije.",
    ],
    sources: [
      { name: "Europska squash federacija · službena stranica turnira", url: "https://europeansquash.com/event/croation-junior-open-2026/" },
      { name: "Mađarski squash savez · izvještaj s turnira", url: "https://squash.hu/2026/03/16/croatian-junior-open-2026/" },
    ],
  },
];

export const categories = [
  { name: "Hrvatska", slug: "hrvatska" },
  { name: "Svijet", slug: "svijet" },
];

const courtPhoto = originalArticles[0].photo;
const addedArticles = [croatia, world].flatMap((items, index) =>
  items.map((item) => ({
    ...item,
    category: categories[index].name,
    photo: item.slug.includes("junior") ? originalArticles[2].photo : courtPhoto,
  })),
);
const dateFormat = new Intl.DateTimeFormat("hr-HR", {
  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});

export const articles = [...originalArticles, ...addedArticles]
  .map((article) => ({
    ...article,
    dateLabel: dateFormat.format(new Date(article.date)),
    minutes: Math.max(1, Math.ceil(article.paragraphs.join(" ").trim().split(/\s+/).length / 150)),
  }))
  .sort((a, b) => b.date.localeCompare(a.date));

export const lead = articles.find((article) => article.slug === "franka-vidovic-quito-2026");
