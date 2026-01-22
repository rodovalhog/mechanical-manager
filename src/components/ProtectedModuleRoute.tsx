import { Navigate, Outlet } from 'react-router-dom'
import { useFeatureFlags } from '@/contexts/FeatureFlagContext'
import { Loader2 } from 'lucide-react'

interface ProtectedModuleRouteProps {
    module: string
    redirectTo?: string
    children?: React.ReactNode
}

export function ProtectedModuleRoute({ module, redirectTo = '/', children }: ProtectedModuleRouteProps) {
    const { isModuleEnabled, loading } = useFeatureFlags()

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        )
    }

    if (!isModuleEnabled(module)) {
        return <Navigate to={redirectTo} replace />
    }

    return children ? <>{children}</> : <Outlet />
}
