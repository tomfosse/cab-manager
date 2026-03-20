#!/bin/sh
set -eu

region="${OSRM_REGION:-europe/france/bretagne}"
data="${OSRM_DATA:-./osrm-data}"
image="${OSRM_IMAGE:-ghcr.io/project-osrm/osrm-backend:v6.0.0}"

mkdir -p "$data"
data="$(cd "$data" && pwd)"
rm -f "$data"/next.*

curl -fL --retry 3 -o "$data/next.osm.pbf" "https://download.geofabrik.de/$region-latest.osm.pbf"
docker run --rm -v "$data:/data" "$image" osrm-extract -p /opt/car.lua /data/next.osm.pbf
docker run --rm -v "$data:/data" "$image" osrm-partition /data/next.osrm
docker run --rm -v "$data:/data" "$image" osrm-customize /data/next.osrm
rm "$data/next.osm.pbf"

for file in "$data"/next.osrm*; do
  mv "$file" "$data/region${file#"$data"/next}"
done
