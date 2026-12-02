import { describe, expect, it } from 'vitest'
import { toSiteInput } from '../src/components/ScanForm'

describe('toSiteInput', () => {
    it('keeps the scheme the owner typed', () => {
        expect(toSiteInput({ mode: 'url', origin: 'http://hogwarts.test' })).toEqual({
            kind: 'url',
            origin: 'http://hogwarts.test',
        })
    })

    it('reads a bare host as https, the scheme the server asks for', () => {
        expect(toSiteInput({ mode: 'url', origin: '  gringotts.test/vault  ' })).toEqual({
            kind: 'url',
            origin: 'https://gringotts.test/vault',
        })
    })

    it('is null while the address field is empty', () => {
        expect(toSiteInput({ mode: 'url', origin: '   ' })).toBeNull()
    })

    it('is null while no export file is chosen', () => {
        expect(toSiteInput({ mode: 'wxr', xml: null, name: '' })).toBeNull()
    })

    it('takes the export as it was read', () => {
        expect(toSiteInput({ mode: 'wxr', xml: '<rss/>', name: 'hogwarts.xml' })).toEqual({
            kind: 'wxr',
            xml: '<rss/>',
        })
    })
})
