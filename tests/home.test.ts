import { describe, expect, it } from 'vitest'
import { Route } from '../src/routes/index'
import { Route as CompareIndexRoute } from '../src/routes/compare.index'
import { Route as CompareScanIdRoute } from '../src/routes/compare.$scanId'
import { Route as AuditIndexRoute } from '../src/routes/audit.index'
import { Route as AuditIdRoute } from '../src/routes/audit.$auditId'
import { Route as PrettierRoute } from '../src/routes/prettier'
import { Route as MinifyRoute } from '../src/routes/minify'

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
