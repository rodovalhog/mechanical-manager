import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import {
    Plus,
    Search,
    Pencil,
    Trash2,
    RefreshCw,
    Car,
    User,
    Gauge,
    Camera,
    X
} from 'lucide-react'

// Types
interface Client {
    id: string
    name: string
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
    owner_name?: string
    photo?: string | null
    created_at: string
    updated_at: string
}

export default function Vehicles() {
    const [vehicles, setVehicles] = useState<Vehicle[]>([])
    const [clients, setClients] = useState<Client[]>([])
    const [searchQuery, setSearchQuery] = useState('')
    const [isDialogOpen, setIsDialogOpen] = useState(false)
    const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null)
    const [isLoading, setIsLoading] = useState(true)

    const [formData, setFormData] = useState({
        plate: '',
        model: '',
        brand: '',
        year: '',
        color: '',
        km: '',
        owner_id: '',
    })
    const [photoFile, setPhotoFile] = useState<File | null>(null)
    const [photoPreview, setPhotoPreview] = useState<string | null>(null)

    // Load data
    const loadData = useCallback(async () => {
        setIsLoading(true)
        try {
            const [vehiclesData, clientsData] = await Promise.all([
                window.db.vehicles.findAll(),
                window.db.clients.findAll(),
            ])
            setVehicles(vehiclesData)
            setClients(clientsData)
        } catch (error) {
            console.error('Error loading data:', error)
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        loadData()
    }, [loadData])

    useEffect(() => {
        if (!isDialogOpen) {
            setFormData({ plate: '', model: '', brand: '', year: '', color: '', km: '', owner_id: '' })
            setEditingVehicle(null)
            setPhotoFile(null)
            setPhotoPreview(null)
        }
    }, [isDialogOpen])

    // Filter vehicles
    const filteredVehicles = vehicles.filter(v =>
        v.plate.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.brand?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.owner_name?.toLowerCase().includes(searchQuery.toLowerCase())
    )

    // Format plate (Mercosul or old format)
    const formatPlate = (value: string) => {
        const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, '')
        if (cleaned.length <= 3) return cleaned
        if (cleaned.length <= 7) {
            // Try Mercosul format: ABC1D23
            return cleaned.slice(0, 3) + cleaned.slice(3)
        }
        return cleaned.slice(0, 7)
    }

    // Handle photo selection
    const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) {
            setPhotoFile(file)
            const reader = new FileReader()
            reader.onloadend = () => {
                setPhotoPreview(reader.result as string)
            }
            reader.readAsDataURL(file)
        }
    }

    const removePhoto = () => {
        setPhotoFile(null)
        setPhotoPreview(null)
    }

    // Handle submit
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!formData.plate || !formData.model || !formData.owner_id) {
            alert('Preencha placa, modelo e proprietário')
            return
        }

        try {
            // Save photo if exists, or keep existing photo when editing
            let photoPath = editingVehicle?.photo || null
            if (photoFile) {
                // Convert to base64 and save via IPC
                const reader = new FileReader()
                const photoData = await new Promise<string>((resolve) => {
                    reader.onloadend = () => resolve(reader.result as string)
                    reader.readAsDataURL(photoFile)
                })
                photoPath = await window.db.saveVehiclePhoto(formData.plate, photoData)
            }

            const vehicleData = {
                plate: formData.plate,
                model: formData.model,
                brand: formData.brand || null,
                year: formData.year ? parseInt(formData.year) : null,
                color: formData.color || null,
                km: formData.km ? parseInt(formData.km) : null,
                owner_id: formData.owner_id,
                photo: photoPath,
            }

            if (editingVehicle) {
                await window.db.vehicles.update(editingVehicle.id, vehicleData)
            } else {
                await window.db.vehicles.create(vehicleData)
            }
            await loadData()
            setIsDialogOpen(false)
        } catch (error) {
            console.error('Error saving vehicle:', error)
            alert('Erro ao salvar veículo')
        }
    }

    // Handle edit
    const handleEdit = (vehicle: Vehicle) => {
        setEditingVehicle(vehicle)
        setFormData({
            plate: vehicle.plate,
            model: vehicle.model,
            brand: vehicle.brand || '',
            year: vehicle.year?.toString() || '',
            color: vehicle.color || '',
            km: vehicle.km?.toString() || '',
            owner_id: vehicle.owner_id,
        })
        // Load existing photo if available
        if (vehicle.photo) {
            // Load photo via IPC to get base64
            window.db.loadPhotoAsBase64(vehicle.photo).then((base64: string) => {
                if (base64) {
                    setPhotoPreview(base64)
                }
            }).catch(() => {
                setPhotoPreview(null)
            })
        } else {
            setPhotoPreview(null)
        }
        setPhotoFile(null)
        setIsDialogOpen(true)
    }

    // Handle delete
    const handleDelete = async (id: string) => {
        if (window.confirm('Tem certeza que deseja excluir este veículo?')) {
            try {
                await window.db.vehicles.delete(id)
                await loadData()
            } catch (error) {
                console.error('Error deleting vehicle:', error)
            }
        }
    }

    // Format km
    const formatKm = (km: number | null) => {
        if (!km) return null
        return km.toLocaleString('pt-BR') + ' km'
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <Car className="h-8 w-8" />
                        Veículos
                    </h1>
                    <p className="text-muted-foreground">Gerencie os veículos cadastrados</p>
                </div>

                <div className="flex gap-2">
                    <Button variant="outline" size="icon" onClick={loadData} disabled={isLoading}>
                        <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                    </Button>

                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                <Plus className="mr-2 h-4 w-4" />
                                Novo Veículo
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[500px]">
                            <form onSubmit={handleSubmit}>
                                <DialogHeader>
                                    <DialogTitle>
                                        {editingVehicle ? 'Editar Veículo' : 'Novo Veículo'}
                                    </DialogTitle>
                                    <DialogDescription>
                                        {editingVehicle
                                            ? 'Atualize os dados do veículo.'
                                            : 'Cadastre um novo veículo.'}
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="grid gap-4 py-4">
                                    {/* Owner */}
                                    <div className="space-y-2">
                                        <Label htmlFor="owner">Proprietário *</Label>
                                        <select
                                            id="owner"
                                            value={formData.owner_id}
                                            onChange={(e) => setFormData(prev => ({ ...prev, owner_id: e.target.value }))}
                                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                            required
                                        >
                                            <option value="">Selecione o proprietário</option>
                                            {clients.map(client => (
                                                <option key={client.id} value={client.id}>{client.name}</option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Plate and Model */}
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="plate">Placa *</Label>
                                            <Input
                                                id="plate"
                                                placeholder="ABC1D23"
                                                value={formData.plate}
                                                onChange={(e) => setFormData(prev => ({ ...prev, plate: formatPlate(e.target.value) }))}
                                                maxLength={7}
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="model">Modelo *</Label>
                                            <Input
                                                id="model"
                                                placeholder="Civic, Corolla..."
                                                value={formData.model}
                                                onChange={(e) => setFormData(prev => ({ ...prev, model: e.target.value }))}
                                                required
                                            />
                                        </div>
                                    </div>

                                    {/* Brand and Year */}
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="brand">Marca</Label>
                                            <Input
                                                id="brand"
                                                placeholder="Honda, Toyota..."
                                                value={formData.brand}
                                                onChange={(e) => setFormData(prev => ({ ...prev, brand: e.target.value }))}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="year">Ano</Label>
                                            <Input
                                                id="year"
                                                type="number"
                                                placeholder="2024"
                                                min="1900"
                                                max="2100"
                                                value={formData.year}
                                                onChange={(e) => setFormData(prev => ({ ...prev, year: e.target.value }))}
                                            />
                                        </div>
                                    </div>

                                    {/* Color and KM */}
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="color">Cor</Label>
                                            <Input
                                                id="color"
                                                placeholder="Preto, Branco..."
                                                value={formData.color}
                                                onChange={(e) => setFormData(prev => ({ ...prev, color: e.target.value }))}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="km">KM Rodado</Label>
                                            <Input
                                                id="km"
                                                type="number"
                                                placeholder="50000"
                                                min="0"
                                                value={formData.km}
                                                onChange={(e) => setFormData(prev => ({ ...prev, km: e.target.value }))}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Photo Upload */}
                                <div className="space-y-2">
                                    <Label>Foto do Veículo</Label>
                                    {photoPreview ? (
                                        <div className="relative">
                                            <img
                                                src={photoPreview}
                                                alt="Preview"
                                                className="w-full h-40 object-cover rounded-lg border"
                                            />
                                            <Button
                                                type="button"
                                                variant="destructive"
                                                size="sm"
                                                className="absolute top-2 right-2"
                                                onClick={removePhoto}
                                            >
                                                <X className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    ) : (
                                        <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                                            <Camera className="h-8 w-8 text-gray-400 mb-2" />
                                            <span className="text-sm text-gray-500">Clique para adicionar foto</span>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={handlePhotoChange}
                                                className="hidden"
                                            />
                                        </label>
                                    )}
                                </div>

                                <DialogFooter>
                                    <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                                        Cancelar
                                    </Button>
                                    <Button type="submit">
                                        {editingVehicle ? 'Salvar' : 'Cadastrar'}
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
                    placeholder="Buscar por placa, modelo, marca ou proprietário..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                />
            </div>

            {/* Vehicle List */}
            {isLoading ? (
                <Card>
                    <CardContent className="flex items-center justify-center py-12">
                        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                    </CardContent>
                </Card>
            ) : filteredVehicles.length === 0 ? (
                <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12">
                        <Car className="h-12 w-12 text-muted-foreground/50 mb-4" />
                        <p className="text-muted-foreground">
                            {searchQuery ? 'Nenhum veículo encontrado.' : 'Nenhum veículo cadastrado.'}
                        </p>
                        {!searchQuery && (
                            <Button className="mt-4" onClick={() => setIsDialogOpen(true)}>
                                <Plus className="mr-2 h-4 w-4" />
                                Cadastrar primeiro veículo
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
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground w-[100px]">
                                        Placa
                                    </th>
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                                        Veículo
                                    </th>
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                                        Proprietário
                                    </th>
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                                        KM
                                    </th>
                                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                                        Cor
                                    </th>
                                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground w-[100px]">
                                        Ações
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="[&_tr:last-child]:border-0">
                                {filteredVehicles.map((vehicle) => (
                                    <tr
                                        key={vehicle.id}
                                        className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted"
                                    >
                                        <td className="p-4 align-middle font-mono font-medium">
                                            {vehicle.plate}
                                        </td>
                                        <td className="p-4 align-middle">
                                            {vehicle.brand && `${vehicle.brand} `}{vehicle.model}
                                            {vehicle.year && <span className="text-muted-foreground ml-1">({vehicle.year})</span>}
                                        </td>
                                        <td className="p-4 align-middle">
                                            <div className="flex items-center gap-2">
                                                <User className="h-3 w-3 text-muted-foreground" />
                                                {vehicle.owner_name}
                                            </div>
                                        </td>
                                        <td className="p-4 align-middle">
                                            {vehicle.km ? (
                                                <div className="flex items-center gap-2">
                                                    <Gauge className="h-3 w-3 text-muted-foreground" />
                                                    {formatKm(vehicle.km)}
                                                </div>
                                            ) : '-'}
                                        </td>
                                        <td className="p-4 align-middle">
                                            {vehicle.color ? (
                                                <div className="flex items-center gap-2">
                                                    <div
                                                        className="h-3 w-3 rounded-full border"
                                                        style={{ backgroundColor: vehicle.color.toLowerCase() }}
                                                    />
                                                    {vehicle.color}
                                                </div>
                                            ) : '-'}
                                        </td>
                                        <td className="p-4 align-middle text-right">
                                            <div className="flex justify-end gap-2">
                                                <Button size="icon" variant="ghost" onClick={() => handleEdit(vehicle)}>
                                                    <Pencil className="h-4 w-4" />
                                                </Button>
                                                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(vehicle.id)}>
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

            {/* Stats */}
            <div className="text-sm text-muted-foreground text-center">
                {filteredVehicles.length} de {vehicles.length} veículo(s)
            </div>
        </div>
    )
}
