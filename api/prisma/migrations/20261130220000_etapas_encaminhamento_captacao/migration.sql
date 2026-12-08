-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SituacaoInstrumento" ADD VALUE 'APLICADO';
ALTER TYPE "SituacaoInstrumento" ADD VALUE 'APROVADO';
ALTER TYPE "SituacaoInstrumento" ADD VALUE 'CONTA_ABERTA';

-- AlterEnum
ALTER TYPE "TipoAvisoEmail" ADD VALUE 'ENCAMINHAMENTO';

-- AlterEnum
ALTER TYPE "Perfil" ADD VALUE 'CAPTACAO';

-- AlterTable
ALTER TABLE "meta" ADD COLUMN     "meta_pai_id" UUID;

-- CreateIndex
CREATE INDEX "meta_meta_pai_id_idx" ON "meta"("meta_pai_id");

-- AddForeignKey
ALTER TABLE "meta" ADD CONSTRAINT "meta_meta_pai_id_fkey" FOREIGN KEY ("meta_pai_id") REFERENCES "meta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

