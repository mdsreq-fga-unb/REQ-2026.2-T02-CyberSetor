-- CreateEnum
CREATE TYPE "ItemVisibilidade" AS ENUM ('PLANO_CRONOGRAMA', 'PLANO_EQUIPES', 'PLANO_COMPROVACAO', 'PLANO_ITENS', 'COMPROVACOES_IMAGENS', 'COMPROVANTES_DESPESA', 'NOMES_PESSOAS', 'DOCUMENTO_COMPLETO', 'COLABORADORES');

-- AlterTable
ALTER TABLE "usuario" ADD COLUMN     "indicadores" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "visibilidade_perfil" (
    "perfil" "Perfil" NOT NULL,
    "item" "ItemVisibilidade" NOT NULL,
    "permitido" BOOLEAN NOT NULL,
    "atualizado_por_id" UUID NOT NULL,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "visibilidade_perfil_pkey" PRIMARY KEY ("perfil","item")
);

-- CreateIndex
CREATE INDEX "visibilidade_perfil_atualizado_por_id_idx" ON "visibilidade_perfil"("atualizado_por_id");

-- AddForeignKey
ALTER TABLE "visibilidade_perfil" ADD CONSTRAINT "visibilidade_perfil_atualizado_por_id_fkey" FOREIGN KEY ("atualizado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

