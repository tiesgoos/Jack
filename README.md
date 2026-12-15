# Bruine Kroegen Amsterdam

Een kompas dat naar de dichtstbijzijnde bruine kroeg wijst, plus een kaart en
een lijst. Gemaakt om als webapp op je telefoon te zetten.

## Wat het doet

- **Kompas** — de naald wijst naar de dichtstbijzijnde geselecteerde kroeg, met
  afstand, looptijd, koers en peiling. Met ← → spring je naar de volgende.
- **Kaart** — alle geselecteerde kroegen, groen als ze nu open zijn.
- **Lijst** — op afstand gesorteerd, met openingstijden en bierprijs.
- **Nu open** — filtert op kroegen die op dit moment open zijn.
- **Selectie** — jij bepaalt welke van de ~600 Amsterdamse kroegen bruin genoeg
  zijn.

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

Open de Vercel-URL in Safari (iOS) of Chrome (Android) → delen → **Zet op
beginscherm**. Hij start dan schermvullend, zonder browserbalk.

## De kroegen kiezen

De selectie staat in [`data/curated.json`](data/curated.json) — nu 42
klassiekers (Chris, 't Smalle, Hoppe, In 't Aepjen, Papeneiland, Karpershoek,
De Druif en zo verder).

Aanpassen doe je in de app zelf:

1. Tik rechtsboven op **Selectie**.
2. Vink aan of uit wat er wel of niet bij hoort. Je keuzes staan meteen in de
   app (ze blijven in je browser bewaard).
3. Tik op **Exporteer curated.json**, zet dat bestand over
   `data/curated.json` heen en commit het. Dan ziet iedereen jouw selectie.

## Waar de gegevens vandaan komen

### Openingstijden — ja, via een API

Uit **OpenStreetMap**, via de Overpass API. Twee wegen:

- `data/osm-amsterdam.json` is een snapshot in de repo. Verversen met
  `npm run fetch:osm`.
- `/api/cafes` haalt het live op bij Overpass en cachet dat 24 uur op Vercel.
  Valt Overpass uit, dan gebruikt hij de snapshot. Je ziet dus altijd iets.

Van de 42 geselecteerde kroegen hebben er momenteel 27 openingstijden in OSM.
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
- Exporteer je `curated.json` en commit hem; dan staan de prijzen vast in de
  repo voor iedereen.

Dus: handwerk, maar wel handwerk dat blijft staan.

## Structuur

```
app/
  page.tsx            server component, levert de geselecteerde kroegen
  api/cafes/route.ts  live Overpass-fetch met terugval op de snapshot
components/
  App.tsx             de hele app-state: tabs, doel, filters
  Compass.tsx         de kompasroos in SVG
  MapView.tsx         Leaflet-kaart (alleen client-side)
  CafeList.tsx        lijst op afstand
  CafeSheet.tsx       detailscherm met weekoverzicht en prijs
  Curator.tsx         selectiescherm met export
lib/
  geo.ts              afstand, peiling, kompasrichting
  hours.ts            open/dicht uit een OSM opening_hours-expressie
  useGeo.ts           geolocatie- en kompas-hooks
  cafes.ts            OSM-gegevens samenvoegen met je curatie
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
de app het noorden boven en draait alleen de naald. Op de kaart zie je dan nog
steeds waar je heen moet.

## Bronvermelding

Kroeggegevens © OpenStreetMap-bijdragers, [ODbL](https://www.openstreetmap.org/copyright).
Kaarttegels van CARTO.
