import { Injectable } from '@nestjs/common'
import { invalid } from '../common/errors'
import { PrismaService } from '../database/prisma.service'

@Injectable()
export class TariffsService {
  constructor(private readonly prisma: PrismaService) {}

  async applicable(cooperativeId: string, at: Date) {
    const rule = await this.prisma.client.tariffRule.findFirst({
      where: {
        cooperativeId,
        effectiveFrom: { lte: at },
        OR: [{ effectiveTo: null }, { effectiveTo: { gt: at } }],
      },
      orderBy: { effectiveFrom: 'desc' },
    })
    if (!rule) throw invalid('no_tariff', 'Aucun tarif en vigueur pour cette date')
    return rule
  }

  list(cooperativeId: string) {
    return this.prisma.client.tariffRule.findMany({
      where: { cooperativeId },
      orderBy: { effectiveFrom: 'desc' },
    })
  }
}
