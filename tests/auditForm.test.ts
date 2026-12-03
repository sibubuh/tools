import { describe, expect, it } from 'vitest'
import { toCheckUrl } from '../src/components/AuditForm'

describe('toCheckUrl', () => {
    it('keeps the scheme the owner typed', () => {
        expect(toCheckUrl('http://hogwarts.test/sorting-hat')).toBe(
            'http://hogwarts.test/sorting-hat',
        )
    })

    it('reads a bare host as https, the scheme the server asks for', () => {
        expect(toCheckUrl('  gringotts.test/vault  ')).toBe('https://gringotts.test/vault')
    })

    it('is null while the address field is empty', () => {
        expect(toCheckUrl('   ')).toBeNull()
    })
})
