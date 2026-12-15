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

export type CuratedEntry = {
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
};

export type CafeWithDistance = Cafe & {
  distance: number; // meters
  bearing: number; // degrees from true north
};
