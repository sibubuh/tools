import { createFileRoute } from '@tanstack/react-router'
import { SpeedForm } from '../components/SpeedForm'

export const Route = createFileRoute('/speed/')({
    component: SpeedForm,
})
