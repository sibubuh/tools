import { createFileRoute } from '@tanstack/react-router'
import { MinifyPlayground } from '../components/MinifyPlayground'

export const Route = createFileRoute('/minify')({
    component: MinifyPlayground,
})
