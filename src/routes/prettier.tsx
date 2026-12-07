import { createFileRoute } from '@tanstack/react-router'
import { PrettierPlayground } from '../components/PrettierPlayground'

export const Route = createFileRoute('/prettier')({
    component: PrettierPlayground,
})
