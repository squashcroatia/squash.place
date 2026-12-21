import directory from "./content/squash-tereni.json" with {type:"json"};

// A catchment area can include neighbouring settlements. Keep the actual locality on each address.
const areas = [
  {
    slug:"cakovec", name:"Čakovec", where:"u Čakovcu",
    intro:"Squash Arena u Športskoj ulici ima dva terena. Slobodne termine moguće je usporediti u sustavu OpenResa.",
    nearby:["kotoriba"]
  },
  {
    slug:"dubrovnik", name:"Dubrovnik", where:"u okolici Dubrovnika", places:["Orašac"],
    intro:"Stakleni teren sportskog centra Sun Gardens Dubrovnik nalazi se u Orašcu. Termin se dogovara izravno sa sportskim centrom.",
  },
  {
    slug:"djakovo", name:"Đakovo", where:"u Đakovu",
    intro:"U Đakovu se squash igra u sportskom centru Gama u Makarskoj ulici. Termin se rezervira telefonom.",
    nearby:["osijek","slavonski-brod"]
  },
  {
    slug:"kotoriba", name:"Kotoriba", where:"u Kotoribi",
    intro:"U Sportskom centru Graničar termin za squash može se rezervirati preko sustava Som Rezervacije.",
    nearby:["cakovec"]
  },
  {
    slug:"kutina", name:"Kutina", where:"u Kutini",
    intro:"Slobodne termine u centru Squash Kutina na adresi Gradine 3 igrači dogovaraju telefonom.",
  },
  {
    slug:"novigrad", name:"Novigrad", where:"u Novigradu",
    intro:"U istarskom Novigradu dva su squash terena u Gradskoj sportskoj dvorani na adresi Marketi 2.",
    nearby:["porec","pula"]
  },
  {
    slug:"osijek", name:"Osijek", where:"u Osijeku i okolici", places:["Osijek","Brijest"],
    intro:"U Osijeku je teren u Sportskom centru Jezero u Kupskoj ulici, a u obližnjem Brijestu igra se u centru SQUASHer.",
    nearby:["djakovo"]
  },
  {
    slug:"porec", name:"Poreč", where:"u okolici Poreča", places:["Tar","Fuškulin"],
    intro:"Kod Poreča izbor ovisi o smještaju. Na Lanterni u Taru teren je dio sezonskog sportskog centra, a u Fuškulinu je privatan.",
    nearby:["novigrad","pula"]
  },
  {
    slug:"pula", name:"Pula", where:"u Puli",
    intro:"Na pulskoj Verudeli squash se igra u sklopu resorta Park Plaza Verudela. Prva adresa za rezervaciju je recepcija.",
    nearby:["porec","novigrad"]
  },
  {
    slug:"rijeka", name:"Rijeka", where:"u okolici Rijeke", places:["Kostrena","Buzdohanj"],
    intro:"U okolici Rijeke može se birati između dvorane u Kostreni i centra Start Fun u Buzdohnju na području općine Čavle.",
  },
  {
    slug:"slavonski-brod", name:"Slavonski Brod", where:"u Slavonskom Brodu",
    intro:"Squash klub Brod nalazi se u Zagrebačkoj ulici. Slobodan termin za rekreativnu igru provjerava se telefonom u klubu.",
    nearby:["djakovo"]
  },
  {
    slug:"zagreb", name:"Zagreb", where:"u Zagrebu",
    intro:"Od Borčeca do Maksimira, zagrebački centri nude telefonske i online rezervacije. Na Zavrtnici su četiri terena i igra se Liga Zavrtnica.",
    events:["croatian-junior-open","croatian-masters"]
  }
];

export function courtCities(courts=directory) {
  return areas.map(area=>{
    const places=area.places ?? [area.name];
    return {...area, places, href:"/squash/"+area.slug+"/", courts:courts.filter(c=>places.includes(c.city))};
  }).filter(area=>area.courts.length);
}
