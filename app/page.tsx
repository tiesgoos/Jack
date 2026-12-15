import { brownCafes, CURATED, OSM_SNAPSHOT } from "@/lib/cafes";
import App from "@/components/App";

export default function Page() {
  return (
    <App
      initialCafes={brownCafes()}
      meta={{
        fetchedAt: OSM_SNAPSHOT.fetchedAt,
        curatedAt: CURATED.updatedAt,
        total: OSM_SNAPSHOT.count,
      }}
    />
  );
}
