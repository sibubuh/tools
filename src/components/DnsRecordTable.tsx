import type { DnsField, DnsRecords, MxRecord, SoaRecord } from '../server/dns'

/**
 * The DNS tab's evidence panel: every record type `lookupRecords` read, one row each. A type that
 * answered with zero records reads "None"; a type the resolver could not read at all shows the gap
 * message instead, so a resolver failure is never shown as though the record were absent. TXT and
 * SOA are shown here only — the DNS category's findings never judge them.
 * @since 0.2.0
 */
export function DnsRecordTable({ records }: { records: DnsRecords }) {
    return (
        <table className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">DNS records</caption>
            <thead className="text-label uppercase tracking-wide text-muted">
                <tr>
                    <th scope="col" className="w-24 py-2 font-semibold">
                        Record
                    </th>
                    <th scope="col" className="py-2 font-semibold">
                        Value
                    </th>
                </tr>
            </thead>
            <tbody>
                <Row label="A" field={records.a} render={(value) => value} />
                <Row label="AAAA" field={records.aaaa} render={(value) => value} />
                <Row label="CNAME" field={records.cname} render={(value) => value} />
                <Row label="MX" field={records.mx} render={renderMx} />
                <Row label="NS" field={records.ns} render={(value) => value} />
                <Row label="TXT" field={records.txt} render={(value) => value} />
                <Row label="SOA" field={records.soa} render={renderSoa} />
            </tbody>
        </table>
    )
}

function renderMx(record: MxRecord): string {
    return `${record.priority} ${record.exchange}`
}

function renderSoa(record: SoaRecord): string {
    return `${record.nsname}, serial ${record.serial}`
}

function Row<T>({
    label,
    field,
    render,
}: {
    label: string
    field: DnsField<T>
    render: (value: T) => string
}) {
    return (
        <tr className="border-t border-rule align-top">
            <td className="py-2 pr-2 font-semibold text-ink">{label}</td>
            <td className="break-all py-2 font-mono text-xs text-ink">
                {field.ok ? (
                    field.records.length === 0 ? (
                        <span className="font-sans text-muted">None</span>
                    ) : (
                        field.records.map(render).join(', ')
                    )
                ) : (
                    <span className="font-sans text-muted">Could not be read: {field.gap}</span>
                )}
            </td>
        </tr>
    )
}
