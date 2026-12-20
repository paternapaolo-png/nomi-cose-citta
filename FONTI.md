# Fonti del catalogo interno e delle schede

- Vocabolario e regole ortografiche: `dictionary-it` 2.0.0, Italian Writing Aids, distribuito da https://github.com/wooorm/dictionaries/tree/main/dictionaries/it . La licenza originale GPL-3.0 è inclusa nel pacchetto npm. Motore Hunspell WebAssembly: `hunspell-asm` 4.0.2, https://github.com/kwonoj/hunspell-asm . Le dipendenze sono bloccate in package-lock.json.
- Nomi italiani: estrazione dei soli elenchi first_names_male e first_names_female di Faker, https://github.com/joke2k/faker/blob/master/faker/providers/person/it_IT/__init__.py . Attribuzione e licenza in LICENSE-faker.txt; originale conservato in nomi-faker-source.py.
- Comuni italiani: nomi estratti dal dataset RP92/comuni-italiani, https://github.com/RP92/comuni-italiani . Fonte originaria e attribuzioni ISTAT nel relativo LICENSE-comuni.txt. Il file completo acquisito è comuni-source.json. È una copia del dataset alla data di acquisizione, non una garanzia di aggiornamento automatico futuro.
- Animali: elenco tematico di nomi comuni predisposto per il gioco, aggiunto al vocabolario italiano generale. Non costituisce un catalogo completo di tutte le specie animali esistenti o estinte.

Il vocabolario ortografico riconosce le parole e le flessioni: non è, da solo, un classificatore semantico universale. Le categorie richiedono gli elenchi dedicati e, nei casi non coperti o ambigui, la revisione dei partecipanti.

## Significati e oggetti materiali (0.10)
MultiWordNet italiano da Open Multilingual WordNet: https://github.com/omwn/omw-data/tree/main/wns/ita (CC BY 3.0, licenza inclusa). Gerarchie Princeton WordNet 3.0 dal corpus NLTK: https://github.com/nltk/nltk_data/blob/gh-pages/packages/corpora/wordnet.zip (licenza inclusa). Il file oggetti-wordnet.json deriva da 41.597 lemmi: 9.549 hanno almeno un significato nei discendenti artifact 00021939, natural_object 00019128, substance 00019613, food 00021265 o plant 00017222. Non è un classificatore universale: le ambiguità e le parole non riconosciute richiedono riscontri o revisione.
Norberto e varianti confermati da https://it.wikipedia.org/wiki/Norberto e https://de.langenscheidt.com/italienisch-deutsch/norberto . Nottola confermata da https://www.treccani.it/vocabolario/nottola/ e https://dizionario.internazionale.it/parola/nottola .
## Verifica delle risposte (0.18, da attivare)

Google Search tramite Gemini per Nomi, Cose e Animali; Google Maps tramite Gemini per Città. I precedenti dizionari editoriali non vengono più interrogati. Il catalogo interno serve alla CPU e ai test di compatibilità: in produzione non conferma né rifiuta le risposte. Anche le parole presenti nel catalogo richiedono un riscontro Google. Le schede illustrate restano attribuite a Wikipedia e Wikimedia.

Le fonti sopra e sotto documentano la provenienza del catalogo storico; non costituiscono verifiche Google in tempo reale.

## Correzioni dei significati materiali

Rotolo e rotoli sono ammessi in Cose: il significato di carta, stoffa o pellicola avvolta è materiale. La classificazione negativa di MultiWordNet viene corretta per questa accezione. Fonti: [De Mauro, rotolo](https://dizionario.internazionale.it/parola/rotolo), [Gabrielli–Hoepli, rotolo](https://dizionari.repubblica.it/Italiano/R/rotolo.html). Rotolo mantiene la grafia inserita e vale 6 punti.

## Città del mondo e contestazioni (0.17)

GeoNames cities5000, acquisizione 19 dicembre 2026: https://download.geonames.org/export/dump/cities5000.zip, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ . Selezione di città e centri abitati PPL/PPLC/PPLA/PPLA2/PPLA3/PPLA4/PPLA5/PPLG; esclusi quartieri PPLX e siti storici/abbandonati. Le denominazioni italiane delle capitali e delle grandi città provengono da Wikidata, CC0, https://www.wikidata.org/wiki/Wikidata:Licensing . Integrate le varianti italiane GeoNames di Germania e Spagna riscontrate su identificativi di centri abitati. Dataset derivato citta-mondo.json; modifiche: selezione delle categorie, deduplicazione, uniformazione della punteggiatura, aggiunta delle denominazioni italiane e dei riferimenti Wikidata. Non comprende ogni insediamento del mondo.

Raccolta e audit precedenti all’integrazione in raccolta-citta/RACCOLTA_CITTA.md. Google Maps è stato consultato per Damasco, Pechino, Città del Messico, Nuova Delhi, Monaco di Baviera, Addis Abeba e Algeri: verifiche puntuali, non importazione del catalogo Google. Google e Google Maps sono disponibili nei collegamenti di approfondimento; non vengono presentati come riscontri API automatici. Nessun testo descrittivo Google viene ripubblicato.

Ogni partecipante può contestare anche una risposta accettata da chi guida la stanza. La nuova ricerca salta la cache degli esiti e ricontrolla le fonti accessibili; per le città usa anche GeoNames/Wikidata. I punti della risposta contestata restano sospesi fino al voto di tutti i partecipanti umani; serve unanimità per assegnarli. Il creatore non può imporre la propria decisione. Fonti non raggiungibili non costituiscono prova di errore.

## Contestazioni 0.18

Solo risposte rimaste dubbie. Votano i partecipanti umani presenti: maggioranza assoluta del loro numero. In caso di voto completo in parità decide una nuova ricerca Google, Maps per le città. Una parità non risolta resta sospesa e non equivale a rifiuto. Nessuna chiave API è inclusa nei sorgenti o nell’APK.

## Verifiche gratuite definitive 0.18

Città: dati OpenStreetMap tramite Nominatim, © OpenStreetMap contributors, ODbL: https://www.openstreetmap.org/copyright . Politica: https://operations.osmfoundation.org/policies/nominatim/ . Una coda unica sul server limita le richieste a meno di una al secondo; risultati riutilizzati dalla cache, nessuna richiesta durante la scrittura, nessuna ricerca sistematica di elenchi. Endpoint configurabile con NOMINATIM_URL e sospensione con OSM_ENABLED=false senza aggiornare l’APK. La cache iniziale osm-cache.json contiene soltanto i tre riscontri reali Damasco, Verona e Milano del collaudo; non è un’estrazione massiva.

Nomi, Cose e Animali: descrizioni e rimandi di Wikipedia (CC BY-SA, pagina e attribuzione nella risposta) e Wikidata (CC0, link alla voce). I rimandi esatti e i sinonimi documentati sono ammessi; assenza di riscontro non significa rifiuto. Il catalogo interno fornisce proposte ortografiche, non la prova della categoria. Nessun dizionario editoriale viene interrogato.

Google e Google Maps: esclusivamente collegamenti per consultazione manuale. Nessuna chiamata a Gemini, Maps Places o altre API Google a consumo. La chiave Google eventualmente presente sul server non viene utilizzata. Non occorre configurare fatturazione.
