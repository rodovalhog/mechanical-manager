import { useState, useEffect } from 'react'
import { FileText, MessageCircle, DollarSign, RefreshCw } from 'lucide-react'

export default function Dashboard() {
    const [stats, setStats] = useState({
        openOrders: 0,
        messagesSentToday: 0,
        monthlyRevenue: 0,
        pendingOrders: 0
    })
    const [isLoading, setIsLoading] = useState(true)

    const loadData = async () => {
        try {
            const [orders, messages] = await Promise.all([
                window.db.workOrders.findAll(),
                window.db.scheduledMessages.findAll()
            ])

            const now = new Date()
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

            // Open Work Orders (PENDING or IN_PROGRESS)
            const open = orders.filter((o: any) =>
                ['PENDING', 'IN_PROGRESS'].includes(o.status)
            ).length

            // Monthly Revenue (COMPLETED orders in current month)
            const revenue = orders
                .filter((o: any) => {
                    if (o.status !== 'COMPLETED') return false
                    const date = new Date(o.updated_at || o.created_at)
                    return date >= startOfMonth
                })
                .reduce((acc: number, curr: any) => acc + (Number(curr.total_amount) || 0), 0)

            // Messages Sent Today (SENT status and sent_at is today)
            const sentToday = messages.filter((m: any) => {
                if (m.status !== 'SENT' || !m.sent_at) return false
                const sentDate = new Date(m.sent_at)
                return sentDate.getDate() === now.getDate() &&
                    sentDate.getMonth() === now.getMonth() &&
                    sentDate.getFullYear() === now.getFullYear()
            }).length

            setStats({
                openOrders: open,
                messagesSentToday: sentToday,
                monthlyRevenue: revenue,
                pendingOrders: orders.filter((o: any) => o.status === 'PENDING').length
            })
        } catch (error) {
            console.error('Error loading dashboard data:', error)
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        loadData()

        // Refresh every 30 seconds
        const interval = setInterval(loadData, 30000)
        return () => clearInterval(interval)
    }, [])

    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        }).format(value)
    }

    if (isLoading) {
        return (
            <div className="flex items-center justify-center p-8">
                <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {/* Monthly Revenue */}
                <div className="p-6 bg-card rounded-xl border shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-2">
                            <DollarSign className="h-4 w-4" />
                            Receita Mensal
                        </div>
                        <div className="text-2xl font-bold">{formatCurrency(stats.monthlyRevenue)}</div>
                    </div>
                </div>

                {/* Open Orders */}
                <div className="p-6 bg-card rounded-xl border shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-2">
                            <FileText className="h-4 w-4" />
                            Ordens em Aberto
                        </div>
                        <div className="text-2xl font-bold">{stats.openOrders}</div>
                        <div className="text-xs text-muted-foreground mt-1">
                            {stats.pendingOrders} aguardando aprovação
                        </div>
                    </div>
                </div>

                {/* Messages Sent Today */}
                <div className="p-6 bg-card rounded-xl border shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-2">
                            <MessageCircle className="h-4 w-4" />
                            Mensagens Enviadas Hoje
                        </div>
                        <div className="text-2xl font-bold">{stats.messagesSentToday}</div>
                    </div>
                </div>
            </div>
        </div>
    )
}
