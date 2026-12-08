import { Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'

type Theme = 'light' | 'dark'

/**
 * The reader's theme override. Every colour token in `src/styles.css` is a `light-dark()` pair, so
 * putting `theme-light` or `theme-dark` on `<html>` is the whole mechanism — no second token set.
 * The class matters: the release build rewrites those pairs into variables only a rule in the
 * stylesheet can switch, so an inline `color-scheme` style moves nothing. `localStorage.theme`
 * remembers the choice; its absence means "follow the system".
 * @since 0.2.0
 */
export function ThemeToggle() {
    // null until the mount effect resolves it: the server can read neither localStorage nor
    // prefers-color-scheme, so rendering a concrete icon on first paint would mismatch hydration.
    const [theme, setTheme] = useState<Theme | null>(null)

    useEffect(() => {
        setTheme(currentTheme())
    }, [])

    function toggle() {
        const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark'
        try {
            localStorage.setItem('theme', next)
        } catch {
            // Storage disabled: the toggle still flips the page for this visit.
        }
        applyTheme(next)
        setTheme(next)
    }

    const label =
        theme === null
            ? 'Switch colour theme'
            : theme === 'dark'
              ? 'Switch to light mode'
              : 'Switch to dark mode'

    return (
        <button
            type="button"
            onClick={toggle}
            aria-label={label}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-rule bg-card text-ink transition-colors hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
            {theme === 'dark' ? (
                <Sun aria-hidden="true" size={16} strokeWidth={2} />
            ) : theme === 'light' ? (
                <Moon aria-hidden="true" size={16} strokeWidth={2} />
            ) : null}
        </button>
    )
}

function applyTheme(theme: Theme) {
    const root = document.documentElement
    root.classList.toggle('theme-dark', theme === 'dark')
    root.classList.toggle('theme-light', theme === 'light')
}

function currentTheme(): Theme {
    try {
        const stored = localStorage.getItem('theme')
        if (stored === 'light' || stored === 'dark') return stored
    } catch {
        // Storage disabled: fall through to the system preference.
    }
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}
