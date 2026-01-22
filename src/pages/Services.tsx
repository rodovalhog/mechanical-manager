import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import { Plus, Search, Pencil, Trash2, Tag, RefreshCw } from 'lucide-react'

// Interface do Serviço
interface Service {
    id: string
    name: string
    description: string
    price: number
    created_at: string
}

export default function Services() {
    const [services, setServices] = useState<Service[]>([])
    const [searchQuery, setSearchQuery] = useState('')
    const [isDialogOpen, setIsDialogOpen] = useState(false)
    const [editingService, setEditingService] = useState<Service | null>(null)
    const [isLoading, setIsLoading] = useState(true)

    // Form state
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        price: '',
    })

    // Load services from database
    const loadServices = useCallback(async () => {
        setIsLoading(true)
        try {
            const data = await window.db.services.findAll()
            setServices(data)
        } catch (error) {
            console.error('Error loading services:', error)
        } finally {
            setIsLoading(false)
        }
    }, [])

    // Load services on mount
    useEffect(() => {
        loadServices()
    }, [loadServices])

    // Reset form when dialog closes
    useEffect(() => {
        if (!isDialogOpen) {
            setFormData({
                name: '',
                description: '',
                price: '',
            })
            setEditingService(null)
        }
    }, [isDialogOpen])

    // Filter services by search
    const filteredServices = services.filter(service =>
        service.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        service.description.toLowerCase().includes(searchQuery.toLowerCase())
    )

    // Format currency for display
    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        }).format(value)
    }

    // Handle form submit
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        try {
            // Convert price string "1.234,56" to number 1234.56
            const priceValue = parseFloat(
                formData.price
                    .replace('R$', '')
                    .replace(/\./g, '')
                    .replace(',', '.')
                    .trim()
            )

            const data = {
                name: formData.name,
                description: formData.description,
                price: isNaN(priceValue) ? 0 : priceValue,
            }

            if (editingService) {
                await window.db.services.update({ id: editingService.id, ...data })
            } else {
                await window.db.services.create(data)
            }

            await loadServices()
            setIsDialogOpen(false)
        } catch (error) {
            console.error('Error saving service:', error)
            alert('Erro ao salvar serviço')
        }
    }

    // Handle edit
    const handleEdit = (service: Service) => {
        setEditingService(service)
        setFormData({
            name: service.name,
            description: service.description || '',
            price: service.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
        })
        setIsDialogOpen(true)
    }

    // Handle delete
    const handleDelete = async (id: string) => {
        if (window.confirm('Tem certeza que deseja excluir este serviço?')) {
            try {
                await window.db.services.delete(id)
                await loadServices()
            } catch (error) {
                console.error('Error deleting service:', error)
                alert('Erro ao excluir serviço')
            }
        }
    }

    // Mask for currency input
    const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        let value = e.target.value.replace(/\D/g, '')
        const numberValue = parseFloat(value) / 100
        setFormData(prev => ({
            ...prev,
            price: numberValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })
        }))
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Serviços</h1>
                    <p className="text-muted-foreground">Gerencie o catálogo de serviços e preços</p>
                </div>

                <div className="flex gap-2">
                    <Button variant="outline" size="icon" onClick={loadServices} disabled={isLoading}>
                        <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                    </Button>

                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                <Plus className="mr-2 h-4 w-4" />
                                Novo Serviço
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <form onSubmit={handleSubmit}>
                                <DialogHeader>
                                    <DialogTitle>
                                        {editingService ? 'Editar Serviço' : 'Novo Serviço'}
                                    </DialogTitle>
                                    <DialogDescription>
                                        {editingService
                                            ? 'Atualize os dados do serviço abaixo.'
                                            : 'Preencha os dados do novo serviço.'}
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="grid gap-4 py-4">
                                    <div className="grid gap-2">
                                        <Label htmlFor="name">Nome do Serviço *</Label>
                                        <Input
                                            id="name"
                                            placeholder="Ex: Troca de Óleo"
                                            value={formData.name}
                                            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                                            required
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="price">Preço Base (R$) *</Label>
                                        <Input
                                            id="price"
                                            placeholder="0,00"
                                            value={formData.price}
                                            onChange={handlePriceChange}
                                            required
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="description">Descrição</Label>
                                        <Textarea
                                            id="description"
                                            placeholder="Detalhes sobre o serviço..."
                                            value={formData.description}
                                            onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                                            rows={3}
                                        />
                                    </div>
                                </div>

                                <DialogFooter>
                                    <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                                        Cancelar
                                    </Button>
                                    <Button type="submit">
                                        {editingService ? 'Salvar' : 'Cadastrar'}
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
                    placeholder="Buscar serviço..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                />
            </div>

            {/* Content */}
            {isLoading ? (
                <Card>
                    <CardContent className="flex items-center justify-center py-12">
                        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                    </CardContent>
                </Card>
            ) : filteredServices.length === 0 ? (
                <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12">
                        <Tag className="h-12 w-12 text-muted-foreground/50 mb-4" />
                        <p className="text-muted-foreground">
                            {searchQuery ? 'Nenhum serviço encontrado.' : 'Nenhum serviço cadastrado.'}
                        </p>
                        {!searchQuery && (
                            <Button className="mt-4" onClick={() => setIsDialogOpen(true)}>
                                <Plus className="mr-2 h-4 w-4" />
                                Cadastrar primeiro serviço
                            </Button>
                        )}
                    </CardContent>
                </Card>
            ) : (
                <div className="rounded-md border bg-card">
                    <div className="relative w-full overflow-auto">
                        <table className="w-full caption-bottom text-sm">
                            <thead className="[&_tr]:border-b">
                                <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground w-[250px]">
                                        Nome
                                    </th>
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                                        Descrição
                                    </th>
                                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground w-[150px]">
                                        Preço
                                    </th>
                                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground w-[100px]">
                                        Ações
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="[&_tr:last-child]:border-0">
                                {filteredServices.map((service) => (
                                    <tr
                                        key={service.id}
                                        className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted"
                                    >
                                        <td className="p-4 align-middle font-medium">
                                            {service.name}
                                        </td>
                                        <td className="p-4 align-middle text-muted-foreground">
                                            {service.description || '-'}
                                        </td>
                                        <td className="p-4 align-middle text-right font-bold text-primary">
                                            {formatCurrency(service.price)}
                                        </td>
                                        <td className="p-4 align-middle text-right">
                                            <div className="flex justify-end gap-2">
                                                <Button size="icon" variant="ghost" onClick={() => handleEdit(service)}>
                                                    <Pencil className="h-4 w-4" />
                                                </Button>
                                                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(service.id)}>
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    )
}
