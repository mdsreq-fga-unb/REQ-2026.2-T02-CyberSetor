-- CreateEnum
CREATE TYPE "TipoPergunta" AS ENUM ('TEXTO_CURTO', 'TEXTO_LONGO', 'ESCOLHA_UNICA', 'MULTIPLA', 'DATA', 'SIM_NAO');

-- AlterTable
ALTER TABLE "inscricao" ADD COLUMN     "respostas" JSONB NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "pergunta_inscricao" (
    "id" UUID NOT NULL,
    "versao" INTEGER NOT NULL DEFAULT 1,
    "atividade_id" UUID NOT NULL,
    "ordem" INTEGER NOT NULL,
    "tipo" "TipoPergunta" NOT NULL,
    "texto" TEXT NOT NULL,
    "finalidade" TEXT NOT NULL,
    "obrigatoria" BOOLEAN NOT NULL DEFAULT false,
    "opcoes" TEXT[],
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "congelada" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "pergunta_inscricao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pergunta_inscricao_atividade_id_ordem_idx" ON "pergunta_inscricao"("atividade_id", "ordem");

-- AddForeignKey
ALTER TABLE "pergunta_inscricao" ADD CONSTRAINT "pergunta_inscricao_atividade_id_fkey" FOREIGN KEY ("atividade_id") REFERENCES "configuracao_inscricao"("atividade_id") ON DELETE RESTRICT ON UPDATE CASCADE;

