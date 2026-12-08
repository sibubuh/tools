import {
    HeadContent,
    Link,
    Outlet,
    Scripts,
    createRootRoute,
    useRouterState,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'
import appCss from '../styles.css?url'

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: 'utf-8' },
            { name: 'viewport', content: 'width=device-width, initial-scale=1' },
            { title: 'sibubuh Toolkit' },
        ],
        links: [{ rel: 'stylesheet', href: appCss }],
    }),
    shellComponent: RootDocument,
    component: () => <Outlet />,
})

function RootDocument({ children }: { children: ReactNode }) {
    return (
        <html lang="en">
            <head>
                <HeadContent />
            </head>
            <body className="min-h-screen bg-page text-ink">
                <HomeBar />
                {children}
                <Scripts />
            </body>
        </html>
    )
}

function HomeBar() {
    const pathname = useRouterState({ select: (state) => state.location.pathname })
    // The homepage does not link to itself; every other route gets the bar, including a route's
    // pendingComponent and its error screens, since they all render through this one shell.
    if (pathname === '/') return null

    return (
        <div className="border-b border-rule px-6 py-2">
            <Link
                to="/"
                className="rounded text-sm text-muted transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
                {/* Decorative: the link's accessible name is the destination it names, not the glyph. */}
                <span aria-hidden="true">{'← '}</span>
                Daily Toolkit
            </Link>
        </div>
    )
}
