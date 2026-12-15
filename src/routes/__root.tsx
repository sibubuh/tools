import { HeadContent, Link, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { SiteFooter } from '../components/SiteFooter'
import { ThemeToggle } from '../components/ThemeToggle'
import iconUrl from '../icon.webp?url'
import appCss from '../styles.css?url'

// Runs before first paint through the route's own head().scripts, so a reader who picked a theme
// never sees the system's theme flash before React hydrates and flips it. Idempotent (reading
// localStorage and assigning colorScheme already is), since TanStack re-appends a head script on
// the client and dedupes by exact text — running this twice must do nothing new.
const THEME_SCRIPT =
    "try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark'){document.documentElement.classList.add('theme-'+t)}}catch(e){}"

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: 'utf-8' },
            { name: 'viewport', content: 'width=device-width, initial-scale=1' },
            { title: 'sibubuh Toolkit' },
        ],
        links: [
            { rel: 'stylesheet', href: appCss },
            // `type` saves a browser that cannot decode WebP from fetching the file to find out.
            { rel: 'icon', type: 'image/webp', href: iconUrl },
        ],
        scripts: [{ children: THEME_SCRIPT }],
    }),
    shellComponent: RootDocument,
    component: () => <Outlet />,
})

function RootDocument({ children }: { children: ReactNode }) {
    return (
        // The theme script above puts a theme class on this element before React hydrates, and the
        // server cannot know what a reader stored, so the two deliberately disagree on exactly one
        // attribute. Without this, React reports a hydration mismatch on every page load that has a
        // remembered theme. It suppresses this element's own attributes only, nothing inside it.
        <html lang="en" suppressHydrationWarning>
            <head>
                <HeadContent />
            </head>
            <body className="flex min-h-screen flex-col bg-page text-ink">
                <SiteNav />
                <main className="flex-1">{children}</main>
                <SiteFooter />
                <Scripts />
            </body>
        </html>
    )
}

// bubuh.id's own nav, adapted: sticky rather than fixed (bubuh.id's fixed bar relies on an
// entrance animation and a body padding offset this project has no motion library for), and shown
// on every route — including `/` — so it, and the "home" it links to, are the first focusable
// things on every page, pending and error screens included.
function SiteNav() {
    return (
        <nav className="sticky top-0 z-50 border-b border-rule bg-page/85 backdrop-blur-md">
            <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
                <Link
                    to="/"
                    aria-label="sibubuh Toolkit — home"
                    className="rounded font-sans text-xl font-semibold tracking-tight text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                    SIBUBUH <span className="text-primary">Toolkit.</span>
                </Link>
                <ThemeToggle />
            </div>
        </nav>
    )
}
