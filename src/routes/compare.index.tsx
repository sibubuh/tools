import { createFileRoute } from '@tanstack/react-router'
import { ScanForm } from '../components/ScanForm'

export const Route = createFileRoute('/compare/')({
    component: ScanForm,
})
