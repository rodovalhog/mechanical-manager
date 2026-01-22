import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { Plus, Search, Pencil, Trash2, Phone, Mail, Truck, RefreshCw, Send, MessageCircle, X, Check } from 'lucide-react'
import { toast } from 'sonner'

// Supplier type
interface Supplier {
    id: string
    name: string
    phone: string
    email: string | null
    categories: string[]
    notes: string | null
    created_at: string
    updated_at: string
}

// Categories
const CATEGORIES = [
    { id: 'amortecedor', label: 'Amortecedor', color: 'bg-blue-500' },
    { id: 'freios', label: 'Freios', color: 'bg-red-500' },
    { id: 'oleo', label: 'Óleo', color: 'bg-amber-500' },
    { id: 'motor', label: 'Motor', color: 'bg-purple-500' },
    { id: 'geral', label: 'Geral', color: 'bg-gray-500' },
]

export default function Suppliers() {
    const [suppliers, setSuppliers] = useState<Supplier[]>([])
    const [searchQuery, setSearchQuery] = useState('')
    const [filterCategory, setFilterCategory] = useState<string>('all')
    const [isDialogOpen, setIsDialogOpen] = useState(false)
    const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null)
    const [isLoading, setIsLoading] = useState(true)

    // Quote Request Dialog
    const [isQuoteDialogOpen, setIsQuoteDialogOpen] = useState(false)
    const [quoteCategory, setQuoteCategory] = useState<string>('all')
    const [quoteBrand, setQuoteBrand] = useState('')
    const [quoteModel, setQuoteModel] = useState('')
    const [quoteYear, setQuoteYear] = useState('')
    const [quotePart, setQuotePart] = useState('')
    const [selectedSuppliers, setSelectedSuppliers] = useState<string[]>([])
    const [isSendingQuotes, setIsSendingQuotes] = useState(false)

    // Form state
    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        email: '',
        categories: [] as string[],
        notes: '',
    })

    // Load suppliers from database
    const loadSuppliers = useCallback(async () => {
        setIsLoading(true)
        try {
            const data = await window.db.suppliers.findAll()
            setSuppliers(data)
        } catch (error) {
            console.error('Error loading suppliers:', error)
            toast.error('Erro ao carregar fornecedores')
        } finally {
            setIsLoading(false)
        }
    }, [])

    // Load suppliers on mount
    useEffect(() => {
        loadSuppliers()
    }, [loadSuppliers])

    // Reset form when dialog closes
    useEffect(() => {
        if (!isDialogOpen) {
            setFormData({
                name: '',
                phone: '',
                email: '',
                categories: [],
                notes: '',
            })
            setEditingSupplier(null)
        }
    }, [isDialogOpen])

    // Filter suppliers
    const filteredSuppliers = suppliers.filter(supplier => {
        const matchesSearch =
            supplier.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            supplier.phone?.includes(searchQuery)

        const matchesCategory =
            filterCategory === 'all' ||
            supplier.categories?.includes(filterCategory)

        return matchesSearch && matchesCategory
    })

    // Get suppliers for quote request
    const suppliersForQuote = suppliers.filter(supplier =>
        quoteCategory === 'all' || supplier.categories?.includes(quoteCategory)
    )

    // Handle form submit
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!formData.name || !formData.phone) {
            toast.error('Nome e telefone são obrigatórios')
            return
        }

        try {
            if (editingSupplier) {
                await window.db.suppliers.update({ id: editingSupplier.id, ...formData })
                toast.success('Fornecedor atualizado!')
            } else {
                await window.db.suppliers.create(formData)
                toast.success('Fornecedor cadastrado!')
            }

            await loadSuppliers()
            setIsDialogOpen(false)
        } catch (error) {
            console.error('Error saving supplier:', error)
            toast.error('Erro ao salvar fornecedor')
        }
    }

    // Handle edit
    const handleEdit = (supplier: Supplier) => {
        setEditingSupplier(supplier)
        setFormData({
            name: supplier.name,
            phone: supplier.phone || '',
            email: supplier.email || '',
            categories: supplier.categories || [],
            notes: supplier.notes || '',
        })
        setIsDialogOpen(true)
    }

    // Handle delete
    const handleDelete = async (id: string) => {
        if (window.confirm('Tem certeza que deseja excluir este fornecedor?')) {
            try {
                await window.db.suppliers.delete(id)
                await loadSuppliers()
                toast.success('Fornecedor excluído!')
            } catch (error) {
                console.error('Error deleting supplier:', error)
                toast.error('Erro ao excluir fornecedor')
            }
        }
    }

    // Handle category toggle in form
    const toggleCategory = (categoryId: string) => {
        setFormData(prev => ({
            ...prev,
            categories: prev.categories.includes(categoryId)
                ? prev.categories.filter(c => c !== categoryId)
                : [...prev.categories, categoryId]
        }))
    }

    // Format phone
    const formatPhone = (value: string) => {
        const numbers = value.replace(/\D/g, '')
        return numbers
            .replace(/(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{5})(\d)/, '$1-$2')
            .replace(/(-\d{4})\d+?$/, '$1')
    }

    // Generate quote message
    const generateQuoteMessage = () => {
        return `Olá, gostaria de solicitar orçamento para:

Veículo: ${quoteBrand} / ${quoteModel}
Ano: ${quoteYear}
Peça: ${quotePart}

Aguardo retorno.`
    }

    // Send quotes
    const handleSendQuotes = async () => {
        if (selectedSuppliers.length === 0) {
            toast.error('Selecione pelo menos um fornecedor')
            return
        }

        if (!quoteBrand || !quoteModel || !quotePart) {
            toast.error('Preencha os dados do veículo e peça')
            return
        }

        // Check WhatsApp connection
        const status = await window.db.whatsapp.status()
        if (!status.isConnected) {
            toast.error('WhatsApp não está conectado. Conecte primeiro na página de WhatsApp.')
            return
        }

        setIsSendingQuotes(true)
        const message = generateQuoteMessage()

        let successCount = 0
        let failCount = 0

        for (const supplierId of selectedSuppliers) {
            const supplier = suppliers.find(s => s.id === supplierId)
            if (!supplier) continue

            try {
                const result = await window.db.whatsapp.send(supplier.phone, message)
                if (result.success) {
                    successCount++
                } else {
                    failCount++
                }
            } catch (error) {
                console.error(`Error sending to ${supplier.name}:`, error)
                failCount++
            }
        }

        setIsSendingQuotes(false)

        if (successCount > 0) {
            toast.success(`Enviado para ${successCount} fornecedor(es)!`)
        }
        if (failCount > 0) {
            toast.error(`Falha ao enviar para ${failCount} fornecedor(es)`)
        }

        // Reset quote dialog
        setIsQuoteDialogOpen(false)
        setQuoteCategory('')
        setQuoteBrand('')
        setQuoteModel('')
        setQuoteYear('')
        setQuotePart('')
        setSelectedSuppliers([])
    }

    // Toggle supplier selection for quote
    const toggleSupplierSelection = (supplierId: string) => {
        setSelectedSuppliers(prev =>
            prev.includes(supplierId)
                ? prev.filter(id => id !== supplierId)
                : [...prev, supplierId]
        )
    }

    // Select all suppliers for quote
    const selectAllSuppliers = () => {
        if (selectedSuppliers.length === suppliersForQuote.length) {
            setSelectedSuppliers([])
        } else {
            setSelectedSuppliers(suppliersForQuote.map(s => s.id))
        }
    }

    // Get category badge
    const getCategoryBadge = (categoryId: string) => {
        const cat = CATEGORIES.find(c => c.id === categoryId)
        if (!cat) return null
        return (
            <Badge key={categoryId} variant="secondary" className={`${cat.color} text-white text-xs`}>
                {cat.label}
            </Badge>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Fornecedores</h1>
                    <p className="text-muted-foreground">Gerencie seus fornecedores e solicite orçamentos</p>
                </div>

                <div className="flex gap-2">
                    <Button variant="outline" size="icon" onClick={loadSuppliers} disabled={isLoading}>
                        <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                    </Button>

                    {/* Quote Request Button */}
                    <Dialog open={isQuoteDialogOpen} onOpenChange={setIsQuoteDialogOpen}>
                        <DialogTrigger asChild>
                            <Button variant="outline" disabled={suppliers.length === 0}>
                                <Send className="mr-2 h-4 w-4" />
                                Solicitar Orçamento
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                                <DialogTitle>Solicitar Orçamento em Massa</DialogTitle>
                                <DialogDescription>
                                    Envie uma mensagem de orçamento para vários fornecedores via WhatsApp
                                </DialogDescription>
                            </DialogHeader>

                            <div className="grid gap-6 py-4">
                                {/* Category Filter */}
                                <div className="grid gap-2">
                                    <Label>Filtrar por categoria</Label>
                                    <Select value={quoteCategory} onValueChange={setQuoteCategory}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Todas as categorias" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">Todas as categorias</SelectItem>
                                            {CATEGORIES.map(cat => (
                                                <SelectItem key={cat.id} value={cat.id}>{cat.label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Vehicle Data */}
                                <div className="space-y-4 border-t pt-4">
                                    <h3 className="font-medium text-sm text-muted-foreground">Dados do Veículo</h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="grid gap-2">
                                            <Label htmlFor="brand">Marca *</Label>
                                            <Input
                                                id="brand"
                                                placeholder="Ex: Honda"
                                                value={quoteBrand}
                                                onChange={(e) => setQuoteBrand(e.target.value)}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="model">Modelo *</Label>
                                            <Input
                                                id="model"
                                                placeholder="Ex: Civic"
                                                value={quoteModel}
                                                onChange={(e) => setQuoteModel(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="grid gap-2">
                                            <Label htmlFor="year">Ano</Label>
                                            <Input
                                                id="year"
                                                placeholder="Ex: 2020"
                                                value={quoteYear}
                                                onChange={(e) => setQuoteYear(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="part">Peça / Descrição *</Label>
                                        <Textarea
                                            id="part"
                                            placeholder="Descreva a peça ou serviço que precisa..."
                                            value={quotePart}
                                            onChange={(e) => setQuotePart(e.target.value)}
                                            rows={2}
                                        />
                                    </div>
                                </div>

                                {/* Preview */}
                                {(quoteBrand || quoteModel || quotePart) && (
                                    <div className="space-y-2 border-t pt-4">
                                        <h3 className="font-medium text-sm text-muted-foreground">Prévia da Mensagem</h3>
                                        <div className="bg-muted rounded-lg p-3 text-sm whitespace-pre-wrap">
                                            {generateQuoteMessage()}
                                        </div>
                                    </div>
                                )}

                                {/* Suppliers Selection */}
                                <div className="space-y-4 border-t pt-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="font-medium text-sm text-muted-foreground">
                                            Fornecedores ({suppliersForQuote.length})
                                        </h3>
                                        <Button variant="ghost" size="sm" onClick={selectAllSuppliers}>
                                            {selectedSuppliers.length === suppliersForQuote.length ? (
                                                <>
                                                    <X className="h-4 w-4 mr-1" />
                                                    Desmarcar Todos
                                                </>
                                            ) : (
                                                <>
                                                    <Check className="h-4 w-4 mr-1" />
                                                    Selecionar Todos
                                                </>
                                            )}
                                        </Button>
                                    </div>

                                    {suppliersForQuote.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">
                                            Nenhum fornecedor encontrado para esta categoria.
                                        </p>
                                    ) : (
                                        <div className="grid gap-2 max-h-[200px] overflow-y-auto">
                                            {suppliersForQuote.map(supplier => (
                                                <div
                                                    key={supplier.id}
                                                    className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${selectedSuppliers.includes(supplier.id)
                                                        ? 'border-primary bg-primary/5'
                                                        : 'hover:bg-muted'
                                                        }`}
                                                    onClick={() => toggleSupplierSelection(supplier.id)}
                                                >
                                                    <div
                                                        className="flex items-center justify-center h-4 w-4 rounded-sm border border-primary"
                                                        style={{ backgroundColor: selectedSuppliers.includes(supplier.id) ? 'hsl(var(--primary))' : 'transparent' }}
                                                    >
                                                        {selectedSuppliers.includes(supplier.id) && (
                                                            <Check className="h-3 w-3 text-primary-foreground" />
                                                        )}
                                                    </div>
                                                    <div className="flex-1">
                                                        <p className="font-medium">{supplier.name}</p>
                                                        <p className="text-sm text-muted-foreground">{supplier.phone}</p>
                                                    </div>
                                                    <div className="flex gap-1 flex-wrap">
                                                        {supplier.categories?.map(cat => getCategoryBadge(cat))}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <DialogFooter>
                                <Button variant="outline" onClick={() => setIsQuoteDialogOpen(false)}>
                                    Cancelar
                                </Button>
                                <Button
                                    onClick={handleSendQuotes}
                                    disabled={isSendingQuotes || selectedSuppliers.length === 0}
                                >
                                    {isSendingQuotes ? (
                                        <>
                                            <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                                            Enviando...
                                        </>
                                    ) : (
                                        <>
                                            <MessageCircle className="mr-2 h-4 w-4" />
                                            Enviar para {selectedSuppliers.length} fornecedor(es)
                                        </>
                                    )}
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

                    {/* Add Supplier Button */}
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                <Plus className="mr-2 h-4 w-4" />
                                Novo Fornecedor
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[500px]">
                            <form onSubmit={handleSubmit}>
                                <DialogHeader>
                                    <DialogTitle>
                                        {editingSupplier ? 'Editar Fornecedor' : 'Novo Fornecedor'}
                                    </DialogTitle>
                                    <DialogDescription>
                                        {editingSupplier
                                            ? 'Atualize os dados do fornecedor abaixo.'
                                            : 'Preencha os dados do novo fornecedor.'}
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="grid gap-4 py-4">
                                    <div className="grid gap-2">
                                        <Label htmlFor="name">Nome *</Label>
                                        <Input
                                            id="name"
                                            placeholder="Nome do fornecedor"
                                            value={formData.name}
                                            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                                            required
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="phone">Telefone (WhatsApp) *</Label>
                                        <Input
                                            id="phone"
                                            placeholder="(00) 00000-0000"
                                            value={formData.phone}
                                            onChange={(e) => setFormData(prev => ({ ...prev, phone: formatPhone(e.target.value) }))}
                                            maxLength={15}
                                            required
                                        />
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

                                    <div className="grid gap-2">
                                        <Label>Categorias de Peças</Label>
                                        <div className="flex flex-wrap gap-2">
                                            {CATEGORIES.map(cat => (
                                                <div
                                                    key={cat.id}
                                                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors ${formData.categories.includes(cat.id)
                                                        ? 'border-primary bg-primary/10'
                                                        : 'hover:bg-muted'
                                                        }`}
                                                    onClick={() => toggleCategory(cat.id)}
                                                >
                                                    <div
                                                        className="flex items-center justify-center h-4 w-4 rounded-sm border border-primary"
                                                        style={{ backgroundColor: formData.categories.includes(cat.id) ? 'hsl(var(--primary))' : 'transparent' }}
                                                    >
                                                        {formData.categories.includes(cat.id) && (
                                                            <Check className="h-3 w-3 text-primary-foreground" />
                                                        )}
                                                    </div>
                                                    <span className="text-sm">{cat.label}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="notes">Observações</Label>
                                        <Textarea
                                            id="notes"
                                            placeholder="Notas sobre o fornecedor..."
                                            value={formData.notes}
                                            onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                                            rows={2}
                                        />
                                    </div>
                                </div>

                                <DialogFooter>
                                    <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                                        Cancelar
                                    </Button>
                                    <Button type="submit">
                                        {editingSupplier ? 'Salvar' : 'Cadastrar'}
                                    </Button>
                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            {/* Search and Filter */}
            <div className="flex gap-4">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        placeholder="Buscar por nome ou telefone..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                    />
                </div>
                <Select value={filterCategory} onValueChange={setFilterCategory}>
                    <SelectTrigger className="w-[200px]">
                        <SelectValue placeholder="Filtrar categoria" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Todas categorias</SelectItem>
                        {CATEGORIES.map(cat => (
                            <SelectItem key={cat.id} value={cat.id}>{cat.label}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            {/* Suppliers List */}
            {isLoading ? (
                <Card>
                    <CardContent className="flex items-center justify-center py-12">
                        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                    </CardContent>
                </Card>
            ) : filteredSuppliers.length === 0 ? (
                <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12">
                        <Truck className="h-12 w-12 text-muted-foreground/50 mb-4" />
                        <p className="text-muted-foreground">
                            {searchQuery || filterCategory !== 'all'
                                ? 'Nenhum fornecedor encontrado.'
                                : 'Nenhum fornecedor cadastrado.'}
                        </p>
                        {!searchQuery && filterCategory === 'all' && (
                            <Button className="mt-4" onClick={() => setIsDialogOpen(true)}>
                                <Plus className="mr-2 h-4 w-4" />
                                Cadastrar primeiro fornecedor
                            </Button>
                        )}
                    </CardContent>
                </Card>
            ) : (
                <div className="grid gap-4">
                    {filteredSuppliers.map((supplier) => (
                        <Card key={supplier.id} className="hover:border-primary/50 transition-colors">
                            <CardHeader className="pb-2">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <CardTitle className="text-lg">{supplier.name}</CardTitle>
                                        <div className="flex gap-1 mt-1 flex-wrap">
                                            {supplier.categories?.map(cat => getCategoryBadge(cat))}
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button size="icon" variant="ghost" onClick={() => handleEdit(supplier)}>
                                            <Pencil className="h-4 w-4" />
                                        </Button>
                                        <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(supplier.id)}>
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                                    {supplier.phone && (
                                        <div className="flex items-center gap-1">
                                            <Phone className="h-3 w-3" />
                                            {supplier.phone}
                                        </div>
                                    )}
                                    {supplier.email && (
                                        <div className="flex items-center gap-1">
                                            <Mail className="h-3 w-3" />
                                            {supplier.email}
                                        </div>
                                    )}
                                </div>
                                {supplier.notes && (
                                    <p className="text-sm text-muted-foreground mt-2">{supplier.notes}</p>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {/* Stats */}
            <div className="text-sm text-muted-foreground text-center">
                {filteredSuppliers.length} de {suppliers.length} fornecedor(es)
            </div>
        </div>
    )
}
