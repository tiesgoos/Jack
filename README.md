# Bruine Kroegen Amsterdam

Een kompas dat naar de dichtstbijzijnde bruine kroeg wijst, plus een kaart en
een lijst. Gemaakt om als webapp op je telefoon te zetten.

## Wat het doet

- **Kompas**: de rode punt van de naald wijst naar de dichtstbijzijnde kroeg,
  met afstand, looptijd en in gewone taal waar je heen moet. Met ← → spring je
  naar de volgende.
- **Kaart** — alle geselecteerde kroegen, groen als ze nu open zijn.
- **Lijst** — op afstand gesorteerd, met openingstijden en bierprijs.
- **Nu open** — staat standaard aan en verbergt kroegen die nu dicht zijn.
  Kroegen zonder bekende openingstijden blijven staan.
- **Wijzig**: jij bepaalt welke van de ~600 Amsterdamse kroegen bruin genoeg
  zijn, past ze aan en voegt nieuwe toe.

## Lokaal draaien

```bash
npm install
npm run dev          # http://localhost:3000
```

Let op: geolocatie en het kompas werken alleen op `localhost` of via HTTPS.
Op je telefoon testen doe je dus het makkelijkst via een Vercel-preview.

## Op Vercel zetten

```bash
git init && git add -A && git commit -m "Bruine kroegen"
# push naar GitHub, daarna op vercel.com het repo importeren
```

Of direct:

```bash
npx vercel
```

Er zijn geen environment variables of API-sleutels nodig.

### Als webapp op je telefoon

Chrome op Android toont onder het kompas de knop **Zet op beginscherm**. Op de
iPhone: deelknop, dan **Zet op beginscherm**. De app start dan schermvullend.

De service worker (`public/sw.js`) bewaart de app op je telefoon. Hij start
daardoor meteen, en kompas en lijst werken zonder internet. De kaart niet: de
tegels bewaren we niet. Na een nieuwe versie op Vercel zie je die bij de tweede
keer openen. Onder `npm run dev` staat de service worker uit.

Op de iPhone heeft de app op het beginscherm een eigen opslag. Bierprijzen en
wijzigingen die je eerder in Safari invulde, gaan niet mee.

## De kroegen kiezen

De lijst staat in [`data/curated.json`](data/curated.json): 86 kroegen binnen de
ring A10. De 44 die op 27 december 2026 zijn toegevoegd, worden in minstens één
gids, krant of deelnemerslijst van de Dag van de Bruine Kroeg een bruine kroeg
genoemd. Dat is geen keurmerk, dus gooi eruit wat jij niet bruin genoeg vindt.

Aanpassen doe je in de app:

1. Tik rechtsboven op **Wijzig**, of op **Kroeg aanpassen** bij een kroeg.
2. Vink aan of uit, tik op een naam om naam, adres, plek, tijden of notitie te
   veranderen, of kies **Kroeg toevoegen**. Dit staat alleen op jouw telefoon.
3. Kies **Bewaar voor iedereen**. De app kopieert de lijst en opent
   `data/curated.json` op GitHub. Vervang daar alles door te plakken en commit.
   Vercel zet hem daarna online.

Wat je zelf aanpast, gaat boven OpenStreetMap.

## Waar de gegevens vandaan komen

### Openingstijden — ja, via een API

Uit **OpenStreetMap**, via de Overpass API. Twee wegen:

- `data/osm-amsterdam.json` is een snapshot in de repo. Verversen met
  `npm run fetch:osm`.
- `/api/cafes` haalt het live op bij Overpass en cachet dat 24 uur op Vercel.
  Valt Overpass uit, dan gebruikt hij de snapshot. Je ziet dus altijd iets.

Van de 86 kroegen hebben er 56 openingstijden in OSM.
Bij de rest staat "Openingstijden onbekend" — dat is een gat in OSM, niet in de
app. Je kunt het zelf aanvullen op [openstreetmap.org](https://www.openstreetmap.org);
binnen een dag staat het er dan in.

De tijden worden geparsed met de `opening_hours`-library, die ook snapt dat
"Mo-Su 10:00-01:00" betekent dat het om half één 's nachts nog gezellig is.

### Bierprijzen — nee, daar bestaat geen API voor

Er is geen bron die bierprijzen per Amsterdamse kroeg bijhoudt. Niet in OSM,
niet bij Google Places, nergens publiek. Wat er wel is:

- Open het detailscherm van een kroeg en vul de prijs van een vaasje in. Die
  blijft op je telefoon staan.
- Kies **Bewaar voor iedereen**; dan staan de prijzen in de repo.

Dus: handwerk, maar wel handwerk dat blijft staan.

## Structuur

```
app/
  page.tsx            server component, levert de geselecteerde kroegen
  api/cafes/route.ts  live Overpass-fetch met terugval op de snapshot
components/
  App.tsx             de hele app-state: tabs, doel, filters
  Compass.tsx         de pijl naar de kroeg
  MapView.tsx         Leaflet-kaart (alleen client-side)
  CafeList.tsx        lijst op afstand
  CafeSheet.tsx       detailscherm met weekoverzicht en prijs
  Curator.tsx         kroegen kiezen en bewaren
  CafeEditor.tsx      kroeg aanpassen of toevoegen
  InstallHint.tsx     "Zet op beginscherm"
lib/
  geo.ts              afstand, peiling, kompasrichting
  hours.ts            open/dicht uit een OSM opening_hours-expressie
  useGeo.ts           geolocatie- en kompas-hooks
  useSpring.ts        verende beweging voor pijl en afstand
  cafes.ts            OSM-gegevens samenvoegen met je curatie
  edits.ts            eigen aanpassingen en eigen kroegen
  usePwa.ts           service worker en installeren
  splash.ts           iPhone-schermen met een startscherm
data/
  osm-amsterdam.json  snapshot van ~600 kroegen
  curated.json        jouw selectie
scripts/
  fetch-osm.mjs       npm run fetch:osm
```

## Over het kompas

iOS vraagt expliciet toestemming voor de bewegingssensor, en alleen na een tik —
vandaar de knop "Zet het kompas aan". Android levert de richting via
`deviceorientationabsolute`. Heeft een apparaat geen kompas (laptop), dan houdt
de app het noorden boven en draait alleen de pijl. Op de kaart zie je dan nog
steeds waar je heen moet.

## Bronvermelding

Lettertype Archivo (smalle variant), onder de licentie in `app/fonts`.

Kroeggegevens © OpenStreetMap-bijdragers, [ODbL](https://www.openstreetmap.org/copyright).
Kaarttegels van Esri, met OpenStreetMap als terugval.
