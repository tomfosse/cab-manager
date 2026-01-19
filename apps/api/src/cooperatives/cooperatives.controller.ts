import { latLngSchema } from '@cab/schemas'
import { Controller, Get, Param, Query } from '@nestjs/common'
import { z } from 'zod'
import { Public } from '../auth/decorators'
import { notFound } from '../common/errors'
import { ZodPipe } from '../common/zod.pipe'
import { PrismaService } from '../database/prisma.service'
import { FleetService } from '../fleet/fleet.service'

const nearbyQuery = z.object({ lat: z.coerce.number(), lng: z.coerce.number() }).pipe(latLngSchema)

@Controller('cooperatives')
export class CooperativesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fleet: FleetService,
  ) {}

  @Public()
  @Get(':slug')
  async describe(@Param('slug') slug: string) {
    const cooperative = await this.prisma.client.cooperative.findUnique({
      where: { slug },
      include: { categories: { where: { enabled: true }, orderBy: { sortOrder: 'asc' } } },
    })
    if (!cooperative) throw notFound('Coopérative')
    return {
      id: cooperative.id,
      slug: cooperative.slug,
      name: cooperative.name,
      city: cooperative.city,
      timeZone: cooperative.timeZone,
      supportPhone: cooperative.supportPhone,
      center: { lat: cooperative.centerLat, lng: cooperative.centerLng },
      serviceArea: cooperative.serviceArea,
      isDemo: cooperative.isDemo,
      categories: cooperative.categories.map(({ code, name, tagline }) => ({
        code,
        name,
        tagline,
      })),
    }
  }

  @Public()
  @Get(':slug/drivers/nearby')
  async nearby(
    @Param('slug') slug: string,
    @Query(new ZodPipe(nearbyQuery)) point: { lat: number; lng: number },
  ) {
    const cooperative = await this.prisma.client.cooperative.findUnique({ where: { slug } })
    if (!cooperative) throw notFound('Coopérative')
    return this.fleet.publicPositions(cooperative.id, point)
  }
}
