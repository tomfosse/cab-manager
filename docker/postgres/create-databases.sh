#!/bin/sh
set -e

for database in cab_dev cab_test; do
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
    -c "create database $database template template0"
done
