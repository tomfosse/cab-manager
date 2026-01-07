const formatters = new Map<string, Intl.NumberFormat>()

function formatter(locale: string) {
  let found = formatters.get(locale)
  if (!found) {
    found = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' })
    formatters.set(locale, found)
  }
  return found
}

export function formatCents(cents: number, locale = 'fr-FR') {
  return formatter(locale).format(cents / 100)
}

export function formatCentsRange(min: number, max: number, locale = 'fr-FR') {
  if (min === max) return formatCents(min, locale)
  return `${formatCents(min, locale)} – ${formatCents(max, locale)}`
}

export function roundToTenCents(cents: number) {
  return Math.round(cents / 10) * 10
}

export function sumCents(values: readonly number[]) {
  return values.reduce((total, value) => total + value, 0)
}

export function percentOf(cents: number, basisPoints: number) {
  return Math.round((cents * basisPoints) / 10_000)
}
