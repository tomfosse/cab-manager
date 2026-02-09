export function percentile(values: number[], rank: number) {
  if (values.length === 0) return null
  const sorted = values.toSorted((left, right) => left - right)
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((rank / 100) * sorted.length) - 1),
  )
  return sorted[index] ?? null
}

export function ratio(part: number, whole: number) {
  return whole === 0 ? null : Math.round((part / whole) * 1_000) / 1_000
}
