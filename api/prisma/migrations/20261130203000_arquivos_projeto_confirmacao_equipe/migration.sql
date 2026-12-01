-- CreateEnum
CREATE TYPE "PastaArquivo" AS ENUM ('COMUNICACAO', 'DOCUMENTOS_GESTAO', 'EXECUCAO_TECNICA', 'FLUXO_CAIXA', 'MONITORAMENTO', 'DOCUMENTACAO');

-- AlterTable
-- As configurações existentes continuam com a regra em uso; as novas nascem com a confirmação pela equipe.
ALTER TABLE "configuracao_inscricao" ADD COLUMN     "confirmacao_pela_equipe" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "configuracao_inscricao" ALTER COLUMN "confirmacao_pela_equipe" SET DEFAULT true;

-- AlterTable
ALTER TABLE "inscricao" ADD COLUMN     "contato_em" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "arquivo_projeto" (
    "id" UUID NOT NULL,
    "projeto_id" UUID NOT NULL,
    "pasta" "PastaArquivo" NOT NULL,
    "atividade_id" UUID,
    "data_referencia" DATE NOT NULL,
    "descricao" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "nome_arquivo" TEXT NOT NULL,
    "tipo_conteudo" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "enviado_por_id" UUID NOT NULL,
    "enviado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removido_em" TIMESTAMPTZ(3),
    "removido_por_id" UUID,
    "remocao_justificativa" TEXT,

    CONSTRAINT "arquivo_projeto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "arquivo_projeto_meta" (
    "arquivo_id" UUID NOT NULL,
    "meta_id" UUID NOT NULL,

    CONSTRAINT "arquivo_projeto_meta_pkey" PRIMARY KEY ("arquivo_id","meta_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "arquivo_projeto_chave_key" ON "arquivo_projeto"("chave");

-- CreateIndex
CREATE INDEX "arquivo_projeto_projeto_id_data_referencia_idx" ON "arquivo_projeto"("projeto_id", "data_referencia");

-- CreateIndex
CREATE INDEX "arquivo_projeto_atividade_id_idx" ON "arquivo_projeto"("atividade_id");

-- CreateIndex
CREATE INDEX "arquivo_projeto_enviado_por_id_idx" ON "arquivo_projeto"("enviado_por_id");

-- CreateIndex
CREATE INDEX "arquivo_projeto_removido_por_id_idx" ON "arquivo_projeto"("removido_por_id");

-- CreateIndex
CREATE INDEX "arquivo_projeto_meta_meta_id_idx" ON "arquivo_projeto_meta"("meta_id");

-- AddForeignKey
ALTER TABLE "arquivo_projeto" ADD CONSTRAINT "arquivo_projeto_projeto_id_fkey" FOREIGN KEY ("projeto_id") REFERENCES "projeto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arquivo_projeto" ADD CONSTRAINT "arquivo_projeto_atividade_id_fkey" FOREIGN KEY ("atividade_id") REFERENCES "atividade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arquivo_projeto" ADD CONSTRAINT "arquivo_projeto_enviado_por_id_fkey" FOREIGN KEY ("enviado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arquivo_projeto" ADD CONSTRAINT "arquivo_projeto_removido_por_id_fkey" FOREIGN KEY ("removido_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arquivo_projeto_meta" ADD CONSTRAINT "arquivo_projeto_meta_arquivo_id_fkey" FOREIGN KEY ("arquivo_id") REFERENCES "arquivo_projeto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arquivo_projeto_meta" ADD CONSTRAINT "arquivo_projeto_meta_meta_id_fkey" FOREIGN KEY ("meta_id") REFERENCES "meta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

