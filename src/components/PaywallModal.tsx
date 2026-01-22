import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Lock, Wrench, ArrowRight } from 'lucide-react'

interface PaywallModalProps {
    isOpen: boolean
    onClose?: () => void
}

export function PaywallModal({ isOpen, onClose }: PaywallModalProps) {
    const navigate = useNavigate()

    if (!isOpen) return null

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <Card className="w-full max-w-md mx-4 shadow-2xl">
                <CardHeader className="text-center">
                    <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                        <Lock className="h-8 w-8 text-red-600" />
                    </div>
                    <CardTitle className="text-2xl">Período de teste expirado</CardTitle>
                    <CardDescription className="text-base">
                        Seu período de teste de 14 dias chegou ao fim
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                        <div className="flex items-center gap-2 text-slate-700">
                            <Wrench className="h-5 w-5" />
                            <span className="font-medium">Continue usando o Mechanic Manager</span>
                        </div>
                        <ul className="text-sm text-slate-600 ml-7 space-y-1">
                            <li>• Ordens de serviço ilimitadas</li>
                            <li>• Clientes e veículos ilimitados</li>
                            <li>• Integração com WhatsApp</li>
                            <li>• Suporte técnico</li>
                        </ul>
                    </div>
                    <div className="text-center">
                        <p className="text-sm text-muted-foreground">
                            A partir de <span className="font-semibold text-foreground">R$ 129,00/mês</span>
                        </p>
                    </div>
                </CardContent>
                <CardFooter className="flex flex-col gap-3">
                    <Button
                        className="w-full bg-blue-600 hover:bg-blue-700"
                        onClick={() => navigate('/pricing')}
                    >
                        Ver planos disponíveis
                        <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                    {onClose && (
                        <Button variant="ghost" className="w-full" onClick={onClose}>
                            Sair do aplicativo
                        </Button>
                    )}
                </CardFooter>
            </Card>
        </div>
    )
}
