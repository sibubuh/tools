import { describe, expectTypeOf, it } from 'vitest'
import type { Finding, LiveSnapshot, SiteSnapshot, WxrSnapshot } from '../src/lib/types'

describe('domain types', () => {
    it('keeps the Finding shape from typescript.md', () => {
        expectTypeOf<Finding>().toEqualTypeOf<{
            id: string
            category: 'content' | 'url' | 'typo' | 'seo' | 'security'
            severity: 'critical' | 'warning' | 'info'
            site: 'a' | 'b' | 'both'
            pageUrl?: string
            title: string
            detail: string
            suggestion: string
        }>()
    })

    it('makes a WXR snapshot a variant with no security report or head metadata', () => {
        expectTypeOf<WxrSnapshot>().not.toHaveProperty('security')
        expectTypeOf<WxrSnapshot['pages'][number]>().not.toHaveProperty('head')
        expectTypeOf<LiveSnapshot>().toHaveProperty('security')
    })

    it('narrows a SiteSnapshot on its kind', () => {
        expectTypeOf<SiteSnapshot>().toEqualTypeOf<LiveSnapshot | WxrSnapshot>()
    })
})
