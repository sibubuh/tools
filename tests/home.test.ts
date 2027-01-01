import { describe, expect, it } from 'vitest'
import { Route, TOOLS, filterTools } from '../src/routes/index'
import { Route as CompareIndexRoute } from '../src/routes/compare.index'
import { Route as CompareScanIdRoute } from '../src/routes/compare.$scanId'
import { Route as AuditIndexRoute } from '../src/routes/audit.index'
import { Route as AuditIdRoute } from '../src/routes/audit.$auditId'
import { Route as PrettierRoute } from '../src/routes/prettier'
import { Route as MinifyRoute } from '../src/routes/minify'
import { Route as WebpRoute } from '../src/routes/webp'
import { Route as QrRoute } from '../src/routes/qr'

describe('home route', () => {
    it('declares a component for the index route', () => {
        expect(Route.options.component).toBeDefined()
    })
})

describe('compare routes', () => {
    it('declares a component for the compare form route', () => {
        expect(CompareIndexRoute.options.component).toBeDefined()
    })

    it('declares a component for the compare result route', () => {
        expect(CompareScanIdRoute.options.component).toBeDefined()
    })
})

describe('audit routes', () => {
    it('declares a component for the audit form route', () => {
        expect(AuditIndexRoute.options.component).toBeDefined()
    })

    it('declares a component for the audit result route', () => {
        expect(AuditIdRoute.options.component).toBeDefined()
    })
})

describe('prettier route', () => {
    it('declares a component for the prettier playground route', () => {
        expect(PrettierRoute.options.component).toBeDefined()
    })
})

describe('minify route', () => {
    it('declares a component for the minifier route', () => {
        expect(MinifyRoute.options.component).toBeDefined()
    })
})

describe('webp route', () => {
    it('declares a component for the webp converter route', () => {
        expect(WebpRoute.options.component).toBeDefined()
    })
})

describe('qr route', () => {
    it('declares a component for the qr generator route', () => {
        expect(QrRoute.options.component).toBeDefined()
    })
})

describe('filterTools', () => {
    it('matches a tool by its name', () => {
        expect(filterTools(TOOLS, 'minif').map((tool) => tool.to)).toEqual(['/minify'])
    })

    it('matches a tool only through its takes or gives summary', () => {
        expect(filterTools(TOOLS, 'WXR').map((tool) => tool.to)).toEqual(['/compare'])
        expect(filterTools(TOOLS, 'letter grade').map((tool) => tool.to)).toEqual(['/audit'])
        expect(filterTools(TOOLS, 'one per line').map((tool) => tool.to)).toEqual(['/qr'])
    })

    it('matches case-insensitively', () => {
        expect(filterTools(TOOLS, 'MINIFY')).toEqual(filterTools(TOOLS, 'minify'))
    })

    it('returns every tool for a whitespace-only query', () => {
        expect(filterTools(TOOLS, '   ')).toEqual(TOOLS)
    })

    it('returns nothing for a query matching no tool', () => {
        expect(filterTools(TOOLS, 'horcrux')).toEqual([])
    })
})
