import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
// import { Separator } from '@/components/ui/separator'
import {
    User,
    Phone,
    Mail,
    MapPin,
    Car,
    Wrench,
    ArrowLeft,
    Calendar,
    FileText,
    RefreshCw,
    Send
} from 'lucide-react'
import { toast } from 'sonner' // Assuming sonner is used for toasts

// Interfaces
interface Client {
    id: string
    name: string
    cpf: string | null
    phone: string | null
    email: string | null
    cep: string | null
    street: string | null
    number: string | null
    complement: string | null
    neighborhood: string | null
    city: string | null
    state: string | null
    created_at: string
}

interface Vehicle {
    id: string
    plate: string
    model: string
    brand: string | null
    year: number | null
    color: string | null
    km: number | null
    owner_id: string
}

interface WorkOrder {
    id: string
    client_id: string
    vehicle_id: string
    description: string | null
    status: string
    total: number | null
    created_at: string
}

// Helper: Status Config
const statusConfig: Record<string, { label: string; color: string }> = {
    PENDING: { label: 'Pendente', color: 'bg-yellow-100 text-yellow-700' },
    IN_PROGRESS: { label: 'Em Andamento', color: 'bg-blue-100 text-blue-700' },
    COMPLETED: { label: 'Concluída', color: 'bg-green-100 text-green-700' },
    CANCELLED: { label: 'Cancelada', color: 'bg-red-100 text-red-700' },
}

export default function ClientDetails() {
    const { id } = useParams()
    const navigate = useNavigate()
    const [client, setClient] = useState<Client | null>(null)
    const [vehicles, setVehicles] = useState<Vehicle[]>([])
    const [workOrders, setWorkOrders] = useState<WorkOrder[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [messageText, setMessageText] = useState('')
    const [isSending, setIsSending] = useState(false)

    // Load data
    const loadData = useCallback(async () => {
        if (!id) return
        setIsLoading(true)
        try {
            // Load all data explicitly to find by ID
            // In a real API we would have specific endpoints like clients.findById(id)
            const [allClients, allVehicles, allWorkOrders] = await Promise.all([
                window.db.clients.findAll(),
                window.db.vehicles.findAll(),
                window.db.workOrders.findAll(),
            ])

            // Find Client
            const foundClient = allClients.find((c: Client) => c.id === id)
            setClient(foundClient || null)

            if (foundClient) {
                // Find Vehicles for this client
                const clientVehicles = allVehicles.filter((v: Vehicle) => v.owner_id === id)
                setVehicles(clientVehicles)

                // Find Work Orders for this client (directly by client_id is safer/easier)
                const clientWorkOrders = allWorkOrders.filter((w: WorkOrder) => w.client_id === id)

                // Sort by date desc
                clientWorkOrders.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

                setWorkOrders(clientWorkOrders)
            }

        } catch (error) {
            console.error('Error loading client details:', error)
        } finally {
            setIsLoading(false)
        }
    }, [id])

    useEffect(() => {
        loadData()
    }, [loadData])

    // Helper: Get vehicle name
    const getVehicleName = (vehicleId: string) => {
        const vehicle = vehicles.find(v => v.id === vehicleId)
        return vehicle ? `${vehicle.model} (${vehicle.plate})` : 'Veículo desconhecido'
    }

    // Helper: Address String
    const getFullAddress = (c: Client) => {
        const parts = [
            c.street,
            c.number && `nº ${c.number}`,
            c.complement,
            c.neighborhood,
            c.city && c.state && `${c.city}/${c.state}`,
            c.cep,
        ].filter(Boolean)
        return parts.join(', ')
    }

    // Format Date
    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    // Format Currency
    const formatCurrency = (value: number | null) => {
        if (value === null || value === undefined) return '-'
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        }).format(value)
    }

    // Handle Send Message
    const handleSendMessage = async () => {
        if (!client?.phone || !messageText.trim()) return

        setIsSending(true)
        try {
            // Remove non-digits
            const phone = client.phone.replace(/\D/g, '')
            // Add country code if missing (assuming BR 55)
            const formattedPhone = phone.length <= 11 ? `55${phone}` : phone

            const result = await window.db.whatsapp.send(formattedPhone, messageText)

            if (result.success) {
                toast.success('Mensagem enviada com sucesso!')
                setMessageText('')
            } else {
                toast.error('Erro ao enviar mensagem: ' + (result.error || 'Erro desconhecido'))
            }
        } catch (error) {
            console.error('Error sending message:', error)
            toast.error('Erro ao enviar mensagem')
        } finally {
            setIsSending(false)
        }
    }

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-full py-12">
                <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        )
    }

    if (!client) {
        return (
            <div className="flex flex-col items-center justify-center py-12 gap-4">
                <User className="h-16 w-16 text-muted-foreground/50" />
                <h2 className="text-xl font-semibold text-muted-foreground">Cliente não encontrado</h2>
                <Button onClick={() => navigate('/clients')}>Voltar para Clientes</Button>
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button variant="outline" size="icon" onClick={() => navigate('/clients')}>
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">{client.name}</h1>
                        <p className="text-muted-foreground">Detalhes do cliente, veículos e histórico</p>
                    </div>
                </div>
                <Button variant="outline" onClick={loadData}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Atualizar
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Left Column: Info & Vehicles */}
                <div className="space-y-6 md:col-span-1">
                    {/* Client Info */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <User className="h-5 w-5" />
                                Dados Pessoais
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-center gap-3">
                                <Phone className="h-4 w-4 text-muted-foreground" />
                                <div>
                                    <p className="text-sm font-medium">Telefone</p>
                                    <p className="text-sm text-muted-foreground">{client.phone || '-'}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <Mail className="h-4 w-4 text-muted-foreground" />
                                <div>
                                    <p className="text-sm font-medium">Email</p>
                                    <p className="text-sm text-muted-foreground">{client.email || '-'}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <FileText className="h-4 w-4 text-muted-foreground" />
                                <div>
                                    <p className="text-sm font-medium">CPF</p>
                                    <p className="text-sm text-muted-foreground">{client.cpf || '-'}</p>
                                </div>
                            </div>

                            {/* <Separator /> */}

                            <div className="flex items-start gap-3">
                                <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                                <div>
                                    <p className="text-sm font-medium">Endereço</p>
                                    <p className="text-sm text-muted-foreground">{getFullAddress(client) || 'Endereço não cadastrado'}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Vehicles List */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Car className="h-5 w-5" />
                                Veículos ({vehicles.length})
                            </CardTitle>
                            <CardDescription>
                                Carros vinculados a este cliente
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {vehicles.length === 0 ? (
                                <p className="text-sm text-muted-foreground">Nenhum veículo cadastrado.</p>
                            ) : (
                                <div className="space-y-3">
                                    {vehicles.map(vehicle => (
                                        <div key={vehicle.id} className="flex items-center gap-3 p-3 rounded-lg border bg-card">
                                            <div className="bg-primary/10 p-2 rounded-full">
                                                <Car className="h-4 w-4 text-primary" />
                                            </div>
                                            <div>
                                                <p className="font-medium text-sm">{vehicle.model}</p>
                                                <p className="text-xs text-muted-foreground">{vehicle.plate}</p>
                                            </div>
                                            {(vehicle.year || vehicle.color) && (
                                                <div className="ml-auto text-xs text-right text-muted-foreground">
                                                    <p>{vehicle.year}</p>
                                                    <p>{vehicle.color}</p>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Right Column: Work Orders History */}
                <div className="md:col-span-2">
                    <Card className="h-full">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Wrench className="h-5 w-5" />
                                Histórico de Serviços ({workOrders.length})
                            </CardTitle>
                            <CardDescription>
                                Ordens de serviço realizadas para este cliente
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {workOrders.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-12 text-center">
                                    <Wrench className="h-12 w-12 text-muted-foreground/30 mb-4" />
                                    <p className="text-muted-foreground">Nenhuma ordem de serviço encontrada.</p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {workOrders.map((order) => {
                                        const status = statusConfig[order.status] || { label: order.status, color: 'bg-gray-100' }
                                        return (
                                            <div key={order.id} className="flex flex-col border rounded-lg p-4 gap-4 hover:bg-accent/50 transition-colors">
                                                <div className="flex items-start justify-between">
                                                    <div className="space-y-1">
                                                        <div className="flex items-center gap-2">
                                                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                                                                {status.label}
                                                            </span>
                                                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                                                                <Calendar className="h-3 w-3" />
                                                                {formatDate(order.created_at)}
                                                            </span>
                                                        </div>
                                                        <h4 className="font-semibold text-lg">{order.description}</h4>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="font-bold text-lg">{formatCurrency(order.total)}</p>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 p-2 rounded">
                                                    <Car className="h-4 w-4" />
                                                    Veículo: <span className="font-medium text-foreground">{getVehicleName(order.vehicle_id)}</span>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* WhatsApp Message Section */}
                <div className="md:col-span-3">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Send className="h-5 w-5" />
                                Enviar Mensagem via WhatsApp
                            </CardTitle>
                            <CardDescription>
                                Envie uma mensagem direta para o cliente
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="flex flex-col gap-4">
                                <textarea
                                    className="flex min-h-[100px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                    placeholder="Digite sua mensagem para o cliente..."
                                    value={messageText}
                                    onChange={(e) => setMessageText(e.target.value)}
                                    disabled={isSending}
                                />
                                <div className="flex justify-end">
                                    <Button
                                        onClick={handleSendMessage}
                                        disabled={!messageText.trim() || isSending || !client?.phone}
                                    >
                                        {isSending ? (
                                            <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                                        ) : (
                                            <Send className="h-4 w-4 mr-2" />
                                        )}
                                        Enviar Mensagem
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    )
}
