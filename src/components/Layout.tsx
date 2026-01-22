import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { LayoutDashboard, Users, Car, Wrench, MessageSquare, Settings, WifiOff, Loader2, Calendar, Tag, Package, HelpCircle, MessageCircle, Megaphone, LogOut, DollarSign, Truck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { FeatureFlagProvider, useFeatureFlags } from '@/contexts/FeatureFlagContext'
import { useAuth } from '@/contexts/AuthContext'
import { TrialBanner } from '@/components/TrialBanner'
import { PaywallModal } from '@/components/PaywallModal'

const sidebarItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/', key: 'dashboard' },
    { icon: DollarSign, label: 'Financeiro', path: '/financial', key: 'financial' },
    { icon: Wrench, label: 'Ordens de Serviço', path: '/work-orders', key: 'work-orders' },
    { icon: Users, label: 'Clientes', path: '/clients', key: 'clients' },
    { icon: Car, label: 'Veículos', path: '/vehicles', key: 'vehicles' },
    { icon: Tag, label: 'Serviços', path: '/services', key: 'services' },
    { icon: Package, label: 'Produtos', path: '/products', key: 'products' },
    { icon: Truck, label: 'Fornecedores', path: '/suppliers', key: 'suppliers' },
    { icon: Megaphone, label: 'Marketing', path: '/marketing', key: 'marketing' },
    { icon: MessageSquare, label: 'WhatsApp', path: '/whatsapp', key: 'whatsapp' },
    { icon: Calendar, label: 'Mensagens Agendadas', path: '/scheduled-messages', key: 'scheduled-messages' },
    { icon: MessageCircle, label: 'Config. Mensagens', path: '/message-settings', key: 'message-settings' },
    { icon: Settings, label: 'Configurações', path: '/settings', key: 'settings' },
    { icon: HelpCircle, label: 'Suporte', path: '/support', key: 'support' },
]

function LayoutContent() {
    const location = useLocation()
    const navigate = useNavigate()
    const { isModuleEnabled, loading } = useFeatureFlags()
    const { hasValidLicense, signOut, user, trialDaysRemaining, subscription, isLoading: authLoading } = useAuth()
    const [whatsappStatus, setWhatsappStatus] = useState<'loading' | 'connected' | 'disconnected'>('loading')
    const [showBanner, setShowBanner] = useState(false)

    const enabledItems = sidebarItems.filter(item => isModuleEnabled(item.key))

    // Auto-connect WhatsApp on startup
    useEffect(() => {
        let mounted = true

        const initWhatsApp = async () => {
            try {
                // Check current status first
                const status = await window.db.whatsapp.status()

                if (!mounted) return

                if (status.isConnected) {
                    setWhatsappStatus('connected')
                    setShowBanner(false)
                } else {
                    // Try to initialize (will restore session if exists)
                    setWhatsappStatus('loading')
                    const result = await window.db.whatsapp.init()

                    if (!mounted) return

                    // Check status again after init
                    const newStatus = await window.db.whatsapp.status()

                    if (newStatus.isConnected) {
                        setWhatsappStatus('connected')
                        setShowBanner(false)
                    } else if (newStatus.qrCode) {
                        // QR Code is showing - user needs to scan
                        setWhatsappStatus('disconnected')
                        setShowBanner(true)
                    } else if (!result.success) {
                        setWhatsappStatus('disconnected')
                        setShowBanner(true)
                    }
                }
            } catch (error) {
                console.error('Error checking WhatsApp status:', error)
                if (mounted) {
                    setWhatsappStatus('disconnected')
                    setShowBanner(true)
                }
            }
        }

        // Listen for WhatsApp events
        window.ipcRenderer.on('whatsapp:connected', () => {
            setWhatsappStatus('connected')
            setShowBanner(false)
        })

        window.ipcRenderer.on('whatsapp:disconnected', () => {
            setWhatsappStatus('disconnected')
            setShowBanner(true)
        })

        window.ipcRenderer.on('whatsapp:qr', () => {
            setWhatsappStatus('disconnected')
            setShowBanner(true)
        })

        // Handle connection failure (timeout or error) - just show banner, no retry
        window.ipcRenderer.on('whatsapp:connection-failed', () => {
            setWhatsappStatus('disconnected')
            setShowBanner(true)
        })

        if (isModuleEnabled('whatsapp')) {
            initWhatsApp()
        }

        return () => {
            mounted = false
            window.ipcRenderer.removeAllListeners('whatsapp:connected')
            window.ipcRenderer.removeAllListeners('whatsapp:disconnected')
            window.ipcRenderer.removeAllListeners('whatsapp:qr')
            window.ipcRenderer.removeAllListeners('whatsapp:connection-failed')
        }
    }, [isModuleEnabled])

    return (
        <div className="flex h-screen bg-background text-foreground">
            {/* Sidebar */}
            <aside className="w-64 border-r bg-muted/40 flex flex-col">
                <div className="p-6">
                    <h1 className="text-xl font-bold tracking-tight">Mechanic Manager</h1>
                </div>
                <nav className="flex-1 px-4 space-y-2">
                    {loading ? (
                        <div className="flex justify-center p-4">
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                        </div>
                    ) : (
                        enabledItems.map((item) => (
                            <Link
                                key={item.path}
                                to={item.path}
                                className={cn(
                                    "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                                    location.pathname === item.path
                                        ? "bg-primary text-primary-foreground"
                                        : "hover:bg-muted text-muted-foreground hover:text-foreground"
                                )}
                            >
                                <item.icon className="h-4 w-4" />
                                {item.label}
                                {/* WhatsApp status indicator */}
                                {item.path === '/whatsapp' && (
                                    <span className="ml-auto">
                                        {whatsappStatus === 'loading' && (
                                            <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                                        )}
                                        {whatsappStatus === 'connected' && (
                                            <span className="h-2 w-2 rounded-full bg-green-500 inline-block" />
                                        )}
                                        {whatsappStatus === 'disconnected' && (
                                            <span className="h-2 w-2 rounded-full bg-red-500 inline-block" />
                                        )}
                                    </span>
                                )}
                            </Link>
                        ))
                    )}
                </nav>
                {/* Trial indicator - show if trial or no subscription */}
                {(subscription?.plan_type === 'trial' || !subscription) && (
                    <div className="mx-3 mb-2 p-3 rounded-lg bg-amber-50 border border-amber-200"
                        onClick={() => console.log('Subscription state:', subscription, 'Days:', trialDaysRemaining)}>
                        <div className="flex items-center gap-2 text-amber-700">
                            <span className="text-lg">⏳</span>
                            <div className="flex-1">
                                <p className="text-xs font-medium">Período de Teste</p>
                                <p className="text-[10px] text-amber-600">
                                    {trialDaysRemaining || 14} {(trialDaysRemaining || 14) === 1 ? 'dia restante' : 'dias restantes'}
                                </p>
                                <p className="text-[10px] text-amber-500">
                                    Expira em {subscription?.trial_ends_at
                                        ? new Date(subscription.trial_ends_at).toLocaleDateString('pt-BR')
                                        : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toLocaleDateString('pt-BR')
                                    }
                                </p>
                            </div>
                        </div>
                        <Button
                            size="sm"
                            className="w-full mt-2 h-7 text-xs bg-amber-600 hover:bg-amber-700"
                            onClick={() => navigate('/pricing')}
                        >
                            Assinar Agora
                        </Button>
                    </div>
                )}
                {/* User info and logout */}
                <div className="p-4 border-t">
                    {user && (
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs text-muted-foreground truncate max-w-[150px]" title={user.email || ''}>
                                {user.email}
                            </span>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={async () => {
                                    try {
                                        await signOut()
                                    } catch (e) {
                                        console.error('SignOut error:', e)
                                    }
                                    // Always navigate to login, even if signOut fails
                                    window.location.href = '/login'
                                }}
                                title="Sair"
                            >
                                <LogOut className="h-3 w-3" />
                            </Button>
                        </div>
                    )}
                    <div className="text-xs text-muted-foreground flex flex-col gap-1">
                        <span>v1.0.0</span>
                        <span className="opacity-75">Desenvolvido por NexDoor</span>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Trial Banner */}
                <TrialBanner />

                {/* WhatsApp Connection Banner */}
                {showBanner && whatsappStatus === 'disconnected' && location.pathname !== '/whatsapp' && isModuleEnabled('whatsapp') && (
                    <div className="bg-yellow-50 border-b border-yellow-200 px-4 py-2 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-yellow-800 text-sm">
                            <WifiOff className="h-4 w-4" />
                            <span>WhatsApp não está conectado</span>
                        </div>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => {
                                setShowBanner(false)
                                navigate('/whatsapp')
                            }}
                        >
                            Conectar agora
                        </Button>
                    </div>
                )}

                <main className="flex-1 overflow-auto p-8">
                    <Outlet />
                </main>

                {/* Paywall Modal when license is invalid (only show after auth is loaded) */}
                <PaywallModal isOpen={!hasValidLicense && !authLoading} />
            </div>
        </div>
    )
}

export function Layout() {
    return (
        <FeatureFlagProvider>
            <LayoutContent />
        </FeatureFlagProvider>
    )
}
