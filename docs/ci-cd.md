# Objava portala i Lige Zavrtnica

Promjene idu preko zasebne grane i pull requesta u main. Obvezna provjera „Portal, liga i administracija” izvodi testove sadržaja, poretka, mobilnog prikaza i administracije te provjerava produkcijski paket. Testovi administracije presreću zahtjeve prema bazi i koriste izmišljene podatke. Ručni unos u administraciji testnog portala mijenja aktivnu bazu.

## Pregled i odobrenje

1. Nakon spajanja Cloudflare ažurira [testni portal](https://squash-place.squashcroatia.workers.dev/). GitHub čeka uspješan Cloudflare build istog commita pa provjerava objavljene članke, ligu i administraciju.
2. U [GitHub Actions](https://github.com/squashcroatia/squash.place/actions/workflows/portal.yml) otvori izvršavanje za željeni commit. Usporedi SHA s vrhom grane main. Prije odobrenja pregledaj testni portal i izmjene u postupku objave.
3. Za objavu izaberi **Review deployments**, označi **production** i odaberi **Approve and deploy**. Za odustajanje odaberi **Reject** ili otkaži izvršavanje. Pokretanje postupka nije odobrenje. Odobrenje daje račun squashcroatia.
4. Provjeri sažetak s prethodnim i novim ID-jem verzije te rezultat provjere obje domene. Ako paket istekne nakon 14 dana, pokreni **Run workflow** na mainu s praznim poljem za povrat. Novi commit zahtijeva novo odobrenje.

## Povrat na prethodnu verziju

U istom postupku odaberi **Run workflow**, granu main i puni ID prethodne verzije iz sažetka. Provjeri ID i ručno odobri povrat. Povrat je moguć za verziju iz dostupne povijesti koja je već primala sav promet. Preskače izgradnju i provjeru testnog portala kako bi bio dostupan i u slučaju kvara. Nakon povrata provjeravaju se obje domene. Baza lige, sadržaj Sanityja i DNS ostaju kakvi jesu.

## Ovlasti

Okruženje production dopušta samo granu main. Tajna CLOUDFLARE_API_TOKEN pripada tom okruženju. Pri zamjeni tokena koristi Individual Workers Editor samo za squash-place-production, bez Workers Routes Write. Ne povezuj produkcijski Worker s automatskim Cloudflare Git buildovima. Izravne objave kroz Cloudflare zaobilaze GitHub pa ih izbjegavaj.
