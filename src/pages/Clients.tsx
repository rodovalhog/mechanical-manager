import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import { Plus, Search, Pencil, Trash2, Phone, Mail, MapPin, User, RefreshCw, Eye } from 'lucide-react'

// Tipo do Cliente
interface Client {
    id: string
    name: string
    cpf: string | null
    phone: string | null
    email: string | null
    // Address fields
    cep: string | null
    street: string | null
    number: string | null
    complement: string | null
    neighborhood: string | null
    city: string | null
    state: string | null
    created_at: string
    updated_at: string
}

// Estados brasileiros
const brazilianStates = [
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
    'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
]

export default function Clients() {
    const navigate = useNavigate()
    const [clients, setClients] = useState<Client[]>([])
    const [searchQuery, setSearchQuery] = useState('')
    const [isDialogOpen, setIsDialogOpen] = useState(false)
    const [editingClient, setEditingClient] = useState<Client | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [isLoadingCep, setIsLoadingCep] = useState(false)

    // Form state
    const [formData, setFormData] = useState({
        name: '',
        cpf: '',
        phone: '',
        email: '',
        cep: '',
        street: '',
        number: '',
        complement: '',
        neighborhood: '',
        city: '',
        state: '',
    })

    // Load clients from database
    const loadClients = useCallback(async () => {
        setIsLoading(true)
        try {
            const data = await window.db.clients.findAll()
            setClients(data)
        } catch (error) {
            console.error('Error loading clients:', error)
        } finally {
            setIsLoading(false)
        }
    }, [])

    // Load clients on mount
    useEffect(() => {
        loadClients()
    }, [loadClients])

    // Reset form when dialog closes
    useEffect(() => {
        if (!isDialogOpen) {
            setFormData({
                name: '', cpf: '', phone: '', email: '',
                cep: '', street: '', number: '', complement: '', neighborhood: '', city: '', state: ''
            })
            setEditingClient(null)
        }
    }, [isDialogOpen])

    // Filter clients by search
    const filteredClients = clients.filter(client =>
        client.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        client.cpf?.includes(searchQuery) ||
        client.phone?.includes(searchQuery) ||
        client.email?.toLowerCase().includes(searchQuery.toLowerCase())
    )

    // Fetch address from CEP (ViaCEP API)
    const fetchAddressFromCep = async (cep: string) => {
        const cleanCep = cep.replace(/\D/g, '')
        if (cleanCep.length !== 8) return

        setIsLoadingCep(true)
        try {
            const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`)
            const data = await response.json()

            if (!data.erro) {
                setFormData(prev => ({
                    ...prev,
                    street: data.logradouro || prev.street,
                    neighborhood: data.bairro || prev.neighborhood,
                    city: data.localidade || prev.city,
                    state: data.uf || prev.state,
                }))
            }
        } catch (error) {
            console.error('Error fetching CEP:', error)
        } finally {
            setIsLoadingCep(false)
        }
    }

    // Handle form submit
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        try {
            if (editingClient) {
                await window.db.clients.update(editingClient.id, formData)
            } else {
                await window.db.clients.create(formData)
            }

            await loadClients()
            setIsDialogOpen(false)
        } catch (error) {
            console.error('Error saving client:', error)
            alert('Erro ao salvar cliente')
        }
    }

    // Handle edit
    const handleEdit = (client: Client) => {
        setEditingClient(client)
        setFormData({
            name: client.name,
            cpf: client.cpf || '',
            phone: client.phone || '',
            email: client.email || '',
            cep: client.cep || '',
            street: client.street || '',
            number: client.number || '',
            complement: client.complement || '',
            neighborhood: client.neighborhood || '',
            city: client.city || '',
            state: client.state || '',
        })
        setIsDialogOpen(true)
    }

    // Handle delete
    const handleDelete = async (id: string) => {
        if (window.confirm('Tem certeza que deseja excluir este cliente?')) {
            try {
                await window.db.clients.delete(id)
                await loadClients()
            } catch (error) {
                console.error('Error deleting client:', error)
                alert('Erro ao excluir cliente')
            }
        }
    }

    // Format CPF
    const formatCpf = (value: string) => {
        const numbers = value.replace(/\D/g, '')
        return numbers
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})/, '$1-$2')
            .replace(/(-\d{2})\d+?$/, '$1')
    }

    // Format Phone
    const formatPhone = (value: string) => {
        const numbers = value.replace(/\D/g, '')
        return numbers
            .replace(/(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{5})(\d)/, '$1-$2')
            .replace(/(-\d{4})\d+?$/, '$1')
    }

    // Format CEP
    const formatCep = (value: string) => {
        const numbers = value.replace(/\D/g, '')
        return numbers.replace(/(\d{5})(\d)/, '$1-$2').replace(/(-\d{3})\d+?$/, '$1')
    }

    // Get full address string
    const getFullAddress = (client: Client) => {
        const parts = [
            client.street,
            client.number && `nº ${client.number}`,
            client.complement,
            client.neighborhood,
            client.city && client.state && `${client.city}/${client.state}`,
            client.cep,
        ].filter(Boolean)
        return parts.join(', ')
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Clientes</h1>
                    <p className="text-muted-foreground">Gerencie os clientes da sua oficina</p>
                </div>

                <div className="flex gap-2">
                    <Button variant="outline" size="icon" onClick={loadClients} disabled={isLoading}>
                        <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                    </Button>

                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                <Plus className="mr-2 h-4 w-4" />
                                Novo Cliente
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
                            <form onSubmit={handleSubmit}>
                                <DialogHeader>
                                    <DialogTitle>
                                        {editingClient ? 'Editar Cliente' : 'Novo Cliente'}
                                    </DialogTitle>
                                    <DialogDescription>
                                        {editingClient
                                            ? 'Atualize os dados do cliente abaixo.'
                                            : 'Preencha os dados do novo cliente.'}
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="grid gap-6 py-4">
                                    {/* Dados Pessoais */}
                                    <div className="space-y-4">
                                        <h3 className="font-medium text-sm text-muted-foreground flex items-center gap-2">
                                            <User className="h-4 w-4" />
                                            Dados Pessoais
                                        </h3>

                                        <div className="grid gap-4">
                                            <div className="grid gap-2">
                                                <Label htmlFor="name">Nome *</Label>
                                                <Input
                                                    id="name"
                                                    placeholder="Nome completo"
                                                    value={formData.name}
                                                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                                                    required
                                                />
                                            </div>

                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="grid gap-2">
                                                    <Label htmlFor="cpf">CPF</Label>
                                                    <Input
                                                        id="cpf"
                                                        placeholder="000.000.000-00"
                                                        value={formData.cpf}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, cpf: formatCpf(e.target.value) }))}
                                                        maxLength={14}
                                                    />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="phone">Telefone</Label>
                                                    <Input
                                                        id="phone"
                                                        placeholder="(00) 00000-0000"
                                                        value={formData.phone}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, phone: formatPhone(e.target.value) }))}
                                                        maxLength={15}
                                                    />
                                                </div>
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="email">Email</Label>
                                                <Input
                                                    id="email"
                                                    type="email"
                                                    placeholder="email@exemplo.com"
                                                    value={formData.email}
                                                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Endereço */}
                                    <div className="space-y-4 border-t pt-4">
                                        <h3 className="font-medium text-sm text-muted-foreground flex items-center gap-2">
                                            <MapPin className="h-4 w-4" />
                                            Endereço
                                            <span className="text-xs font-normal">Localização para logística ou referência</span>
                                        </h3>

                                        <div className="grid gap-4">
                                            <div className="grid gap-2 max-w-[200px]">
                                                <Label htmlFor="cep">CEP</Label>
                                                <Input
                                                    id="cep"
                                                    placeholder="00000-000"
                                                    value={formData.cep}
                                                    onChange={(e) => {
                                                        const formatted = formatCep(e.target.value)
                                                        setFormData(prev => ({ ...prev, cep: formatted }))
                                                        if (formatted.replace(/\D/g, '').length === 8) {
                                                            fetchAddressFromCep(formatted)
                                                        }
                                                    }}
                                                    maxLength={9}
                                                    disabled={isLoadingCep}
                                                />
                                            </div>

                                            <div className="grid grid-cols-4 gap-4">
                                                <div className="col-span-3 grid gap-2">
                                                    <Label htmlFor="street">Logradouro / Rua</Label>
                                                    <Input
                                                        id="street"
                                                        placeholder="Rua das Flores"
                                                        value={formData.street}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, street: e.target.value }))}
                                                        disabled={isLoadingCep}
                                                    />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="number">Número</Label>
                                                    <Input
                                                        id="number"
                                                        placeholder="123"
                                                        value={formData.number}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, number: e.target.value }))}
                                                    />
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="grid gap-2">
                                                    <Label htmlFor="complement">Complemento</Label>
                                                    <Input
                                                        id="complement"
                                                        placeholder="Apto 101, Bloco B"
                                                        value={formData.complement}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, complement: e.target.value }))}
                                                    />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="neighborhood">Bairro</Label>
                                                    <Input
                                                        id="neighborhood"
                                                        placeholder="Centro"
                                                        value={formData.neighborhood}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, neighborhood: e.target.value }))}
                                                        disabled={isLoadingCep}
                                                    />
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-4 gap-4">
                                                <div className="col-span-3 grid gap-2">
                                                    <Label htmlFor="city">Cidade</Label>
                                                    <Input
                                                        id="city"
                                                        placeholder="São Paulo"
                                                        value={formData.city}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, city: e.target.value }))}
                                                        disabled={isLoadingCep}
                                                    />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="state">Estado (UF)</Label>
                                                    <select
                                                        id="state"
                                                        value={formData.state}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, state: e.target.value }))}
                                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                                        disabled={isLoadingCep}
                                                    >
                                                        <option value="">UF</option>
                                                        {brazilianStates.map(uf => (
                                                            <option key={uf} value={uf}>{uf}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <DialogFooter>
                                    <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                                        Cancelar
                                    </Button>
                                    <Button type="submit">
                                        {editingClient ? 'Salvar' : 'Cadastrar'}
                                    </Button>
                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            {/* Search */}
            <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                    placeholder="Buscar por nome, CPF, telefone ou email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                />
            </div>

            {/* Loading */}
            {isLoading ? (
                <Card>
                    <CardContent className="flex items-center justify-center py-12">
                        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                    </CardContent>
                </Card>
            ) : filteredClients.length === 0 ? (
                <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12">
                        <User className="h-12 w-12 text-muted-foreground/50 mb-4" />
                        <p className="text-muted-foreground">
                            {searchQuery ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado.'}
                        </p>
                        {!searchQuery && (
                            <Button className="mt-4" onClick={() => setIsDialogOpen(true)}>
                                <Plus className="mr-2 h-4 w-4" />
                                Cadastrar primeiro cliente
                            </Button>
                        )}
                    </CardContent>
                </Card>
            ) : (
                <div className="grid gap-4">
                    {filteredClients.map((client) => (
                        <Card key={client.id} className="hover:border-primary/50 transition-colors">
                            <CardHeader className="pb-2">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <CardTitle className="text-lg">{client.name}</CardTitle>
                                        {client.cpf && (
                                            <CardDescription>CPF: {client.cpf}</CardDescription>
                                        )}
                                    </div>
                                    <div className="flex gap-2">
                                        <Button size="icon" variant="ghost" onClick={() => navigate(`/clients/${client.id}`)}>
                                            <Eye className="h-4 w-4" />
                                        </Button>
                                        <Button size="icon" variant="ghost" onClick={() => handleEdit(client)}>
                                            <Pencil className="h-4 w-4" />
                                        </Button>
                                        <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(client.id)}>
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                                    {client.phone && (
                                        <div className="flex items-center gap-1">
                                            <Phone className="h-3 w-3" />
                                            {client.phone}
                                        </div>
                                    )}
                                    {client.email && (
                                        <div className="flex items-center gap-1">
                                            <Mail className="h-3 w-3" />
                                            {client.email}
                                        </div>
                                    )}
                                </div>
                                {(client.street || client.city) && (
                                    <div className="flex items-start gap-1 mt-2 text-sm text-muted-foreground">
                                        <MapPin className="h-3 w-3 mt-0.5 shrink-0" />
                                        <span>{getFullAddress(client)}</span>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {/* Stats */}
            <div className="text-sm text-muted-foreground text-center">
                {filteredClients.length} de {clients.length} cliente(s)
            </div>
        </div>
    )
}
