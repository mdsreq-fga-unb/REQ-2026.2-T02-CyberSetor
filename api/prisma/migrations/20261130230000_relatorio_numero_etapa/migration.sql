-- AlterTable
ALTER TABLE "relatorio_meta" ADD COLUMN     "numero" TEXT,
ADD COLUMN     "posicao" INTEGER;

-- Backfill: número pela meta mãe, quando houver; posição pela ordem atual de cada relatório.
UPDATE "relatorio_meta" AS rm
SET "numero" = CASE
      WHEN pai."ordem" IS NULL THEN rm."meta_ordem"::text
      ELSE pai."ordem"::text || '.' || rm."meta_ordem"::text
    END
FROM "meta" AS m
LEFT JOIN "meta" AS pai ON pai."id" = m."meta_pai_id"
WHERE m."id" = rm."meta_id";

UPDATE "relatorio_meta" AS rm
SET "posicao" = ordenado."posicao"
FROM (
  SELECT rm2."id",
         ROW_NUMBER() OVER (
           PARTITION BY rm2."relatorio_id"
           ORDER BY COALESCE(pai."ordem", rm2."meta_ordem"),
                    (pai."ordem" IS NOT NULL),
                    rm2."meta_ordem",
                    rm2."criado_em"
         )::int AS "posicao"
  FROM "relatorio_meta" AS rm2
  JOIN "meta" AS m ON m."id" = rm2."meta_id"
  LEFT JOIN "meta" AS pai ON pai."id" = m."meta_pai_id"
) AS ordenado
WHERE ordenado."id" = rm."id";

ALTER TABLE "relatorio_meta" ALTER COLUMN "numero" SET NOT NULL,
ALTER COLUMN "posicao" SET NOT NULL;
