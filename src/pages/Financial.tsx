import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { DollarSign, Wrench, Package, TrendingUp, RefreshCw } from 'lucide-react'

// Interfaces
interface WorkOrder {
    id: string
    status: 'DRAFT' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELED'
    total: number
    items?: WorkOrderItem[]
    description: string | null
    created_at: string
    updated_at: string
}

interface WorkOrderItem {
    id: string
    type: 'SERVICE' | 'PRODUCT'
    name: string
    quantity: number
    price: number
    total: number
}

export default function Financial() {
    const [workOrders, setWorkOrders] = useState<WorkOrder[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [period, setPeriod] = useState<'ALL' | 'MONTH' | 'WEEK'>('MONTH')

    // Load data
    const loadData = useCallback(async () => {
        setIsLoading(true)
        try {
            const data = await window.db.workOrders.findAll()
            // Filter only completed orders? Or all except cancelled?
            // Usually financial reports are based on COMPLETED (invoiced) orders.
            // But let's check with the user requirement. "how much service vs parts he already made".
            // "Already made" suggests completed work.
            const validOrders = data.filter((wo: WorkOrder) => wo.status === 'COMPLETED')
            setWorkOrders(validOrders)
        } catch (error) {
            console.error('Error loading financial data:', error)
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        loadData()
    }, [loadData])

    // Filter by period
    const filteredOrders = workOrders.filter(order => {
        if (period === 'ALL') return true

        const date = new Date(order.created_at)
        const now = new Date()

        if (period === 'MONTH') {
            return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
        }

        if (period === 'WEEK') {
            const diffTime = Math.abs(now.getTime() - date.getTime())
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
            return diffDays <= 7
        }

        return true
    })

    // Calculate totals
    const calculateStats = () => {
        let totalRevenue = 0
        let serviceRevenue = 0
        let productsRevenue = 0
        let serviceCount = 0
        let productsCount = 0

        filteredOrders.forEach(order => {
            totalRevenue += order.total

            if (order.items && order.items.length > 0) {
                order.items.forEach(item => {
                    if (item.type === 'SERVICE') {
                        serviceRevenue += item.total
                        serviceCount++
                    } else {
                        productsRevenue += item.total
                        productsCount++
                    }
                })
            } else {
                // Fallback for old orders without items: assume all is service? Or split?
                // For safety, let's treat as "Unknown/Legacy" or just add to Total but not breakdown.
                // Or maybe assume it's service since before we only had description.
                // Let's assume service for legacy data to show *something*.
                if (order.description) {
                    serviceRevenue += order.total
                }
            }
        })

        return {
            totalRevenue,
            serviceRevenue,
            productsRevenue,
            serviceCount,
            productsCount,
            orderCount: filteredOrders.length,
            averageTicket: filteredOrders.length > 0 ? totalRevenue / filteredOrders.length : 0
        }
    }

    const stats = calculateStats()

    // Format currency
    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <DollarSign className="h-8 w-8" />
                        Financeiro
                    </h1>
                    <p className="text-muted-foreground">Visão geral de receitas de serviços e peças</p>
                </div>

                <div className="flex gap-2">
                    <div className="bg-white border rounded-md p-1 flex">
                        <Button
                            variant={period === 'WEEK' ? 'secondary' : 'ghost'}
                            size="sm"
                            onClick={() => setPeriod('WEEK')}
                            className="text-xs"
                        >
                            7 Dias
                        </Button>
                        <Button
                            variant={period === 'MONTH' ? 'secondary' : 'ghost'}
                            size="sm"
                            onClick={() => setPeriod('MONTH')}
                            className="text-xs"
                        >
                            Este Mês
                        </Button>
                        <Button
                            variant={period === 'ALL' ? 'secondary' : 'ghost'}
                            size="sm"
                            onClick={() => setPeriod('ALL')}
                            className="text-xs"
                        >
                            Tudo
                        </Button>
                    </div>
                    <Button variant="outline" size="icon" onClick={loadData} disabled={isLoading}>
                        <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                    </Button>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Receita Total</CardTitle>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatCurrency(stats.totalRevenue)}</div>
                        <p className="text-xs text-muted-foreground">
                            {stats.orderCount} ordens de serviço concluídas
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Serviços</CardTitle>
                        <Wrench className="h-4 w-4 text-blue-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-blue-600">{formatCurrency(stats.serviceRevenue)}</div>
                        <div className="mt-2 h-1 w-full bg-blue-100 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-blue-500 rounded-full"
                                style={{ width: `${stats.totalRevenue > 0 ? (stats.serviceRevenue / stats.totalRevenue) * 100 : 0}%` }}
                            />
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                            {stats.totalRevenue > 0 ? ((stats.serviceRevenue / stats.totalRevenue) * 100).toFixed(1) : 0}% da receita
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Peças / Produtos</CardTitle>
                        <Package className="h-4 w-4 text-orange-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-orange-600">{formatCurrency(stats.productsRevenue)}</div>
                        <div className="mt-2 h-1 w-full bg-orange-100 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-orange-500 rounded-full"
                                style={{ width: `${stats.totalRevenue > 0 ? (stats.productsRevenue / stats.totalRevenue) * 100 : 0}%` }}
                            />
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                            {stats.totalRevenue > 0 ? ((stats.productsRevenue / stats.totalRevenue) * 100).toFixed(1) : 0}% da receita
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Ticket Médio</CardTitle>
                        <TrendingUp className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatCurrency(stats.averageTicket)}</div>
                        <p className="text-xs text-muted-foreground">
                            Por ordem de serviço
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Detailed view or Charts */}
            <div className="grid gap-4 md:grid-cols-2">
                <Card className="col-span-2">
                    <CardHeader>
                        <CardTitle>Detalhamento</CardTitle>
                        <CardDescription>
                            Comparativo entre serviços e produtos no período selecionado.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <div className="flex items-center justify-between text-sm">
                                    <div className="flex items-center gap-2">
                                        <Wrench className="h-4 w-4 text-blue-500" />
                                        <span>Serviços Realizados</span>
                                    </div>
                                    <span className="font-medium">{formatCurrency(stats.serviceRevenue)}</span>
                                </div>
                                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-blue-500 rounded-full"
                                        style={{ width: `${stats.totalRevenue > 0 ? (stats.serviceRevenue / stats.totalRevenue) * 100 : 0}%` }}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between text-sm">
                                    <div className="flex items-center gap-2">
                                        <Package className="h-4 w-4 text-orange-500" />
                                        <span>Peças Vendidas</span>
                                    </div>
                                    <span className="font-medium">{formatCurrency(stats.productsRevenue)}</span>
                                </div>
                                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-orange-500 rounded-full"
                                        style={{ width: `${stats.totalRevenue > 0 ? (stats.productsRevenue / stats.totalRevenue) * 100 : 0}%` }}
                                    />
                                </div>
                            </div>

                            <div className="pt-4 border-t mt-4 flex justify-end">
                                <div className="text-right">
                                    <div className="text-sm text-muted-foreground">Total do Período</div>
                                    <div className="text-2xl font-bold">{formatCurrency(stats.totalRevenue)}</div>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}
