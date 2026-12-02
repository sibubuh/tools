import { describe, expect, it } from 'vitest'
import { Route } from '../src/routes/index'
import { Route as CompareIndexRoute } from '../src/routes/compare.index'
import { Route as CompareScanIdRoute } from '../src/routes/compare.$scanId'
import { Route as SpeedIndexRoute } from '../src/routes/speed.index'
import { Route as SpeedCheckIdRoute } from '../src/routes/speed.$checkId'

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

describe('speed routes', () => {
    it('declares a component for the speed form route', () => {
        expect(SpeedIndexRoute.options.component).toBeDefined()
    })

    it('declares a component for the speed result route', () => {
        expect(SpeedCheckIdRoute.options.component).toBeDefined()
    })
})
