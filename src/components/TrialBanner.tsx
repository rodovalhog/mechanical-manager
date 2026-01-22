import { useAuth } from '@/contexts/AuthContext'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Clock, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'

export function TrialBanner() {
    const { subscription, trialDaysRemaining, hasValidLicense } = useAuth()
    const navigate = useNavigate()

    // Don't show banner if not on trial or if has paid subscription
    if (!subscription || subscription.plan_type !== 'trial' || !hasValidLicense) {
        return null
    }

    const isUrgent = trialDaysRemaining <= 3

    return (
        <div
            className={cn(
                'px-4 py-2 flex items-center justify-between text-sm',
                isUrgent
                    ? 'bg-red-50 border-b border-red-200'
                    : 'bg-blue-50 border-b border-blue-200'
            )}
        >
            <div className={cn(
                'flex items-center gap-2',
                isUrgent ? 'text-red-700' : 'text-blue-700'
            )}>
                {isUrgent ? (
                    <AlertTriangle className="h-4 w-4" />
                ) : (
                    <Clock className="h-4 w-4" />
                )}
                <span>
                    {trialDaysRemaining === 1
                        ? 'Último dia do seu período de teste!'
                        : trialDaysRemaining === 0
                            ? 'Seu período de teste expira hoje!'
                            : `${trialDaysRemaining} dias restantes no período de teste`}
                </span>
            </div>
            <Button
                size="sm"
                variant={isUrgent ? 'destructive' : 'default'}
                className="h-7 text-xs"
                onClick={() => navigate('/pricing')}
            >
                Assinar agora
            </Button>
        </div>
    )
}
