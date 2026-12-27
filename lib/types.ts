export type OsmCafe = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  amenity: string | null;
  address: string | null;
  postcode: string | null;
  openingHours: string | null;
  website: string | null;
  phone: string | null;
  terrace: boolean;
  microbrewery: boolean;
  realAle: boolean;
};

/** Wat je zelf aan een kroeg kunt aanpassen; gaat boven OpenStreetMap. */
export type CafeEdit = {
  name?: string;
  lat?: number;
  lon?: number;
  address?: string | null;
  openingHours?: string | null;
  note?: string;
};

export type CuratedEntry = CafeEdit & {
  id: string;
  name: string;
  brown: boolean;
  beerPrice: number | null;
  note: string;
};

export type Cafe = OsmCafe & {
  brown: boolean;
  beerPrice: number | null;
  note: string;
  /** Aanpassingen uit curated.json, nodig om ze weer te kunnen exporteren. */
  own?: CafeEdit;
};

export type CafeWithDistance = Cafe & {
  distance: number; // meters
  bearing: number; // degrees from true north
};
