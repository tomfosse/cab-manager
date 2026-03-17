import type {
  AssignBookingInput,
  CreateBookingInput,
  CreateTicketInput,
  Estimate,
  EstimateRequest,
  LocationUpdate,
  PhoneBookingInput,
  RequestOtpInput,
  VerifyOtpInput,
} from '@cab/schemas'
import type { DriverAvailability, RideStatus } from '@cab/types'
import { Http, type HttpOptions } from './http'
import type {
  AdminBooking,
  AdminDriver,
  Analytics,
  AuditEntry,
  Booking,
  Cooperative,
  DispatchOfferView,
  DriverProfile,
  Earnings,
  InboxItem,
  NearbyTaxi,
  Page,
  PaymentIntent,
  Profile,
  Sandbox,
  Session,
  Ticket,
} from './types'

type IncidentKind = 'NO_SHOW' | 'PASSENGER_CANCELLED' | 'VEHICLE_ISSUE' | 'SAFETY' | 'OTHER'

export function createApiClient(options: HttpOptions) {
  const http = new Http(options)
  const get = <T>(path: string, query?: Record<string, string | number | undefined>) =>
    http.request<T>('GET', path, { query })
  const post = <T>(path: string, body: unknown = {}) => http.request<T>('POST', path, { body })

  return {
    http,
    auth: {
      requestOtp: (input: RequestOtpInput) =>
        post<{ challengeId: string; expiresAt: string }>('/auth/otp', input),
      async verify(input: VerifyOtpInput) {
        const session = await post<Session>('/auth/verify', input)
        await http.storeSession(session)
        return session
      },
      async adopt(tokens: { accessToken: string; refreshToken: string }) {
        await http.storeSession(tokens)
      },
      async logout() {
        await post<void>('/auth/logout').catch(() => undefined)
        await http.forgetSession()
      },
    },
    users: {
      me: () => get<Profile>('/users/me'),
      update: (changes: { displayName?: string; locale?: 'fr' | 'en' }) =>
        http.request<Profile>('PATCH', '/users/me', { body: changes }),
      registerPushToken: (token: string, platform: 'ios' | 'android' | 'web') =>
        post<void>('/users/me/push-tokens', { token, platform }),
      inbox: () => get<InboxItem[]>('/users/me/notifications'),
      erase: () => http.request<void>('DELETE', '/users/me'),
    },
    cooperatives: {
      describe: (slug: string) => get<Cooperative>(`/cooperatives/${slug}`),
      nearby: (slug: string, point: { lat: number; lng: number }) =>
        get<NearbyTaxi[]>(`/cooperatives/${slug}/drivers/nearby`, point),
    },
    rides: {
      estimate: (input: EstimateRequest) => post<Estimate>('/rides/estimate', input),
      arrive: (bookingId: string) => post<Booking>(`/rides/${bookingId}/arrive`),
      start: (bookingId: string, pin: string) =>
        post<Booking>(`/rides/${bookingId}/start`, { pin }),
      complete: (bookingId: string, finalFareCents: number, meterReference?: string) =>
        post<Booking>(`/rides/${bookingId}/complete`, { finalFareCents, meterReference }),
      report: (bookingId: string, kind: IncidentKind, note?: string) =>
        post<Booking>(`/rides/${bookingId}/incident`, { kind, note }),
    },
    bookings: {
      create: (input: CreateBookingInput) => post<Booking>('/bookings', input),
      get: (id: string) => get<Booking>(`/bookings/${id}`),
      mine: (cursor?: string) => get<Page<Booking>>('/bookings', { cursor, limit: 20 }),
      cancel: (id: string, reason?: string) => post<Booking>(`/bookings/${id}/cancel`, { reason }),
      byPhone: (input: PhoneBookingInput) => post<Booking>('/bookings/phone', input),
    },
    payments: {
      prepare: (bookingId: string) => post<PaymentIntent>('/payments/intent', { bookingId }),
    },
    drivers: {
      me: () => get<DriverProfile>('/drivers/me'),
      offer: () => get<DispatchOfferView | null>('/drivers/me/offer'),
      setAvailability: (status: Exclude<DriverAvailability, 'BUSY'>) =>
        post<{ availability: DriverAvailability }>('/drivers/availability', { status }),
      sendLocation: (update: LocationUpdate) =>
        post<{ accepted: boolean }>('/drivers/location', update),
      earnings: (days = 7) => get<Earnings>('/drivers/earnings', { days }),
    },
    dispatch: {
      accept: (offerId: string) =>
        post<{ bookingId: string }>(`/dispatch/offers/${offerId}/accept`),
      decline: (offerId: string) => post<void>(`/dispatch/offers/${offerId}/decline`),
    },
    support: {
      open: (input: CreateTicketInput) => post<Ticket>('/support/tickets', input),
      mine: () => get<Ticket[]>('/support/tickets'),
    },
    admin: {
      analytics: (days = 7) => get<Analytics>('/admin/analytics', { days }),
      bookings: (status?: RideStatus, cursor?: string) =>
        get<Page<AdminBooking>>('/admin/bookings', { status, cursor, limit: 50 }),
      assign: (bookingId: string, input: AssignBookingInput) =>
        post<void>(`/admin/bookings/${bookingId}/assign`, input),
      startWithoutPin: (bookingId: string, reason: string) =>
        post<Booking>(`/admin/rides/${bookingId}/start`, { reason }),
      drivers: () => get<AdminDriver[]>('/admin/drivers'),
      approve: (driverId: string) =>
        post<{ dossierStatus: string }>(`/admin/drivers/${driverId}/approve`),
      suspend: (driverId: string, reason: string) =>
        post<{ dossierStatus: string }>(`/admin/drivers/${driverId}/suspend`, { reason }),
      tickets: (status?: Ticket['status']) => get<Ticket[]>('/admin/support/tickets', { status }),
      updateTicket: (id: string, status: Ticket['status']) =>
        http.request<Ticket>('PATCH', `/admin/support/tickets/${id}`, { body: { status } }),
      audit: (limit = 50) => get<AuditEntry[]>('/admin/audit', { limit }),
      ledgerCsv: (days = 30) =>
        http.request<string>('GET', '/admin/finance/ledger.csv', { query: { days }, raw: true }),
    },
    demo: {
      open: () => post<Sandbox>('/demo/sandboxes'),
      testRide: () => post<Booking>('/demo/rides'),
      testRideCode: (bookingId: string) => get<{ pin: string }>(`/demo/rides/${bookingId}/code`),
    },
  }
}

export type ApiClient = ReturnType<typeof createApiClient>
