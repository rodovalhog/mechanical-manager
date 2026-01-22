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
import { Plus, Search, Pencil, Trash2, Package, RefreshCw } from 'lucide-react'

// Interface
interface Product {
    id: string
    name: string
    description: string
    price: number
    quantity: number
    unit: string
    code: string
    created_at: string
}

export default function Products() {
    const [products, setProducts] = useState<Product[]>([])
    const [searchQuery, setSearchQuery] = useState('')
    const [isDialogOpen, setIsDialogOpen] = useState(false)
    const [editingProduct, setEditingProduct] = useState<Product | null>(null)
    const [isLoading, setIsLoading] = useState(true)

    // Form state
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        price: '',
        quantity: '',
        unit: 'un',
        code: '',
    })

    // Load products
    const loadProducts = useCallback(async () => {
        setIsLoading(true)
        try {
            const data = await window.db.products.findAll()
            setProducts(data)
        } catch (error) {
            console.error('Error loading products:', error)
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        loadProducts()
    }, [loadProducts])

    // Reset details
    useEffect(() => {
        if (!isDialogOpen) {
            setFormData({
                name: '',
                description: '',
                price: '',
                quantity: '',
                unit: 'un',
                code: '',
            })
            setEditingProduct(null)
        }
    }, [isDialogOpen])

    // Filter
    const filteredProducts = products.filter(product =>
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.code.toLowerCase().includes(searchQuery.toLowerCase())
    )

    // Format currency
    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        }).format(value)
    }

    // Handle submit
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        try {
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
                quantity: parseFloat(formData.quantity) || 0,
                unit: formData.unit,
                code: formData.code,
            }

            if (editingProduct) {
                await window.db.products.update({ id: editingProduct.id, ...data })
            } else {
                await window.db.products.create(data)
            }

            await loadProducts()
            setIsDialogOpen(false)
        } catch (error) {
            console.error('Error saving product:', error)
            alert('Erro ao salvar produto')
        }
    }

    // Handle edit
    const handleEdit = (product: Product) => {
        setEditingProduct(product)
        setFormData({
            name: product.name,
            description: product.description || '',
            price: product.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
            quantity: product.quantity.toString(),
            unit: product.unit || 'un',
            code: product.code || '',
        })
        setIsDialogOpen(true)
    }

    // Handle delete
    const handleDelete = async (id: string) => {
        if (window.confirm('Tem certeza que deseja excluir este produto?')) {
            try {
                await window.db.products.delete(id)
                await loadProducts()
            } catch (error) {
                console.error('Error deleting product:', error)
                alert('Erro ao excluir produto')
            }
        }
    }

    // Mask for currency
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
                    <h1 className="text-3xl font-bold tracking-tight">Produtos</h1>
                    <p className="text-muted-foreground">Gerencie o estoque de peças e produtos</p>
                </div>

                <div className="flex gap-2">
                    <Button variant="outline" size="icon" onClick={loadProducts} disabled={isLoading}>
                        <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                    </Button>

                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                <Plus className="mr-2 h-4 w-4" />
                                Novo Produto
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[600px]">
                            <form onSubmit={handleSubmit}>
                                <DialogHeader>
                                    <DialogTitle>
                                        {editingProduct ? 'Editar Produto' : 'Novo Produto'}
                                    </DialogTitle>
                                    <DialogDescription>
                                        {editingProduct
                                            ? 'Atualize os dados do produto abaixo.'
                                            : 'Preencha os dados do novo produto.'}
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="grid gap-4 py-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="code">Código</Label>
                                            <Input
                                                id="code"
                                                placeholder="SKU-123"
                                                value={formData.code}
                                                onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value }))}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="unit">Unidade *</Label>
                                            <select
                                                id="unit"
                                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background disabled:cursor-not-allowed disabled:opacity-50"
                                                value={formData.unit}
                                                onChange={(e) => setFormData(prev => ({ ...prev, unit: e.target.value }))}
                                                required
                                            >
                                                <option value="un">Unidade (un)</option>
                                                <option value="kg">Quilo (kg)</option>
                                                <option value="L">Litro (L)</option>
                                                <option value="m">Metro (m)</option>
                                                <option value="cj">Conjunto (cj)</option>
                                                <option value="pct">Pacote (pct)</option>
                                                <option value="cx">Caixa (cx)</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="name">Nome do Produto *</Label>
                                        <Input
                                            id="name"
                                            placeholder="Ex: Óleo 5w30"
                                            value={formData.name}
                                            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                                            required
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="price">Preço de Venda (R$) *</Label>
                                            <Input
                                                id="price"
                                                placeholder="0,00"
                                                value={formData.price}
                                                onChange={handlePriceChange}
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="quantity">Estoque Atual *</Label>
                                            <Input
                                                id="quantity"
                                                type="number"
                                                step="0.01"
                                                placeholder="0"
                                                value={formData.quantity}
                                                onChange={(e) => setFormData(prev => ({ ...prev, quantity: e.target.value }))}
                                                required
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="description">Descrição</Label>
                                        <Textarea
                                            id="description"
                                            placeholder="Detalhes do produto, marca, especificações..."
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
                                        {editingProduct ? 'Salvar' : 'Cadastrar'}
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
                    placeholder="Buscar por nome, código ou descrição..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                />
            </div>

            {/* Content - Table List */}
            {isLoading ? (
                <Card>
                    <CardContent className="flex items-center justify-center py-12">
                        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                    </CardContent>
                </Card>
            ) : filteredProducts.length === 0 ? (
                <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12">
                        <Package className="h-12 w-12 text-muted-foreground/50 mb-4" />
                        <p className="text-muted-foreground">
                            {searchQuery ? 'Nenhum produto encontrado.' : 'Nenhum produto cadastrado.'}
                        </p>
                        {!searchQuery && (
                            <Button className="mt-4" onClick={() => setIsDialogOpen(true)}>
                                <Plus className="mr-2 h-4 w-4" />
                                Cadastrar primeiro produto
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
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Código</th>
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground w-[300px]">Nome</th>
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Estoque</th>
                                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Preço</th>
                                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground w-[100px]">Ações</th>
                                </tr>
                            </thead>
                            <tbody className="[&_tr:last-child]:border-0">
                                {filteredProducts.map((product) => (
                                    <tr
                                        key={product.id}
                                        className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted"
                                    >
                                        <td className="p-4 align-middle font-mono text-xs text-muted-foreground">
                                            {product.code || '-'}
                                        </td>
                                        <td className="p-4 align-middle font-medium">
                                            <div>{product.name}</div>
                                            {product.description && (
                                                <div className="text-xs text-muted-foreground line-clamp-1">{product.description}</div>
                                            )}
                                        </td>
                                        <td className="p-4 align-middle">
                                            <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${product.quantity <= 0 ? 'border-red-200 bg-red-50 text-red-700' :
                                                    product.quantity <= 5 ? 'border-yellow-200 bg-yellow-50 text-yellow-700' :
                                                        'border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80'
                                                }`}>
                                                {product.quantity} {product.unit}
                                            </span>
                                        </td>
                                        <td className="p-4 align-middle text-right font-medium">
                                            {formatCurrency(product.price)}
                                        </td>
                                        <td className="p-4 align-middle text-right">
                                            <div className="flex justify-end gap-2">
                                                <Button size="icon" variant="ghost" onClick={() => handleEdit(product)}>
                                                    <Pencil className="h-4 w-4" />
                                                </Button>
                                                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(product.id)}>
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
