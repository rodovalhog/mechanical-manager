import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
    Calendar,
    RefreshCw,
    Clock,
    CheckCircle,
    XCircle,
    Trash2,
    Send,
    MessageSquare,
    User,
    AlertCircle
} from 'lucide-react'

interface ScheduledMessage {
    id: string
    work_order_id: string
    client_id: string
    phone: string
    message: string
    type: 'DAY_7' | 'DAY_30' | 'MONTH_6'
    scheduled_for: string
    status: 'PENDING' | 'SENT' | 'FAILED'
    sent_at: string | null
    error: string | null
    created_at: string
}

interface Client {
    id: string
    name: string
    phone: string | null
}

const typeConfig: Record<string, { label: string; color: string }> = {
    COMPLETION: { label: 'Conclusão', color: 'bg-orange-100 text-orange-700' },
    DAY_7: { label: '7 Dias', color: 'bg-blue-100 text-blue-700' },
    DAY_30: { label: '30 Dias', color: 'bg-green-100 text-green-700' },
    MONTH_6: { label: '6 Meses', color: 'bg-purple-100 text-purple-700' },
}

const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
    PENDING: { label: 'Pendente', color: 'bg-yellow-100 text-yellow-700', icon: Clock },
    SENT: { label: 'Enviada', color: 'bg-green-100 text-green-700', icon: CheckCircle },
    FAILED: { label: 'Falhou', color: 'bg-red-100 text-red-700', icon: XCircle },
}

export default function ScheduledMessages() {
    const [messages, setMessages] = useState<ScheduledMessage[]>([])
    const [clients, setClients] = useState<Client[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [statusFilter, setStatusFilter] = useState<string>('all')
    const [whatsappConnected, setWhatsappConnected] = useState(false)

    // Load data
    const loadData = useCallback(async () => {
        setIsLoading(true)
        try {
            const [messagesData, clientsData, waStatus] = await Promise.all([
                window.db.scheduledMessages.findAll(),
                window.db.clients.findAll(),
                window.db.whatsapp.status(),
            ])
            setMessages(messagesData)
            setClients(clientsData)
            setWhatsappConnected(waStatus.isConnected)
        } catch (error) {
            console.error('Error loading data:', error)
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        loadData()
    }, [loadData])

    // Get client name
    const getClientName = (clientId: string) => {
        const client = clients.find(c => c.id === clientId)
        return client?.name || 'Cliente desconhecido'
    }

    // Format date
    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        })
    }

    // Format relative date
    const getRelativeDate = (dateString: string) => {
        const date = new Date(dateString)
        const now = new Date()
        const diffMs = date.getTime() - now.getTime()
        const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

        if (diffDays < 0) {
            return `${Math.abs(diffDays)} dias atrás`
        } else if (diffDays === 0) {
            return 'Hoje'
        } else if (diffDays === 1) {
            return 'Amanhã'
        } else {
            return `Em ${diffDays} dias`
        }
    }

    // Delete message
    const handleDelete = async (id: string) => {
        if (window.confirm('Tem certeza que deseja excluir esta mensagem agendada?')) {
            try {
                await window.db.scheduledMessages.delete(id)
                await loadData()
            } catch (error) {
                console.error('Error deleting message:', error)
            }
        }
    }

    // Send message manually
    const handleSendNow = async (msg: ScheduledMessage) => {
        if (!whatsappConnected) {
            alert('WhatsApp não está conectado!')
            return
        }

        try {
            const result = await window.db.whatsapp.send(msg.phone, msg.message)
            if (result.success) {
                await window.db.scheduledMessages.markSent(msg.id)
                await loadData()
                alert('Mensagem enviada com sucesso!')
            } else {
                alert(`Erro ao enviar: ${result.error}`)
            }
        } catch (error) {
            console.error('Error sending message:', error)
            alert('Erro ao enviar mensagem')
        }
    }

    // Filter messages
    const filteredMessages = messages.filter(m =>
        statusFilter === 'all' || m.status === statusFilter
    )

    // Stats
    const pendingCount = messages.filter(m => m.status === 'PENDING').length
    const sentCount = messages.filter(m => m.status === 'SENT').length
    const failedCount = messages.filter(m => m.status === 'FAILED').length

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <Calendar className="h-8 w-8" />
                        Mensagens Agendadas
                    </h1>
                    <p className="text-muted-foreground">Acompanhe as mensagens de acompanhamento</p>
                </div>

                <div className="flex gap-2 items-center">
                    {/* WhatsApp Status */}
                    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs ${whatsappConnected ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                        }`}>
                        <span className={`h-2 w-2 rounded-full ${whatsappConnected ? 'bg-green-500' : 'bg-red-500'}`} />
                        {whatsappConnected ? 'WhatsApp Online' : 'WhatsApp Offline'}
                    </div>

                    <Button variant="outline" size="icon" onClick={loadData} disabled={isLoading}>
                        <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                    </Button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-3 gap-4">
                <Card className="cursor-pointer hover:border-primary/50" onClick={() => setStatusFilter('PENDING')}>
                    <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm text-muted-foreground">Pendentes</p>
                                <p className="text-2xl font-bold text-yellow-600">{pendingCount}</p>
                            </div>
                            <Clock className="h-8 w-8 text-yellow-500" />
                        </div>
                    </CardContent>
                </Card>

                <Card className="cursor-pointer hover:border-primary/50" onClick={() => setStatusFilter('SENT')}>
                    <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm text-muted-foreground">Enviadas</p>
                                <p className="text-2xl font-bold text-green-600">{sentCount}</p>
                            </div>
                            <CheckCircle className="h-8 w-8 text-green-500" />
                        </div>
                    </CardContent>
                </Card>

                <Card className="cursor-pointer hover:border-primary/50" onClick={() => setStatusFilter('FAILED')}>
                    <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm text-muted-foreground">Falhas</p>
                                <p className="text-2xl font-bold text-red-600">{failedCount}</p>
                            </div>
                            <XCircle className="h-8 w-8 text-red-500" />
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Filter Buttons */}
            <div className="flex gap-2">
                <Button
                    variant={statusFilter === 'all' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setStatusFilter('all')}
                >
                    Todas ({messages.length})
                </Button>
                {Object.entries(statusConfig).map(([key, config]) => {
                    const count = messages.filter(m => m.status === key).length
                    return (
                        <Button
                            key={key}
                            variant={statusFilter === key ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setStatusFilter(key)}
                        >
                            {config.label} ({count})
                        </Button>
                    )
                })}
            </div>

            {/* Message List */}
            {isLoading ? (
                <Card>
                    <CardContent className="flex items-center justify-center py-12">
                        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                    </CardContent>
                </Card>
            ) : filteredMessages.length === 0 ? (
                <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12">
                        <MessageSquare className="h-12 w-12 text-muted-foreground/50 mb-4" />
                        <p className="text-muted-foreground">
                            {statusFilter !== 'all'
                                ? `Nenhuma mensagem com status "${statusConfig[statusFilter]?.label}"`
                                : 'Nenhuma mensagem agendada.'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-2">
                            As mensagens são agendadas automaticamente quando uma OS é concluída.
                        </p>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid gap-4">
                    {filteredMessages.map((msg) => {
                        const status = statusConfig[msg.status]
                        const type = typeConfig[msg.type] || { label: msg.type, color: 'bg-gray-100' }
                        const StatusIcon = status.icon
                        const isPending = msg.status === 'PENDING'
                        const isOverdue = isPending && new Date(msg.scheduled_for) <= new Date()

                        return (
                            <Card
                                key={msg.id}
                                className={`hover:border-primary/50 transition-colors ${isOverdue ? 'border-yellow-500 bg-yellow-50/50' : ''}`}
                            >
                                <CardHeader className="pb-2">
                                    <div className="flex items-start justify-between">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                                                    <StatusIcon className="h-3 w-3" />
                                                    {status.label}
                                                </span>
                                                <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${type.color}`}>
                                                    {type.label}
                                                </span>
                                                {isOverdue && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700">
                                                        <AlertCircle className="h-3 w-3" />
                                                        Atrasada
                                                    </span>
                                                )}
                                            </div>
                                            <CardTitle className="text-base flex items-center gap-2">
                                                <User className="h-4 w-4" />
                                                {getClientName(msg.client_id)}
                                            </CardTitle>
                                            <CardDescription>
                                                📱 {msg.phone}
                                            </CardDescription>
                                        </div>

                                        <div className="text-right space-y-1">
                                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                                <Calendar className="h-3 w-3" />
                                                {formatDate(msg.scheduled_for)}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {getRelativeDate(msg.scheduled_for)}
                                            </div>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="bg-muted/50 rounded-md p-3 text-sm mb-3">
                                        {msg.message}
                                    </div>

                                    {msg.error && (
                                        <div className="text-xs text-red-600 bg-red-50 rounded-md p-2 mb-3">
                                            <strong>Erro:</strong> {msg.error}
                                        </div>
                                    )}

                                    {msg.sent_at && (
                                        <div className="text-xs text-muted-foreground mb-3">
                                            Enviada em: {formatDate(msg.sent_at)}
                                        </div>
                                    )}

                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex gap-2">
                                            {isPending && (
                                                <Button
                                                    size="sm"
                                                    onClick={() => handleSendNow(msg)}
                                                    disabled={!whatsappConnected}
                                                >
                                                    <Send className="h-3 w-3 mr-1" />
                                                    Enviar Agora
                                                </Button>
                                            )}
                                        </div>

                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            className="text-destructive"
                                            onClick={() => handleDelete(msg.id)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
