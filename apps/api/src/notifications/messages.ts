import { formatCents } from '@cab/utils'

export interface RideDetails {
  driverFirstName: string | null
  vehicle: string | null
  plate: string | null
  pickupLabel: string
  finalFareCents: number | null
}

export interface Notice {
  template: string
  title: string
  body: string
}

export const passengerNotices: Record<string, (ride: RideDetails) => Notice | null> = {
  'booking.driver_assigned': (ride) => ({
    template: 'driver_assigned',
    title: 'Votre taxi est en route',
    body: `${ride.driverFirstName ?? 'Votre chauffeur'} arrive en ${ride.vehicle ?? 'taxi'}, plaque ${ride.plate ?? 'communiquée dans l’application'}.`,
  }),
  'ride.driver_arrived': (ride) => ({
    template: 'driver_arrived',
    title: 'Votre taxi est là',
    body: `${ride.driverFirstName ?? 'Votre chauffeur'} vous attend à ${ride.pickupLabel}. Gardez votre code à portée de main.`,
  }),
  'ride.started': () => ({
    template: 'ride_started',
    title: 'Course démarrée',
    body: 'Vous pouvez suivre le trajet et le partager depuis l’application.',
  }),
  'ride.completed': (ride) => ({
    template: 'ride_completed',
    title: 'Vous êtes arrivé',
    body:
      ride.finalFareCents === null
        ? 'Votre reçu est disponible dans l’application.'
        : `Montant de la course : ${formatCents(ride.finalFareCents)}. Votre reçu est disponible dans l’application.`,
  }),
  'booking.cancelled': () => ({
    template: 'booking_cancelled',
    title: 'Course annulée',
    body: 'Votre course a été annulée. Aucun montant ne vous sera prélevé pour ce trajet.',
  }),
  'ride.status.updated:NO_DRIVER': () => ({
    template: 'no_driver',
    title: 'Aucun taxi disponible',
    body: 'Aucun chauffeur n’a pu accepter votre course. Vous pouvez relancer une recherche dans quelques minutes.',
  }),
}

export const driverNotices: Record<string, (ride: RideDetails) => Notice | null> = {
  'dispatch.offer.created': (ride) => ({
    template: 'offer_created',
    title: 'Nouvelle course proposée',
    body: `Prise en charge à ${ride.pickupLabel}. Répondez dans l’application.`,
  }),
}
