import { Link, createFileRoute } from '@tanstack/react-router'
import { Braces, Gauge, GitCompareArrows, ImageDown, Minimize2, QrCode, Search } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'

export const Route = createFileRoute('/')({
    component: ToolIndex,
})

type Tool = {
    to: '/compare' | '/audit' | '/prettier' | '/minify' | '/webp' | '/qr'
    icon: LucideIcon
    name: string
    description: string
    // What the reader has to hand, and what they walk away with. The index exists to answer "which
    // one", and that question is decided by the input a reader already has — the same four fields
    // the search field reads.
    takes: string
    gives: string
}

/**
 * The tools the index lists and searches. Exported so `filterTools`'s tests read real data instead
 * of a duplicate fixture.
 * @since 0.2.0
 */
export const TOOLS: Tool[] = [
    {
        to: '/compare',
        icon: GitCompareArrows,
        name: 'Compare two sites',
        description:
            'Read two WordPress sites and report what differs, what is broken, and what is exposed.',
        takes: 'Two addresses, or a WordPress export (WXR)',
        gives: 'Findings in five categories',
    },
    {
        to: '/audit',
        icon: Gauge,
        name: 'Site audit',
        description:
            'Read one page and score it across six categories: security, performance, SEO, DNS lookup, SSL, and domain expiration.',
        takes: 'One page address',
        gives: 'A score out of 100 with a letter grade',
    },
    {
        to: '/prettier',
        icon: Braces,
        name: 'Prettier playground',
        description:
            "Paste source, pick a language, and tune Prettier's options. Formats entirely in your browser.",
        takes: 'Pasted source, in sixteen languages',
        gives: 'Formatted source, and a link that carries it',
    },
    {
        to: '/minify',
        icon: Minimize2,
        name: 'Minifier',
        description:
            'Paste CSS or JavaScript and squeeze it, with the bytes you saved counted raw and gzipped. Runs entirely in your browser.',
        takes: 'Pasted CSS or JavaScript',
        gives: 'Minified source, and the bytes it saved',
    },
    {
        to: '/webp',
        icon: ImageDown,
        name: 'WebP converter',
        description:
            'Converts images to WebP and shows what each one saved. Runs entirely in your browser.',
        takes: 'PNG, JPEG, GIF, BMP, or AVIF files',
        gives: 'WebP files, and the bytes you saved',
    },
    {
        to: '/qr',
        icon: QrCode,
        name: 'QR code generator',
        description:
            'Turns a list of addresses or lines of text into a QR code each. Runs entirely in your browser.',
        takes: 'Any text or address, one per line',
        gives: 'A QR code per line, as SVG or PNG',
    },
]

/**
 * The tools whose name, description, takes, or gives contains `query`, case-insensitively. A blank
 * or whitespace-only query returns every tool unchanged.
 * @since 0.2.0
 */
export function filterTools(tools: Tool[], query: string): Tool[] {
    const needle = query.trim().toLowerCase()
    if (needle === '') return tools
    return tools.filter((tool) =>
        [tool.name, tool.description, tool.takes, tool.gives].some((field) =>
            field.toLowerCase().includes(needle),
        ),
    )
}

function ToolIndex() {
    const [query, setQuery] = useState('')
    const filtered = filterTools(TOOLS, query)

    return (
        <div className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
            <header className="flex flex-col gap-2">
                <h1 className="text-display text-4xl text-ink sm:text-5xl">Daily Toolkit</h1>
                <p className="text-body text-muted">
                    a few tools to help my daily work with WordPress, Prettier, and web development
                    in general.
                </p>
            </header>

            {/* The <search> landmark, not a `role="search"` form: Biome's a11y rule asks for the
                native element now that one exists. */}
            <search>
                <form onSubmit={(event) => event.preventDefault()} className="flex flex-col gap-2">
                    <div className="relative">
                        <Search
                            aria-hidden="true"
                            size={16}
                            strokeWidth={2}
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                        />
                        <input
                            type="search"
                            aria-label="Search tools"
                            placeholder="Search tools…"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            className="w-full rounded-lg border border-rule bg-card py-2 pl-9 pr-3 text-sm text-ink"
                        />
                    </div>
                    <p aria-live="polite" className="text-sm text-muted">
                        Showing {filtered.length} of {TOOLS.length} tools
                    </p>
                </form>
            </search>

            {filtered.length === 0 ? (
                <p className="text-sm text-muted">
                    No tools match “{query.trim()}”.{' '}
                    <button
                        type="button"
                        onClick={() => setQuery('')}
                        className="text-ink underline"
                    >
                        Clear the search
                    </button>
                </p>
            ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {filtered.map((tool) => (
                        <ToolCard key={tool.to} tool={tool} />
                    ))}
                </div>
            )}
        </div>
    )
}

function ToolCard({ tool }: { tool: Tool }) {
    const Icon = tool.icon
    return (
        <Link
            to={tool.to}
            className="group flex h-full flex-col gap-3 overflow-hidden rounded-xl border border-rule bg-card p-4 shadow-card transition-colors focus-visible:border-ink"
        >
            <div className="flex items-center gap-2">
                {/* The name is the label; the icon only makes the three cards tellable apart at a
                    glance, so it is hidden from assistive technology rather than described twice. */}
                <Icon
                    aria-hidden="true"
                    size={20}
                    strokeWidth={2}
                    className="shrink-0 text-muted transition-colors group-hover:text-primary"
                />
                {/* bubuh.id's own card behaviour: the title turns text-primary on group-hover. */}
                <h2 className="text-heading text-ink transition-colors group-hover:text-primary">
                    {tool.name}
                </h2>
            </div>
            <p className="text-body text-muted">{tool.description}</p>
            {/* mt-auto: the three summaries line up along one baseline however long the
                descriptions above them run. */}
            <dl className="mt-auto grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-rule border-t pt-3 text-sm">
                <dt className="text-muted">Takes</dt>
                <dd className="text-ink">{tool.takes}</dd>
                <dt className="text-muted">Gives</dt>
                <dd className="text-ink">{tool.gives}</dd>
            </dl>
        </Link>
    )
}
