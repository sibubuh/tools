import { Link, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
    component: ToolIndex,
})

function ToolIndex() {
    return (
        <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
            <header>
                <h1 className="text-2xl font-semibold text-ink">sibubuh-tools</h1>
                <p className="mt-1 text-sm text-muted">
                    Read what a WordPress site publishes and report what is worth fixing.
                </p>
            </header>

            <Link
                to="/compare"
                className="flex flex-col gap-1 rounded border border-rule bg-card p-4"
            >
                <h2 className="text-lg font-semibold text-ink">Compare two sites</h2>
                <p className="text-sm text-muted">
                    Read two WordPress sites and report what differs, what is broken, and what is
                    exposed.
                </p>
            </Link>

            {/* The /speed route lands in phase 7; this card becomes a <Link> then. */}
            <div className="flex flex-col gap-1 rounded border border-rule bg-card p-4 opacity-50">
                <h2 className="text-lg font-semibold text-ink">Check one page's delivery</h2>
                <p className="text-sm text-muted">
                    Measure what one page sends and how it is delivered, and score it.
                </p>
                <p className="text-sm text-muted">Not built yet</p>
            </div>
        </main>
    )
}
