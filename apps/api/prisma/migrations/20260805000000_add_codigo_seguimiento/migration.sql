-- AlterTable
ALTER TABLE "ordenes"
  ADD COLUMN "codigoSeguimiento" TEXT,
  ADD COLUMN "contactoTelefono" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ordenes_codigoSeguimiento_key" ON "ordenes"("codigoSeguimiento");

-- CreateIndex (non-unique for faster lookups; the unique above already indexes)
-- Skipping duplicate index — the unique constraint already creates one.
