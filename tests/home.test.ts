import { describe, expect, it } from 'vitest'
import { Route } from '../src/routes/index'

describe('home route', () => {
    it('declares a component for the index route', () => {
        expect(Route.options.component).toBeDefined()
    })
})
