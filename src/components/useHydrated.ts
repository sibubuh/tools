import { useEffect, useState } from 'react'

/**
 * False while the page is still the server's HTML, true once React has taken it over.
 *
 * A form here carries no `action` and no `method`, and none of its fields carry a `name`: every
 * value lives in React state and leaves through a server function. That makes the browser's own
 * submit a trap rather than a fallback — pressing the button before React has attached its handler
 * navigates to the same path with an empty query string, which throws away everything typed and
 * looks to the reader like the form refusing to run. A submit control gated on this cannot be
 * pressed until the handler behind it exists.
 *
 * @since 0.2.0
 */
export function useHydrated(): boolean {
    const [hydrated, setHydrated] = useState(false)
    useEffect(() => setHydrated(true), [])
    return hydrated
}
