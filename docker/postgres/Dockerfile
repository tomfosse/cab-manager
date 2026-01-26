FROM postgres:16-bookworm

RUN apt-get update \
  && apt-get install -y --no-install-recommends postgresql-16-postgis-3 \
  && rm -rf /var/lib/apt/lists/*

COPY create-databases.sh /docker-entrypoint-initdb.d/20-create-databases.sh
