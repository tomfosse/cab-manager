import { describe, expect, it } from 'vitest'
import { isPaymentRegression } from './payment'

describe('isPaymentRegression', () => {
  it('ignores a late authorization once the payment is captured', () => {
    expect(isPaymentRegression('CAPTURED', 'AUTHORIZED')).toBe(true)
    expect(isPaymentRegression('AUTHORIZED', 'CAPTURED')).toBe(false)
    expect(isPaymentRegression('CAPTURED', 'REFUNDED')).toBe(false)
  })
})
