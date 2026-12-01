-- CreateTable
CREATE TABLE "presenca" (
    "id" UUID NOT NULL,
    "atividade_id" UUID NOT NULL,
    "inscricao_id" UUID,
    "nome_avulso" TEXT,
    "presente" BOOLEAN NOT NULL,
    "marcado_em" TIMESTAMPTZ(3) NOT NULL,
    "registrado_por_id" UUID NOT NULL,
    "extemporanea" BOOLEAN NOT NULL DEFAULT false,
    "justificativa" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "presenca_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "presenca_inscricao_id_idx" ON "presenca"("inscricao_id");

-- CreateIndex
CREATE INDEX "presenca_registrado_por_id_idx" ON "presenca"("registrado_por_id");

-- CreateIndex
CREATE UNIQUE INDEX "presenca_atividade_id_inscricao_id_key" ON "presenca"("atividade_id", "inscricao_id");

-- AddForeignKey
ALTER TABLE "presenca" ADD CONSTRAINT "presenca_atividade_id_fkey" FOREIGN KEY ("atividade_id") REFERENCES "atividade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presenca" ADD CONSTRAINT "presenca_inscricao_id_fkey" FOREIGN KEY ("inscricao_id") REFERENCES "inscricao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presenca" ADD CONSTRAINT "presenca_registrado_por_id_fkey" FOREIGN KEY ("registrado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

