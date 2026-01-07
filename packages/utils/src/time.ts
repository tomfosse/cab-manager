export const DEFAULT_TIME_ZONE = 'Europe/Paris'

const cache = new Map<string, Intl.DateTimeFormat>()

function format(locale: string, timeZone: string, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}|${timeZone}|${JSON.stringify(options)}`
  let found = cache.get(key)
  if (!found) {
    found = new Intl.DateTimeFormat(locale, { timeZone, ...options })
    cache.set(key, found)
  }
  return found
}

export function formatClock(iso: string, timeZone = DEFAULT_TIME_ZONE, locale = 'fr-FR') {
  return format(locale, timeZone, { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

export function formatDayAndClock(iso: string, timeZone = DEFAULT_TIME_ZONE, locale = 'fr-FR') {
  return format(locale, timeZone, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function minutesBetween(from: string | Date, to: string | Date) {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60_000)
}

export function addSeconds(iso: string | Date, seconds: number) {
  return new Date(new Date(iso).getTime() + seconds * 1000).toISOString()
}

export function formatDuration(seconds: number, locale: 'fr' | 'en' = 'fr') {
  const minutes = Math.max(1, Math.round(seconds / 60))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  const unit = locale === 'fr' ? 'h' : 'h'
  return rest === 0 ? `${hours} ${unit}` : `${hours} ${unit} ${String(rest).padStart(2, '0')}`
}
