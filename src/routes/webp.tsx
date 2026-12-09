import { createFileRoute } from '@tanstack/react-router'
import { WebpConverter } from '../components/WebpConverter'

export const Route = createFileRoute('/webp')({
    component: WebpConverter,
})
