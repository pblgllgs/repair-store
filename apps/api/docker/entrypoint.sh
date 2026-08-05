#!/bin/sh
set -e

echo "Aplicando migraciones..."
npx prisma migrate deploy

if [ "$SEED" = "true" ]; then
  echo "Ejecutando seed..."
  npx tsx prisma/seed.ts
fi

echo "Iniciando API..."
node dist/index.js
