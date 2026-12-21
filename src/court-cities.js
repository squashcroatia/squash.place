import directory from "./content/squash-tereni.json" with {type:"json"};

// A catchment area can include neighbouring settlements. Keep the actual locality on each address.
const areas = [
  {
    slug:"cakovec", name:"Čakovec", where:"u Čakovcu",
    intro:"Squash Arena u Športskoj ulici ima dva terena. Slobodne termine moguće je usporediti u sustavu OpenResa.",
    tip:"Za prvi dolazak vrijedi provjeriti može li se uz teren unajmiti reket. Za redovitu igru i nove suparnike tu su međimurske lige.",
    nearby:["kotoriba"]
  },
  {
    slug:"dubrovnik", name:"Dubrovnik", where:"u okolici Dubrovnika", places:["Orašac"],
    intro:"Stakleni teren sportskog centra Sun Gardens Dubrovnik nalazi se u Orašcu. Termin se dogovara izravno sa sportskim centrom.",
    tip:"Igrači koji ne odsjedaju u resortu prije puta iz Dubrovnika trebaju provjeriti uvjete ulaska, cijenu pojedinačnog termina i najam opreme."
  },
  {
    slug:"djakovo", name:"Đakovo", where:"u Đakovu",
    intro:"U Đakovu se squash igra u sportskom centru Gama u Makarskoj ulici. Termin se rezervira telefonom.",
    tip:"Pri pozivu treba pitati koliko traje termin i uključuje li cijena rekete i lopticu. Ako je teren zauzet, druge su mogućnosti u Osijeku i Slavonskom Brodu.",
    nearby:["osijek","slavonski-brod"]
  },
  {
    slug:"kotoriba", name:"Kotoriba", where:"u Kotoribi",
    intro:"U Sportskom centru Graničar termin za squash može se rezervirati preko sustava Som Rezervacije.",
    tip:"Na popisu objekata treba pronaći Graničar, a zatim odabrati dvoranu pod nazivom „Squash Hall”. Za cijenu opreme najbolje je izravno pitati centar.",
    nearby:["cakovec"]
  },
  {
    slug:"kutina", name:"Kutina", where:"u Kutini",
    intro:"Slobodne termine u centru Squash Kutina na adresi Gradine 3 igrači dogovaraju telefonom.",
    tip:"Za prvi meč u Kutini dovoljno je pri pozivu dogovoriti trajanje najma i provjeriti može li se posuditi oprema za dvoje. Korisnici kartice MultiSport trebaju provjeriti što ona pokriva."
  },
  {
    slug:"novigrad", name:"Novigrad", where:"u Novigradu",
    intro:"U istarskom Novigradu dva su squash terena u Gradskoj sportskoj dvorani na adresi Marketi 2.",
    tip:"Za igru u četvero na dva terena upravitelja dvorane treba pitati za istodobne termine i cijenu po terenu. U okolici Poreča uvjeti ovise i o smještaju.",
    nearby:["porec","pula"]
  },
  {
    slug:"osijek", name:"Osijek", where:"u Osijeku i okolici", places:["Osijek","Brijest"],
    intro:"U Osijeku je teren u Sportskom centru Jezero u Kupskoj ulici, a u obližnjem Brijestu igra se u centru SQUASHer.",
    tip:"Za Jezero se termin bira online, dok se za Brijest koristi aplikacija PLAYOFF. Igrači koji traže suparnike mogu se raspitati o rekreativnoj piramidi na Jezeru ili pratiti SQUASHer ligu.",
    nearby:["djakovo"]
  },
  {
    slug:"porec", name:"Poreč", where:"u okolici Poreča", places:["Tar","Fuškulin"],
    intro:"Kod Poreča izbor ovisi o smještaju. Na Lanterni u Taru teren je dio sezonskog sportskog centra, a u Fuškulinu je privatan.",
    tip:"Za igru na Lanterni recepcija može potvrditi datume sezone i pristup vanjskim gostima. U Villi Sunset korištenje terena dogovara se s domaćinom uz smještaj.",
    nearby:["novigrad","pula"]
  },
  {
    slug:"pula", name:"Pula", where:"u Puli",
    intro:"Na pulskoj Verudeli squash se igra u sklopu resorta Park Plaza Verudela. Prva adresa za rezervaciju je recepcija.",
    tip:"Prije odlaska na Verudelu valja provjeriti radi li teren na željeni datum, mogu li ga koristiti vanjski gosti te koliko stoje termin i najam reketa.",
    nearby:["porec","novigrad"]
  },
  {
    slug:"rijeka", name:"Rijeka", where:"u okolici Rijeke", places:["Kostrena","Buzdohanj"],
    intro:"U okolici Rijeke može se birati između dvorane u Kostreni i centra Start Fun u Buzdohnju na području općine Čavle.",
    tip:"Za prvi meč bez vlastite opreme praktična je Kostrena, gdje se uz rezervaciju može dogovoriti najam reketa. Za Start Fun slobodni se termini provjeravaju preko SportyPlusa."
  },
  {
    slug:"slavonski-brod", name:"Slavonski Brod", where:"u Slavonskom Brodu",
    intro:"Squash klub Brod nalazi se u Zagrebačkoj ulici. Slobodan termin za rekreativnu igru provjerava se telefonom u klubu.",
    tip:"Pri rezervaciji s karticom MultiSport treba provjeriti treba li je imati svaki igrač i plaća li se oprema zasebno.",
    nearby:["djakovo"]
  },
  {
    slug:"zagreb", name:"Zagreb", where:"u Zagrebu",
    intro:"Od Borčeca do Maksimira, zagrebački centri nude telefonske i online rezervacije. Na Zavrtnici su četiri terena i igra se Liga Zavrtnica.",
    tip:"Za prvi meč bez vlastitog reketa oprema se može unajmiti u HILL Centru i Sparti na Rotoru. Sparta navodi 20 € po satu uz najkraći termin od 30 minuta. Najam reketa stoji 5 €.",
    price:"https://spartagym.hr/sparta-gym-spa-rotor/cjenik/",
    events:["croatian-junior-open","croatian-masters"]
  }
];

export function courtCities(courts=directory) {
  return areas.map(area=>{
    const places=area.places ?? [area.name];
    return {...area, places, href:"/squash/"+area.slug+"/", courts:courts.filter(c=>places.includes(c.city))};
  }).filter(area=>area.courts.length);
}
