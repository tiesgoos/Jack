# Ideeën voor later

Punt 2 (behalve ontbrekende tijden aanvullen) en punt 3 zijn op 27 december 2026
gebouwd, de Ierse pubs nog niet. Notities zodat we het later kunnen
oppakken zonder opnieuw uit te zoeken hoe het zat.

---

## 1. Ierse pubs als aparte selectie

Naast de bruine kroegen een tweede categorie: echte Ierse pubs, dus
O'Reilly's, O'Donnell's en dat soort zaken. Ties doet de research naar welke
er precies in horen.

### Wat er in de data moet veranderen

`data/curated.json` kent nu één vlag per kroeg:

```json
{ "id": "node/725239184", "name": "Hoppe", "brown": true, ... }
```

Dat wordt een categorie, zodat er meer dan twee soorten bij kunnen:

```json
{ "id": "node/4648726258", "name": "O'Reilly's", "categories": ["iers"], ... }
```

Oude regels met `brown: true` kunnen we blijven lezen als `["bruin"]`, dan
hoeft het bestand niet in één keer om.

### Wat er in de app bij moet

- Een categorieschakelaar op het kompas, net als de "CHANGE CATEGORY" uit de
  video die de aanleiding was. Kompas, kaart en lijst volgen die keuze.
- Het selectiescherm (`Selectie`) moet per kroeg een categorie kunnen zetten
  in plaats van alleen een vinkje.
- De export schrijft `categories` weg.

### Alvast gevonden in de OSM-data

Deze staan al in `data/osm-amsterdam.json`, dus die hoeven niet opgezocht te
worden — alleen beoordeeld of ze echt Iers genoeg zijn:

| OSM-id | Naam | Adres | Tijden in OSM |
|---|---|---|---|
| node/4648726258 | o'reilly's | Paleisstraat 105 | ja |
| node/2506017794 | O'Donnell's | Ferdinand Bolstraat 5-H | ja |
| node/251150454 | Durty Nelly's | Warmoesstraat 115 | ja |
| node/4598923239 | Molly Malone's | Oudezijds Kolk 9 | ja |
| node/1427417012 | Dan Murphy's Irish bar | Leidseplein 24 | ja |
| node/251150711 | Slainte | Warmoesstraat 87 | ja |
| node/251168506 | Temple Bar | Kloveniersburgwal 2 | ja |
| node/251528291 | The Old Bell | Rembrandtplein 46 | ja |
| node/2721521735 | The Irish Pub | Nieuwendijk 29-H | nee |
| node/11355987709 | Finnegans Rainbow | De Wittenkade 120 | nee |

Let op: dit is een zoektocht op naam, dus de lijst is vast niet compleet
(een Ierse pub die "The Shamrock" niet heet valt erbuiten) en er kunnen
zaken tussen zitten die niet kloppen. "The Bulldog - Mack Café" kwam ook
boven en is een coffeeshop, die is er al uit gehaald.

---

## 2. Kompas alleen naar open kroegen

**Dit werkt al deels.** De knop "Nu open" rechtsboven filtert nu al het
kompasdoel: staat hij aan, dan wijst de naald alleen naar kroegen die op dat
moment open zijn, en springen ← → ook alleen langs die.

Wat er dus nog te beslissen valt:

- Moet "Nu open" standaard aan staan op het kompas? Je pakt je telefoon
  tenslotte zelden om een dichte kroeg te zoeken.
- **Het echte probleem: 15 van de 42 bruine kroegen hebben geen
  openingstijden in OpenStreetMap.** Die verdwijnen nu volledig zodra je het
  filter aanzet, en dat zijn niet de minsten: Chris, In 't Aepjen,
  Karpershoek, Sluyswacht, De Spuyt, Café de Dokter, Eijlders, 't Loosje,
  Bern, Heuvel, Scharrebier, Welling, De Blauwe Druif, De Reiger, Twee
  Zwaantjes.

  Drie manieren om daarmee om te gaan:

  1. Onbekend = wegfilteren. Simpel, maar je mist zo de halve binnenstad.
  2. Onbekend = tonen, met een duidelijk "tijden onbekend" erbij. Eerlijker.
  3. De tijden zelf aanvullen op openstreetmap.org. Kost eenmalig werk, maar
     dan klopt het voor iedereen en komt het binnen een dag vanzelf in de app
     terecht via `/api/cafes`.

  Optie 3 is het echte antwoord, 2 is de goede tussenstap.

---

## 3. Van website naar webapp verloopt rommelig

Ties merkt dat de overgang van de site naar "op het beginscherm" niet lekker
gaat. Nog uitzoeken wát er precies rommelig is — eerst even vastleggen wat
het zou kúnnen zijn, dan is het later sneller na te gaan:

- **Er is geen service worker.** Dat is waarschijnlijk de belangrijkste. Op
  Android krijg je zonder service worker geen echte "App installeren"-prompt
  van Chrome, alleen een snelkoppeling, en dat voelt duidelijk minder af.
  Ook start de app daardoor elke keer koud op en doet hij het niet zonder
  internet.
- **Geen splash screens voor iOS.** Bij het starten zie je daardoor een
  lege flits voordat de app er staat.
- **`black-translucent` als statusbalk** (in `app/layout.tsx`) kan inhoud
  onder de klok en het notch-gebied laten lopen. De header houdt daar
  rekening mee met `env(safe-area-inset-top)`, maar het is het eerste om te
  controleren als het er raar uitziet.
- **`userScalable: false`** staat aan. Prettig strak, maar je kunt niet meer
  inzoomen, en dat is vervelend voor wie dat nodig heeft.

Wat ik moet weten om het echt op te lossen: op welke telefoon en browser, en
wat er precies misgaat — ziet het er verkeerd uit, start hij traag, of lukt
het toevoegen aan het beginscherm niet goed?
