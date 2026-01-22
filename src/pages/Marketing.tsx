import { useState, useEffect, useMemo } from 'react'
import { Megaphone, Search, Image as ImageIcon, Send, X, RefreshCw, Check, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface Client {
    id: string
    name: string
    phone: string | null
    cpf: string | null
}

export default function Marketing() {
    const [clients, setClients] = useState<Client[]>([])
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
    const [searchTerm, setSearchTerm] = useState('')
    const [messageText, setMessageText] = useState('')
    const [imageFile, setImageFile] = useState<File | null>(null)
    const [imagePreview, setImagePreview] = useState<string | null>(null)
    const [isSending, setIsSending] = useState(false)
    const [progress, setProgress] = useState({ current: 0, total: 0, success: 0, failed: 0 })
    const [isLoading, setIsLoading] = useState(true)

    // Load clients
    useEffect(() => {
        const loadClients = async () => {
            try {
                const data = await window.db.clients.findAll()
                // Filter only clients with phone
                setClients(data.filter((c: any) => c.phone))
            } catch (error) {
                console.error('Error loading clients:', error)
                toast.error('Erro ao carregar clientes')
            } finally {
                setIsLoading(false)
            }
        }
        loadClients()
    }, [])

    // Filter available clients
    const filteredClients = useMemo(() => {
        return clients.filter(client =>
            client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            client.phone?.includes(searchTerm) ||
            client.cpf?.includes(searchTerm)
        )
    }, [clients, searchTerm])

    // Selection handlers
    const toggleSelectAll = () => {
        if (selectedIds.size === filteredClients.length) {
            setSelectedIds(new Set())
        } else {
            setSelectedIds(new Set(filteredClients.map(c => c.id)))
        }
    }

    const toggleSelect = (id: string) => {
        const newSelected = new Set(selectedIds)
        if (newSelected.has(id)) {
            newSelected.delete(id)
        } else {
            newSelected.add(id)
        }
        setSelectedIds(newSelected)
    }

    // Image handler
    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) {
            setImageFile(file)
            const reader = new FileReader()
            reader.onloadend = () => {
                setImagePreview(reader.result as string)
            }
            reader.readAsDataURL(file)
        }
    }

    const removeImage = () => {
        setImageFile(null)
        setImagePreview(null)
    }

    // Send handler
    const handleSend = async () => {
        if (selectedIds.size === 0) {
            toast.error('Selecione pelo menos um cliente')
            return
        }
        if (!messageText.trim() && !imageFile) {
            toast.error('Digite uma mensagem ou selecione uma imagem')
            return
        }

        setIsSending(true)
        setProgress({ current: 0, total: selectedIds.size, success: 0, failed: 0 })

        try {
            // 1. Prepare Image if needed
            let imagePath: string | null = null
            if (imageFile && imagePreview) {
                // Save image via IPC
                imagePath = await window.db.marketing.saveImage(imagePreview)
            }

            // 2. Iterate and Send
            const targets = clients.filter(c => selectedIds.has(c.id))

            for (let i = 0; i < targets.length; i++) {
                const client = targets[i]
                if (!client.phone) continue

                try {
                    // Remove non-digits and add 55 if needed
                    let phone = client.phone.replace(/\D/g, '')
                    if (phone.length <= 11) phone = `55${phone}`

                    // Send Image or Text
                    let result
                    if (imagePath) {
                        result = await window.db.whatsapp.sendImage(phone, messageText, imagePath)
                    } else {
                        result = await window.db.whatsapp.send(phone, messageText)
                    }

                    if (result.success) {
                        setProgress(prev => ({ ...prev, current: i + 1, success: prev.success + 1 }))
                    } else {
                        console.error(`Failed to send to ${client.name}:`, result.error)
                        setProgress(prev => ({ ...prev, current: i + 1, failed: prev.failed + 1 }))
                    }
                } catch (err) {
                    console.error(`Error processing ${client.name}:`, err)
                    setProgress(prev => ({ ...prev, current: i + 1, failed: prev.failed + 1 }))
                }

                // Small delay to prevent spam flagging
                await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000))
            }

            toast.success('Envio concluído!')

            // Clear message data
            setMessageText('')
            removeImage()

        } catch (error) {
            console.error('Batch send error:', error)
            toast.error('Erro durante o envio em massa')
        } finally {
            setIsSending(false)
        }
    }

    if (isLoading) {
        return (
            <div className="flex items-center justify-center p-8">
                <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
        )
    }

    return (
        <div className="h-[calc(100vh-2rem)] flex flex-col gap-4">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <Megaphone className="h-8 w-8" />
                        Marketing e Ofertas
                    </h2>
                    <p className="text-muted-foreground">Envie promoções e avisos para seus clientes via WhatsApp</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-full min-h-0">
                {/* Left Column: Client Selection */}
                <Card className="md:col-span-1 flex flex-col min-h-0 h-full">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-lg">Selecionar Clientes</CardTitle>
                        <div className="relative">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Buscar por nome..."
                                className="pl-9"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </CardHeader>
                    <CardContent className="flex-1 min-h-0 flex flex-col gap-2 p-0 px-6 pb-6 overflow-hidden">
                        <div className="flex items-center justify-between py-2 border-b">
                            <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-gray-300"
                                    checked={filteredClients.length > 0 && selectedIds.size === filteredClients.length}
                                    onChange={toggleSelectAll}
                                />
                                Selecionar Todos ({filteredClients.length})
                            </label>
                            <span className="text-xs text-muted-foreground">
                                {selectedIds.size} selecionados
                            </span>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-2 pr-2">
                            {filteredClients.length === 0 ? (
                                <div className="text-center text-sm text-muted-foreground py-8">
                                    Nenhum cliente encontrado
                                </div>
                            ) : (
                                filteredClients.map(client => (
                                    <div
                                        key={client.id}
                                        className={cn(
                                            "flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors",
                                            selectedIds.has(client.id) ? "bg-primary/5 border-primary" : "hover:bg-muted/50"
                                        )}
                                        onClick={() => toggleSelect(client.id)}
                                    >
                                        <input
                                            type="checkbox"
                                            className="mt-1 h-4 w-4 rounded border-gray-300"
                                            checked={selectedIds.has(client.id)}
                                            onChange={() => { }} // Handle click on parent
                                        />
                                        <div className="overflow-hidden">
                                            <div className="font-medium truncate">{client.name}</div>
                                            <div className="text-xs text-muted-foreground truncate">{client.phone}</div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Right Column: Message Composer */}
                <Card className="md:col-span-2 flex flex-col h-full min-h-0">
                    <CardHeader>
                        <CardTitle className="text-lg">Criar Mensagem</CardTitle>
                        <CardDescription>Configure a mensagem que será enviada para a lista de transmissão</CardDescription>
                    </CardHeader>
                    <CardContent className="flex-1 flex flex-col gap-6">
                        <div className="flex-1">
                            <textarea
                                className="w-full h-full min-h-[200px] rounded-md border border-input bg-transparent px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                                placeholder="Digite o texto da sua oferta aqui..."
                                value={messageText}
                                onChange={(e) => setMessageText(e.target.value)}
                                disabled={isSending}
                            />
                        </div>

                        {/* Image Upload */}
                        <div>
                            <div className="mb-2 text-sm font-medium">Imagem (Opcional)</div>
                            {!imagePreview ? (
                                <div className="border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center gap-2 hover:bg-muted/50 transition-colors cursor-pointer relative">
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageChange}
                                        className="absolute inset-0 opacity-0 cursor-pointer"
                                        disabled={isSending}
                                    />
                                    <ImageIcon className="h-8 w-8 text-muted-foreground" />
                                    <span className="text-sm text-muted-foreground">Clique para selecionar uma imagem</span>
                                </div>
                            ) : (
                                <div className="relative rounded-lg border overflow-hidden w-fit max-w-full group">
                                    <img
                                        src={imagePreview}
                                        alt="Preview"
                                        className="max-h-[200px] object-contain bg-black/5"
                                    />
                                    <button
                                        onClick={removeImage}
                                        disabled={isSending}
                                        className="absolute top-2 right-2 p-1 bg-destructive text-destructive-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>
                            )}
                        </div>

                        <div className="pt-4 border-t">
                            {isSending ? (
                                <div className="space-y-2">
                                    <div className="flex justify-between text-sm">
                                        <span>Enviando... ({progress.current}/{progress.total})</span>
                                        <span className="text-muted-foreground">
                                            {Math.round((progress.current / progress.total) * 100)}%
                                        </span>
                                    </div>
                                    <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-primary transition-all duration-300"
                                            style={{ width: `${(progress.current / progress.total) * 100}%` }}
                                        />
                                    </div>
                                    <div className="flex gap-4 text-xs text-muted-foreground">
                                        <span className="text-green-600 flex items-center gap-1">
                                            <Check className="h-3 w-3" /> {progress.success} enviados
                                        </span>
                                        <span className="text-red-600 flex items-center gap-1">
                                            <AlertCircle className="h-3 w-3" /> {progress.failed} falhas
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex justify-end">
                                    <Button
                                        onClick={handleSend}
                                        disabled={selectedIds.size === 0 || (!messageText.trim() && !imageFile)}
                                        size="lg"
                                        className="w-full sm:w-auto"
                                    >
                                        <Send className="mr-2 h-4 w-4" />
                                        Enviar para {selectedIds.size} clientes
                                    </Button>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}
