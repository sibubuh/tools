import { createFileRoute } from '@tanstack/react-router'
import { QrGenerator } from '../components/QrGenerator'

export const Route = createFileRoute('/qr')({
    component: QrGenerator,
})
