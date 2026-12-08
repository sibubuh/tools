import { describe, expect, it } from 'vitest'
import { tickCountdown } from '../src/components/ExpiredDialog'

describe('tickCountdown', () => {
    it('counts down by one and is not expired above zero', () => {
        expect(tickCountdown(5)).toEqual({ secondsLeft: 4, expired: false })
    })

    it('expires the tick that reaches zero', () => {
        expect(tickCountdown(1)).toEqual({ secondsLeft: 0, expired: true })
    })

    it('never shows a negative number once already expired', () => {
        expect(tickCountdown(0)).toEqual({ secondsLeft: 0, expired: true })
    })
})
