import { Link, createFileRoute } from '@tanstack/react-router'
import { Braces, Gauge, GitCompareArrows } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export const Route = createFileRoute('/')({
    component: ToolIndex,
})

type Tool = {
    to: '/compare' | '/audit' | '/prettier'
    icon: LucideIcon
    name: string
    description: string
    // What the reader has to hand, and what they walk away with. The index exists to answer "which
    // of the three", and that question is decided by the input a reader already has.
    takes: string
    gives: string
}

const TOOLS: Tool[] = [
    {
        to: '/compare',
        icon: GitCompareArrows,
        name: 'Compare two sites',
        description:
            'Read two WordPress sites and report what differs, what is broken, and what is exposed.',
        takes: 'Two addresses, or a WordPress export',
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
]

function ToolIndex() {
    return (
        <main className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
            <header>
                <h1 className="text-2xl font-semibold text-ink">sibubuh-tools</h1>
                <p className="mt-1 text-sm text-muted">
                    Two tools that read a WordPress site and report what is worth fixing, and one
                    that formats code in your browser.
                </p>
            </header>

            <div className="grid gap-4 md:grid-cols-3">
                {TOOLS.map((tool) => (
                    <ToolCard key={tool.to} tool={tool} />
                ))}
            </div>
        </main>
    )
}

function ToolCard({ tool }: { tool: Tool }) {
    const Icon = tool.icon
    return (
        <Link
            to={tool.to}
            className="group flex flex-col gap-3 rounded border border-rule bg-card p-4 transition-colors hover:border-ink focus-visible:border-ink"
        >
            <div className="flex items-center gap-2">
                {/* The name is the label; the icon only makes the three cards tellable apart at a
                    glance, so it is hidden from assistive technology rather than described twice. */}
                <Icon
                    aria-hidden="true"
                    size={20}
                    strokeWidth={2}
                    className="shrink-0 text-muted transition-colors group-hover:text-ink"
                />
                <h2 className="text-lg font-semibold text-ink">{tool.name}</h2>
            </div>
            <p className="text-sm text-muted">{tool.description}</p>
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
