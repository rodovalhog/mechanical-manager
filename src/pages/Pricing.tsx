import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Check, Loader2, Crown, Sparkles, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'

const plans = [
    {
        id: 'monthly',
        name: 'Mensal',
        price: 129.00,
        priceDisplay: 'R$ 129,00',
        period: '/mês',
        description: 'Perfeito para começar',
        icon: Zap,
        features: [
            'Acesso completo ao sistema',
            'Ordens de serviço ilimitadas',
            'Clientes e veículos ilimitados',
            'Integração WhatsApp',
            'Suporte por email',
        ],
        highlight: false,
    },
    {
        id: 'annual',
        name: 'Anual',
        price: 1190.00,
        priceDisplay: 'R$ 1.190,00',
        period: '/ano',
        description: 'Economia de 23%',
        icon: Sparkles,
        features: [
            'Tudo do plano mensal',
            '3 meses grátis',
            'Suporte prioritário',
            'Backups automáticos',
            'Relatórios avançados',
        ],
        highlight: true,
        badge: 'Mais Popular',
    },
    {
        id: 'lifetime',
        name: 'Vitalício',
        price: 3000.00,
        priceDisplay: 'R$ 3.000,00',
        period: 'único',
        description: 'Pague uma vez, use para sempre',
        icon: Crown,
        features: [
            'Tudo do plano anual',
            'Licença permanente',
            'Atualizações vitalícias',
            'Suporte VIP',
            'Instalação em múltiplos PCs',
        ],
        highlight: false,
    },
]

export default function Pricing() {
    const navigate = useNavigate()
    const { user, subscription } = useAuth()
    const [selectedPlan, setSelectedPlan] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(false)

    const handleSelectPlan = async (planId: string) => {
        setSelectedPlan(planId)
        setIsLoading(true)

        try {
            // Get the price ID from environment variables
            let priceId: string | undefined
            switch (planId) {
                case 'monthly':
                    priceId = import.meta.env.VITE_STRIPE_PRICE_MONTHLY
                    break
                case 'annual':
                    priceId = import.meta.env.VITE_STRIPE_PRICE_ANNUAL
                    break
                case 'lifetime':
                    priceId = import.meta.env.VITE_STRIPE_PRICE_LIFETIME
                    break
            }

            if (!priceId) {
                throw new Error('Price ID not configured')
            }

            // Call the Electron main process to create a checkout session
            const result = await window.db.stripe.createCheckout({
                priceId,
                userId: user?.id,
                email: user?.email,
                planType: planId,
            })

            if (!result.success) {
                throw new Error(result.error || 'Erro ao criar checkout')
            }

            // Checkout was opened in external browser by the handler
            // Just show a message to the user
            alert('O checkout foi aberto no seu navegador. Complete o pagamento por lá!')
        } catch (error) {
            console.error('Error creating checkout:', error)
            alert('Erro ao processar pagamento. Tente novamente.')
        } finally {
            setIsLoading(false)
            setSelectedPlan(null)
        }
    }

    const isCurrentPlan = (planId: string) => {
        return subscription?.plan_type === planId && subscription?.status === 'active'
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-12 px-4">
            <div className="max-w-6xl mx-auto">
                {/* Header */}
                <div className="text-center mb-12">
                    <h1 className="text-4xl font-bold tracking-tight mb-4">
                        Escolha seu plano
                    </h1>
                    <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                        Desbloqueie todo o potencial do Mechanic Manager para sua oficina.
                        Todos os planos incluem acesso completo a todas as funcionalidades.
                    </p>
                </div>

                {/* Plans Grid */}
                <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
                    {plans.map((plan) => (
                        <Card
                            key={plan.id}
                            className={cn(
                                'relative flex flex-col transition-all duration-200',
                                plan.highlight
                                    ? 'border-blue-500 border-2 shadow-xl scale-105'
                                    : 'hover:shadow-lg hover:border-blue-200'
                            )}
                        >
                            {plan.badge && (
                                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                                    <span className="bg-blue-600 text-white text-xs font-semibold px-3 py-1 rounded-full">
                                        {plan.badge}
                                    </span>
                                </div>
                            )}
                            <CardHeader className="text-center pb-2">
                                <div className={cn(
                                    'mx-auto w-12 h-12 rounded-xl flex items-center justify-center mb-3',
                                    plan.highlight ? 'bg-blue-100' : 'bg-slate-100'
                                )}>
                                    <plan.icon className={cn(
                                        'h-6 w-6',
                                        plan.highlight ? 'text-blue-600' : 'text-slate-600'
                                    )} />
                                </div>
                                <CardTitle className="text-xl">{plan.name}</CardTitle>
                                <CardDescription>{plan.description}</CardDescription>
                            </CardHeader>
                            <CardContent className="flex-1">
                                <div className="text-center mb-6">
                                    <span className="text-4xl font-bold">{plan.priceDisplay}</span>
                                    <span className="text-muted-foreground">{plan.period}</span>
                                </div>
                                <ul className="space-y-3">
                                    {plan.features.map((feature, index) => (
                                        <li key={index} className="flex items-start gap-2">
                                            <Check className="h-5 w-5 text-green-500 shrink-0 mt-0.5" />
                                            <span className="text-sm">{feature}</span>
                                        </li>
                                    ))}
                                </ul>
                            </CardContent>
                            <CardFooter>
                                {isCurrentPlan(plan.id) ? (
                                    <Button className="w-full" variant="outline" disabled>
                                        Plano Atual
                                    </Button>
                                ) : (
                                    <Button
                                        className={cn(
                                            'w-full',
                                            plan.highlight ? 'bg-blue-600 hover:bg-blue-700' : ''
                                        )}
                                        onClick={() => handleSelectPlan(plan.id)}
                                        disabled={isLoading}
                                    >
                                        {isLoading && selectedPlan === plan.id ? (
                                            <>
                                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                                Processando...
                                            </>
                                        ) : (
                                            'Assinar Agora'
                                        )}
                                    </Button>
                                )}
                            </CardFooter>
                        </Card>
                    ))}
                </div>

                {/* Footer */}
                <div className="text-center mt-12">
                    <p className="text-sm text-muted-foreground">
                        Pagamento seguro processado pelo Stripe. Cancele quando quiser.
                    </p>
                    <Button variant="link" onClick={() => navigate(-1)} className="mt-4">
                        ← Voltar
                    </Button>
                </div>
            </div>
        </div>
    )
}
