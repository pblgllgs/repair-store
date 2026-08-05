-- AlterTable
ALTER TABLE "ordenes" ADD COLUMN "usaGarantia" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "fallas" (
    "id" SERIAL NOT NULL,
    "ordenId" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "creadoAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fallas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fallas_ordenId_idx" ON "fallas"("ordenId");

-- AddForeignKey
ALTER TABLE "fallas" ADD CONSTRAINT "fallas_ordenId_fkey" FOREIGN KEY ("ordenId") REFERENCES "ordenes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
