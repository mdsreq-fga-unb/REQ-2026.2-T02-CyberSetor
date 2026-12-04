import { BadRequestException, Injectable } from '@nestjs/common';
import type { Actor } from '../accounts/accounts.service.js';
import { AuditTrailService } from '../audit/audit-trail.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { AutorTipo, ItemVisibilidade, type Perfil } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CONFIGURABLE_PROFILES,
  defaultVisibility,
  isConfigurable,
  VISIBILITY_ITEMS,
} from './visibility.js';
import type { UpdateVisibilityDto, VisibilityResponse } from './visibility.dto.js';

const ITEMS = Object.values(ItemVisibilidade);

type Overrides = Map<string, boolean>;

const keyOf = (perfil: Perfil, item: ItemVisibilidade) => `${perfil}:${item}`;

function allowed(overrides: Overrides, perfil: Perfil, item: ItemVisibilidade): boolean {
  if (!isConfigurable(perfil)) return false;
  return overrides.get(keyOf(perfil, item)) ?? defaultVisibility(perfil, item);
}

/** Tabela "O que cada perfil vê": o padrão vem do código; a Gestão muda, e vale na hora. */
@Injectable()
export class VisibilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async allows(
    perfil: Perfil,
    item: ItemVisibilidade,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<boolean> {
    if (!isConfigurable(perfil)) return false;
    const row = await client.visibilidadePerfil.findUnique({
      where: { perfil_item: { perfil, item } },
      select: { permitido: true },
    });
    return row?.permitido ?? defaultVisibility(perfil, item);
  }

  async table(client: Prisma.TransactionClient = this.prisma): Promise<VisibilityResponse> {
    const overrides = await this.overrides(client);
    return {
      perfis: [...CONFIGURABLE_PROFILES],
      itens: ITEMS.map((item) => ({
        item,
        rotulo: VISIBILITY_ITEMS[item].rotulo,
        permitido: Object.fromEntries(
          CONFIGURABLE_PROFILES.map((perfil) => [perfil, allowed(overrides, perfil, item)]),
        ),
      })),
    };
  }

  async update(data: UpdateVisibilityDto, actor: Actor): Promise<VisibilityResponse> {
    const notConfigurable = data.alteracoes.filter((change) => !isConfigurable(change.perfil));
    if (notConfigurable.length > 0) {
      throw new BadRequestException({
        code: 'PROFILE_NOT_CONFIGURABLE',
        message: 'A tabela vale para Gestão, Pedagógico, Administrativo-financeiro e Captação.',
        details: { perfis: [...new Set(notConfigurable.map((change) => change.perfil))] },
      });
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`LOCK TABLE "visibilidade_perfil" IN SHARE ROW EXCLUSIVE MODE`;
      const overrides = await this.overrides(tx);
      const latest = new Map(
        data.alteracoes.map((change) => [keyOf(change.perfil, change.item), change]),
      );
      const changed = [...latest.values()].filter(
        (change) => allowed(overrides, change.perfil, change.item) !== change.permitido,
      );
      if (changed.length === 0) return this.table(tx);

      for (const change of changed) {
        if (change.permitido === defaultVisibility(change.perfil, change.item)) {
          await tx.visibilidadePerfil.deleteMany({
            where: { perfil: change.perfil, item: change.item },
          });
          continue;
        }
        await tx.visibilidadePerfil.upsert({
          where: { perfil_item: { perfil: change.perfil, item: change.item } },
          create: {
            perfil: change.perfil,
            item: change.item,
            permitido: change.permitido,
            atualizadoPorId: actor.usuarioId,
          },
          update: { permitido: change.permitido, atualizadoPorId: actor.usuarioId },
        });
      }
      await this.audit.record(
        {
          autorTipo: AutorTipo.USUARIO,
          usuarioId: actor.usuarioId,
          acao: 'VISIBILITY_UPDATED',
          entidade: 'visibilidade_perfil',
          antes: {
            alteracoes: changed.map(({ perfil, item, permitido }) => ({
              perfil,
              item,
              permitido: !permitido,
            })),
          },
          depois: {
            alteracoes: changed.map(({ perfil, item, permitido }) => ({ perfil, item, permitido })),
          },
          correlationId: actor.correlationId,
        },
        tx,
      );
      return this.table(tx);
    });
  }

  private async overrides(client: Prisma.TransactionClient): Promise<Overrides> {
    const rows = await client.visibilidadePerfil.findMany({
      select: { perfil: true, item: true, permitido: true },
    });
    return new Map(rows.map((row) => [keyOf(row.perfil, row.item), row.permitido]));
  }
}
