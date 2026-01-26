import type { RideStatus } from '@cab/database'
import { canTransition } from '@cab/types'
import { conflict } from '../common/errors'
import type { Tx } from '../database/prisma.service'

export async function moveBooking<Moving extends { id: string; status: RideStatus }>(
  tx: Tx,
  booking: Moving,
  to: RideStatus,
  actorUserId: string | null,
  reason?: string,
  extra: { cancelReason?: string } = {},
) {
  if (!canTransition(booking.status, to)) {
    throw conflict('invalid_transition', `Impossible de passer de ${booking.status} à ${to}`)
  }
  const updated = await tx.booking.updateMany({
    where: { id: booking.id, status: booking.status },
    data: { status: to, ...extra },
  })
  if (updated.count === 0) throw conflict('booking_changed', 'La course a changé entre-temps')
  await tx.rideStatusHistory.create({
    data: { bookingId: booking.id, fromStatus: booking.status, toStatus: to, actorUserId, reason },
  })
  return { ...booking, status: to } as Moving
}
