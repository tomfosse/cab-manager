const clocks = new Map<string, Intl.DateTimeFormat>()
const days = new Map<string, Intl.DateTimeFormat>()

function cached(
  store: Map<string, Intl.DateTimeFormat>,
  key: string,
  build: () => Intl.DateTimeFormat,
) {
  let format = store.get(key)
  if (!format) {
    format = build()
    store.set(key, format)
  }
  return format
}

export function formatClock(iso: string, timeZone: string) {
  return cached(
    clocks,
    timeZone,
    () => new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone }),
  ).format(new Date(iso))
}

export function formatDay(iso: string, timeZone: string) {
  return cached(
    days,
    timeZone,
    () =>
      new Intl.DateTimeFormat('fr-FR', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        timeZone,
      }),
  ).format(new Date(iso))
}

export function formatSince(iso: string, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000))
  if (minutes < 1) return 'à l’instant'
  if (minutes < 60) return `il y a ${minutes} min`
  const hours = Math.floor(minutes / 60)
  return `il y a ${hours} h ${String(minutes % 60).padStart(2, '0')}`
}

export function formatMinutes(seconds: number | null) {
  if (seconds === null) return '–'
  return `${Math.max(1, Math.round(seconds / 60))} min`
}

export function formatRate(rate: number | null) {
  if (rate === null) return '–'
  return `${Math.round(rate * 100)} %`
}
