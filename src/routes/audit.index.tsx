import { createFileRoute } from '@tanstack/react-router'
import { AuditForm } from '../components/AuditForm'

export const Route = createFileRoute('/audit/')({
    component: AuditForm,
})
