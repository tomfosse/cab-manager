import { randomInt } from 'node:crypto'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function bookingReference() {
  return Array.from({ length: 6 }, () => ALPHABET[randomInt(0, ALPHABET.length)]).join('')
}

export function ridePin() {
  return String(randomInt(0, 10_000)).padStart(4, '0')
}
