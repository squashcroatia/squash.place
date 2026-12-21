# Squash.place

[Sanity Studio](https://squash-place.sanity.studio/) · [Portal](https://squash-place.squashcroatia.workers.dev/)

## Pravila za sve sportske vijesti

1. **Piši za čitatelja koji prati sport.** Istakni rezultat, važnost uspjeha i prelomni trenutak. Objasni stručne izraze i dobne oznake. U izvještaju navedi mjesto, državu, datum i provjerene podatke o sudionicima kad su relevantni. Razlikuj pojedinačne nastupe od ekipnih. Izostavi nabrajanje suparnika iz prvog kola. U najavi objasni format i što gledatelji mogu očekivati.
2. **Naslov i imena.** U naslovu, međunaslovima i SEO naslovu koristi samo prezimena igrača. U sažetku ili tekstu na prvom spomenu napiši puno ime i prezime svake osobe, uključujući one iz naslova. Poslije koristi prezime. Pazi na složena prezimena i jasno razlikuj osobe koje dijele prezime.
3. **Oznake.** U `tags` upiši svakog domaćeg i stranog igrača iz teksta, rezultata i potpisa fotografija. Svako puno ime i prezime upiši zasebno u nominativu s izvornim dijakritičkim znakovima. Zadrži tematske oznake i izbjegni duplikate. Portal dopunjava oznake imenima iz tablice, a za ostale igrače provjeri unos ručno.
4. **Izvori.** Prijave služe za provjeru brojki. Izostavi poveznice na popise prijavljenih igrača i ekipa. S ESF Tournamentsoftwarea navedi samo jednu poveznicu na konačni poredak po kategorijama. Izostavi pojedinačne stranice igrača, ždrjebove i popise mečeva s te stranice. Ako organizator vodi rezultate drugdje, navedi stvarni službeni poredak. Ostavi relevantne službene izvještaje koji potvrđuju ostale navode.
5. **Rezultati.** Za svaki plasman navedi puno ime i prezime, kategoriju i provjereno mjesto. Navedi sve ženske kategorije od najmlađih prema najstarijima, zatim sve muške istim redom. Unutar kategorije kreni od najboljeg plasmana. Sva mjesta, uključujući prva tri, prikazuj jednako bez isticanja bojom. Plasmane upiši u tablicu `results` osim u slučaju iz točke 6.
6. **Domaći turniri samo s hrvatskim sudionicima.** Ako se turnir igra u Hrvatskoj i nastupaju samo hrvatski igrači i igračice, ostavi polje `results` prazno kako se ne bi prikazala tablica „Hrvatski rezultati”. U tekstu članka uz svaku kategoriju dodaj naslov „Konačni poredak – [naziv kategorije]” i zaseban numerirani popis s punim imenima i prezimenima, kao u [izvještaju sa ZG Opena 2026.](https://squash.place/vijesti/zg-open-2026-zavrtnica/). Sačuvaj dijeljena mjesta i sva imena iz poredaka upiši u `tags`.

### Izvještaji s juniorskih turnira

U kratkom izvještaju istakni najbolji hrvatski rezultat i izdvoji samo ključne mečeve. Navedi samo ukupan broj natjecatelja na turniru, bez podjele po spolu ili dobnim kategorijama. To vrijedi i za naslov, sažetak i SEO podatke. Kad se služiš službenim konačnim poretkom, svakog igrača računaj samo jednom, čak i ako je nastupio u više kategorija. Jasno razlikuj broj prijava od broja natjecatelja s plasmanom.

Za domaće juniorske turnire na kojima nastupaju samo hrvatski igrači i igračice primijeni točku 6. Za ostale juniorske turnire na kraju izvještaja popuni tablicu `results` kao za turnire Mastersa. Za svakoga tko je predstavljao Hrvatsku navedi puno ime i prezime, oznaku kategorije te provjereni plasman. Sačuvaj dijeljena mjesta. U tekstu ne treba ponavljati cijelu tablicu.

## Kako objaviti članak

1. U Sanity Studiju odaberi **Članak**. Otvori postojeći članak ili izradi novi. Za novu vijest upiši naslov, odaberi **Generate** kod polja **Slug** i provjeri da je adresa jedinstvena. Sačuvaj adresu postojećeg članka kako bi stare poveznice nastavile raditi.
2. Odaberi rubriku **Hrvatska**, **Svijet** ili **Junior Squash**. Dodaj sažetak, tekst, autora, datum objave i izvore. U polju **Main Image** odaberi postojeću sliku ili učitaj novu, opiši je u polju **Alt**, a autora i prava navedi u polju **Credit**. Za dodatne slike koristi **Gallery** ili sliku u samom tekstu.
3. Na naslovnici je prvi najnoviji članak. Među člancima istog datuma prednost ima onaj s oznakom `Istaknuto`. Za izvještaj s turnira upiši datum posljednjeg dana turnira. Broj prijavljenih igrača preuzmi sa službenog popisa prijava. Svakog igrača broji jednom, čak i kad igra u više kategorija. Kad se koristi tablica rezultata, upiši zaseban redak za svaki plasman.
4. Odaberi **Publish** i otvori ili osvježi [Sve vijesti](https://squash-place.squashcroatia.workers.dev/vijesti/). Skice ostaju skrivene. Datum u polju **Published At** određuje redoslijed. Za odgođenu objavu potrebno je zadržati članak kao skicu do objave.
5. Stranica [Za početnike](https://squash-place.squashcroatia.workers.dev/za-pocetnike/) koristi dokument **Squash za početnike** s adresom `squash-za-pocetnike`. Sedam prethodnih vodiča čuvamo u Sanityju. Preusmjeravanja su u `public/_redirects`.

### Redoslijed u naslovnom vrtuljku

Među tri najnovije vijesti u Sanityju oznakama `Vrtuljak 1`, `Vrtuljak 2` i `Vrtuljak 3` možeš odabrati položaje. Označi i najnoviju vijest. Slobodna mjesta popunjavaju se kronološki. Ove se oznake ne prikazuju čitateljima. Kad nova vijest bez oznake preuzme prvo mjesto, ponovno vrijedi automatski odabir.

## Što se ažurira

- Cloudflare Worker `squash-place` pri otvaranju sadržaja izravno čita objavljeno izdanje projekta `lcj9mo6y` iz skupa `production`. Članci, naslovne fotografije, galerije, povezane vijesti, pretraga, XML karta, imenik terena i medijski izvori čitaju se iz Sanityja. Objavljivanje ne treba Git push, webhook ni novi build. Ako Sanity privremeno nije dostupan, Worker za zahvaćene stranice vraća 503 kako staro izdanje ne bi vratilo povučene članke.
- Izvorne slike imaju zasebne identifikatore u Sanityju. Prije korištenja fotografija vanjskih autora na glavnoj domeni treba provjeriti prava. AI ilustracije imaju zasebnu oznaku. Popis izvornih slika za [stranicu s autorima](https://squash.place/fotografije/) nalazi se u `src/content/sanity-catalog.json`.
- Kalendar, PSA ljestvice, lige, oznake rezervacija i položaji gradova na karti imaju zasebne lokalne izvore. `npm run sync` osvježava vanjske sportske podatke. Za objavu takvih promjena potreban je novi Worker.
- [Javni portal](https://squash.place/) i [Liga Zavrtnica](https://liga.squash.place/) koriste Worker `squash-place-production`. Testni web ostaje dostupan svakome s poveznicom. Indeksiranje je omogućeno za javni portal, a isključeno za testno izdanje, ligu i administraciju.
- [Liga Zavrtnica i administracija](liga-zavrtnica.md) koriste zajedničku bazu. Upute za pripremu obiju domena i povratak na prethodno izdanje nalaze se u istom dokumentu.

## Razvoj i provjera

- Nakon `npm ci` pokreni `npm run dev` za razvoj i `npm run build` za izgradnju Workera. Konfiguracija za objavu nalazi se u `worker-dist/server/wrangler.json`. Za lokalni pregled izgrađenog Workera pokreni `npm run preview:worker`.
- Prvo provjeri privremenu adresu verzije dobivene naredbom `npx wrangler versions upload --name squash-place --config worker-dist/server/wrangler.json --keep-vars`. Za provjeru naslova, tražilice i slika koristi `npm run test:published -- URL`. Opcija `--migration` dodatno uspoređuje dodjele slika sa stanjem 16. prosinca 2026.
- Za lokalnu kopiju i postojeće Playwright provjere koristi `npm run build:offline` i `npm test`. Naredba `npm run test:content` pokreće provjere sadržaja i Sanity integracije. Lokalni uređivač `npm run editor` služi za rad s lokalnim datotekama. Uredništvo za web koristi Sanity.
- Grana `main` na GitHubu sadrži raniju verziju portala. Prije iduće objave koda s GitHuba uskladi kôd i konfiguraciju izgradnje s verzijom Workera. Starija statička verzija mogla bi zamijeniti ovu integraciju.
