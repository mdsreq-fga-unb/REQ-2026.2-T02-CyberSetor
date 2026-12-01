-- CreateEnum
CREATE TYPE "SituacaoInstrumento" AS ENUM ('AGUARDANDO_RECURSO', 'EM_EXECUCAO', 'TRAVADO');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TipoInstrumento" ADD VALUE 'TERMO_FOMENTO';
ALTER TYPE "TipoInstrumento" ADD VALUE 'TERMO_COLABORACAO';
ALTER TYPE "TipoInstrumento" ADD VALUE 'CONVENIO';

-- AlterTable
ALTER TABLE "instrumento" ADD COLUMN     "codigo" TEXT,
ADD COLUMN     "nome" TEXT,
ADD COLUMN     "numero_instrumento" TEXT,
ADD COLUMN     "situacao" "SituacaoInstrumento" NOT NULL DEFAULT 'EM_EXECUCAO',
ADD COLUMN     "situacao_desde" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "situacao_observacao" TEXT,
ADD COLUMN     "situacao_previsao" DATE;

-- Nome inicial: título do primeiro projeto do instrumento
UPDATE "instrumento" i
SET "nome" = p."titulo"
FROM (
    SELECT DISTINCT ON ("instrumento_id") "instrumento_id", "titulo"
    FROM "projeto"
    ORDER BY "instrumento_id", "criado_em", "id"
) p
WHERE p."instrumento_id" = i."id";

UPDATE "instrumento" SET "situacao_desde" = "criado_em";

-- CreateIndex
CREATE UNIQUE INDEX "instrumento_codigo_key" ON "instrumento"("codigo");
