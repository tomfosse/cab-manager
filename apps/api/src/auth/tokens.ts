import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString('base64url')
}

export function hashSecret(value: string, secret: string) {
  return createHmac('sha256', secret).update(value).digest('hex')
}

export function sameHash(left: string, right: string) {
  const a = Buffer.from(left, 'hex')
  const b = Buffer.from(right, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

export function numericCode(length: number) {
  return Array.from({ length }, () => randomInt(0, 10)).join('')
}
