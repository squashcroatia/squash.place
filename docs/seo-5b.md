# Vijesti i praćenje čitanja

RSS na /rss.xml preuzima do 30 najnovijih objavljenih vijesti. Sanityjev datum izmjene objavljenog dokumenta vrijedi i za uredničke promjene metapodataka. Nije dokaz da je izmijenjen tekst. Datum se ne postavlja pri izgradnji. Stranice bez pouzdanog datuma nemaju lastmod.

U Cloudflare Workers Logs odaberi odgovarajući Worker i razdoblje. Filtriraj po događaju ai_crawler, grupiraj po agent i path te prebroji zapise. Primjer za provjeru na testnom portalu je GET /kalendar/ s oznakom GPTBot/1.0. Takav je posjet sintetički. Testni portal i dalje zabranjuje indeksiranje.

Evidencija broji uspješne HTML zahtjeve na javnim stranicama prema deklaraciji u User-Agentu. Ona ne dokazuje identitet robota, indeksiranje ni citiranje u AI odgovorima. Administracija, prikazi Lige Zavrtnica i pretraga izuzeti su iz ove evidencije. Prilagođeni događaj ne sadrži IP adresu, zaglavlja ni parametre URL-a. Cloudflare upravlja sustavnim metapodacima i rokom čuvanja zapisa.
