# Liga Zavrtnica i Squash.place

## Testni web

- Na [javnoj stranici lige](https://squash-place.squashcroatia.workers.dev/lige/zavrtnica/) nalaze se mjesečne tablice, sezonski poredak, rezultati, statistika, profili i pravila. Prijava je na dnu stranice.
- [Administracija](https://squash-place.squashcroatia.workers.dev/lige/zavrtnica/admin/) koristi postojeći administratorski račun. Nakon prijave na testnoj adresi administrator potvrđuje ulazak u aktivnu ligu. Svaka spremljena promjena ulazi u istu bazu kao i na staroj adresi. Za probne rezultate koristi isključivo automatizirani test s izdvojenim podacima.
- U kartici **Lige i sastavi** administrator otvara mjesečnu skicu, uređuje sastav, objavljuje ili zaključuje ligu. **Svi igrači** sadrži podatke o igračima i kontakte. **Unos rezultata** nudi odabir razdoblja, lige, igrača i datuma te unos i ispravak setova. U **Pregledima** su tablice i izvoz filtriranih rezultata u Excel.
- Testni Worker je `squash-place`. Na njega se ne dodaju glavna domena ili poddomena. Izdanje s administracijom je `dbeb4567-5696-4c64-b2c7-a613706e7aac`, a neposredno prethodno izdanje je `9e487af2-c330-495d-8b3f-4c7295844f22`.

## Kod i podaci

Javni prikaz ostaje u `src/pages/lige/zavrtnica.astro`. Administracija u `src/league-admin` prilagođena je iz [izvorne aplikacije](https://github.com/squashcroatia/ligaapp/tree/main/web). Kopija se održava u ovom projektu. Naknadne promjene izvornog repozitorija ne prenose se automatski.

`src/league.js` koristi javni ključ, bez korisničke sesije, za čitanje objavljenih podataka. Uspješan odgovor zadržava do 30 sekundi. Nakon unosa rezultat se vidi pri sljedećem učitavanju nakon isteka te predmemorije. Pri promjeni sezone uskladiti sezonu, koeficijente i ograničenja datuma u javnoj stranici i administraciji.

Administracija se učitava u pregledniku i prijavljuje izravno u Supabase. Sesija je u sessionStorage te se korisnik na drugoj domeni mora ponovno prijaviti. Prije dohvaćanja podataka provjerava se `is_admin()`. Baza samostalno provjerava ovlasti kroz RLS i administratorske funkcije. Kontakti ostaju ograničeni na administratore. Ne dodavati privatni ključ u kôd, klijentski paket ili postavke portala. Stvarna tablica mečeva sadrži datum meča, ali nema opcionalni stupac `result_entered_at`. Vrijeme unosa zato se prikazuje crticom. Za prijenos nisu mijenjane tablice, računi ni pravila pristupa.

## Javno izdanje

| Adresa | Sadržaj |
| --- | --- |
| [squash.place](https://squash.place/) | Portal s objavljenim sadržajem iz Sanityja |
| [liga.squash.place](https://liga.squash.place/) | Javni prikaz Lige Zavrtnica |
| [liga.squash.place/admin/](https://liga.squash.place/admin/) | Prijava i administracija |
| Stare poveznice `/admin`, `/?igrac=…`, `/?view=…` i `/lige/zavrtnica/` | Preusmjeravanje na odgovarajući prikaz poddomene |

Prvo javno izdanje Workera `squash-place-production` od 19. prosinca 2026. ima identifikator `cdaed606-96cc-4af7-b1e0-98210417a646`. Profil `squash-place-deploy` u Wrangleru 4.171.0 ima ovlasti za objavu na računu domene. Profil `squash-place` služi za pregled zone, a `default` za testni Worker na drugom računu.

- Cloudflare upravlja domenom `liga.squash.place` kao Custom Domain produkcijskog Workera.
- Za glavnu domenu koristi se ruta `squash.place/*` na istom Workeru. Postojeći Pages projekt `liga-zavrtnica` i veza s glavnom domenom ostali su sačuvani. Ruta ima prednost. Ostaviti postojeći proksirani DNS zapis za glavnu domenu kako bi ruta radila.
- U `wrangler.production.jsonc` zadržati razliku između rute i prilagođene domene. Za produkciju koristiti isključivo paket iz `production-dist`. Testni paket ostaje u `worker-dist`.
- Javne stranice portala dostupne su tražilicama. Liga, administracija i testno izdanje zadržavaju zabranu indeksiranja. Slike koje katalog označava za testni pregled u javnom izdanju zamjenjuju se pripadajućim zamjenama iz kataloga. Pri dodavanju novih fotografija u Sanity provjeriti prava korištenja.
- Nakon prelaska na poddomenu potrebna je nova prijava postojećim računom. Ako se uključi oporavak lozinke, provjeriti [adrese povratka u Supabaseu](https://supabase.com/docs/guides/auth/redirect-urls).

## Provjere bez objavljivanja

```sh
npm ci
npm run typecheck:admin
npm run test:content
npm run build:production
npm run test:production
npx wrangler deploy --dry-run --config production-dist/server/wrangler.json --outdir production-dist/dryrun
npm run test:admin -- https://liga.squash.place
npm run test:published -- https://squash.place
```

Test administracije koristi Chrome i presreće pozive prema Supabaseu prije otvaranja stranice. Test produkcije šalje zahtjeve za obje domene lokalnom simulatoru. Za članke i javni poredak potrebna je mrežna veza. Nakon svake promjene provjeriti obje javne adrese, povratak iz lige na portal, prijavu, stare poveznice i pretragu.

## Povratak na prethodno izdanje

Za povratak na staru aplikaciju na glavnoj domeni prvo provjeriti [izvorni Pages projekt](https://liga-zavrtnica.pages.dev/) i [sačuvano izdanje](https://a79f6749.liga-zavrtnica.pages.dev/). Pri prijelazu su obje adrese posluživale istu aplikaciju kao izvorni `squash.place`. Nakon odobrenja povratka ukloniti samo rutu `squash.place/*` s produkcijskog Workera. Prilagođena domena lige ostaje aktivna. Za trajan povratak uskladiti i konfiguraciju prije sljedeće objave. Ne uklanjati DNS zapise ni stari Pages projekt.

Ako je problem samo u novijem izdanju Workera, vratiti zadnju provjerenu verziju produkcijskog Workera. Baza ostaje zajednička. Vraćanje sučelja ne poništava rezultate koje su administratori u međuvremenu spremili.
