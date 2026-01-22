import { useState, useEffect, useCallback, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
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
    Trash2,
    RefreshCw,
    ClipboardList,
    Car,
    User,
    Clock,
    CheckCircle,
    XCircle,
    PlayCircle,
    FileText,
    DollarSign,
    Loader2,
    Printer,
    Eye,
    MessageCircle,
    Download,
    X,
    Send,
    Check,
    Truck,
    MessageSquare,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useReactToPrint } from 'react-to-print'
import { WorkOrderPrint } from '@/components/WorkOrderPrint'
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'

// Types
interface Client {
    id: string
    name: string
    cpf: string | null
    phone: string | null
}

interface Service {
    id: string
    name: string
    description: string
    price: number
}

interface Vehicle {
    id: string
    plate: string
    model: string
    brand: string | null
    owner_id: string
    owner_name?: string
}

interface WorkOrder {
    id: string
    client_id: string
    vehicle_id: string
    status: 'DRAFT' | 'WAITING_APPROVAL' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELED'
    description: string | null
    total: number
    client_name?: string
    vehicle_plate?: string
    vehicle_model?: string
    created_at: string
    updated_at: string
    items?: WorkOrderItem[]
}

interface WorkOrderItem {
    id: string
    type: 'SERVICE' | 'PRODUCT'
    name: string
    quantity: number
    price: number
    total: number
}

interface Supplier {
    id: string
    name: string
    phone: string
    categories: string[]
}

// Status configuration
const statusConfig: Record<string, { label: string; color: string; icon: React.ComponentType<any>; next?: string }> = {
    DRAFT: { label: 'Rascunho', color: 'bg-gray-100 text-gray-700', icon: FileText, next: 'WAITING_APPROVAL' },
    WAITING_APPROVAL: { label: 'Aguardando Aprovação', color: 'bg-indigo-100 text-indigo-700', icon: MessageSquare, next: 'CONFIRMED' },
    CONFIRMED: { label: 'Confirmado', color: 'bg-blue-100 text-blue-700', icon: Clock, next: 'IN_PROGRESS' },
    IN_PROGRESS: { label: 'Em Andamento', color: 'bg-yellow-100 text-yellow-700', icon: PlayCircle, next: 'COMPLETED' },
    COMPLETED: { label: 'Concluído', color: 'bg-green-100 text-green-700', icon: CheckCircle },
    CANCELED: { label: 'Cancelado', color: 'bg-red-100 text-red-700', icon: XCircle },
}

export default function WorkOrders() {
    const [workOrders, setWorkOrders] = useState<WorkOrder[]>([])
    const [clients, setClients] = useState<Client[]>([])
    const [vehicles, setVehicles] = useState<Vehicle[]>([])
    const [services, setServices] = useState<Service[]>([])
    const [products, setProducts] = useState<any[]>([])
    const [filteredVehicles, setFilteredVehicles] = useState<Vehicle[]>([])
    const [searchQuery, setSearchQuery] = useState('')
    const [statusFilter, setStatusFilter] = useState<string>('all')
    const [isDialogOpen, setIsDialogOpen] = useState(false)
    const [isLoading, setIsLoading] = useState(true)

    // Form states
    const [showClientForm, setShowClientForm] = useState(false)
    const [showVehicleForm, setShowVehicleForm] = useState(false)
    const [cpfSearch, setCpfSearch] = useState('')
    const [isSearchingCpf, setIsSearchingCpf] = useState(false)
    const [cpfSearched, setCpfSearched] = useState(false)
    const [selectedClient, setSelectedClient] = useState<Client | null>(null)

    // Form state
    const [formData, setFormData] = useState({
        client_id: '',
        vehicle_id: '',
        description: '',
        total: '',
        items: [] as WorkOrderItem[],
    })

    // New client form state
    const [clientFormData, setClientFormData] = useState({
        name: '',
        cpf: '',
        phone: '',
        email: '',
    })

    // New vehicle form state
    const [vehicleFormData, setVehicleFormData] = useState({
        plate: '',
        model: '',
        brand: '',
        year: '',
        km: '',
    })

    // Print state
    const printRef = useRef<HTMLDivElement>(null)
    const [printData, setPrintData] = useState<{ workOrder: WorkOrder, client: Client, vehicle: Vehicle, settings: any } | null>(null)
    const [isPrinting, setIsPrinting] = useState(false)

    const [settings, setSettings] = useState<any>(null)

    const [viewOrder, setViewOrder] = useState<WorkOrder | null>(null) // State for details view
    const [sendingWhatsApp, setSendingWhatsApp] = useState(false)

    // PDF Preview modal state
    const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false)
    const [pdfPreviewImage, setPdfPreviewImage] = useState<string | null>(null)
    const [pdfPreviewFilename, setPdfPreviewFilename] = useState('')
    const [sendingPdfWhatsApp, setSendingPdfWhatsApp] = useState(false)

    // Quote Request modal state
    const [quoteDialogOpen, setQuoteDialogOpen] = useState(false)
    const [quoteOrder, setQuoteOrder] = useState<WorkOrder | null>(null)
    const [selectedQuoteItems, setSelectedQuoteItems] = useState<string[]>([])
    const [suppliers, setSuppliers] = useState<Supplier[]>([])
    const [selectedSuppliers, setSelectedSuppliers] = useState<string[]>([])
    const [quoteNotes, setQuoteNotes] = useState('')
    const [sendingQuote, setSendingQuote] = useState(false)

    const handlePrint = useReactToPrint({
        contentRef: printRef,
        onAfterPrint: () => {
            setPrintData(null)
            setIsPrinting(false)
        }
    })

    // Trigger print when data is ready and component is rendered
    useEffect(() => {
        if (printData && printRef.current && isPrinting) {
            // Small delay to ensure the component is fully rendered
            const timer = setTimeout(() => {
                handlePrint()
            }, 100)
            return () => clearTimeout(timer)
        }
    }, [printData, isPrinting, handlePrint])

    const preparePrint = (workOrder: WorkOrder) => {
        const client = clients.find(c => c.id === workOrder.client_id)
        const vehicle = vehicles.find(v => v.id === workOrder.vehicle_id)

        if (client && vehicle && settings) {
            setPrintData({ workOrder, client, vehicle, settings })
            setIsPrinting(true)

        }
    }

    // Preview Work Order as PDF in modal
    const handleDownloadPDF = async (workOrder: WorkOrder) => {
        const client = clients.find(c => c.id === workOrder.client_id)
        const vehicle = vehicles.find(v => v.id === workOrder.vehicle_id)

        if (!client || !vehicle || !settings) {
            alert('Dados incompletos para gerar o PDF.')
            return
        }

        try {
            // Set print data to render the component
            setPrintData({ workOrder, client, vehicle, settings })

            // Wait for render - longer delay to ensure DOM is ready
            await new Promise(resolve => setTimeout(resolve, 500))

            if (!printRef.current) {
                throw new Error('Componente de impressão não disponível')
            }

            // Generate canvas from the print component
            const canvas = await html2canvas(printRef.current, {
                scale: 2,
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff'
            })

            // Validate canvas dimensions
            if (!canvas || canvas.width === 0 || canvas.height === 0) {
                throw new Error('Falha ao capturar conteúdo para PDF')
            }

            // Create image for preview
            const imgData = canvas.toDataURL('image/jpeg', 0.95)
            const filename = `OS_${workOrder.id.slice(0, 8).toUpperCase()}.pdf`

            // Set preview data and open modal
            setPdfPreviewImage(imgData)
            setPdfPreviewFilename(filename)
            setPdfPreviewOpen(true)
        } catch (error: any) {
            console.error('[PDF] Error generating PDF preview:', error)
            alert(`Erro ao gerar preview do PDF: ${error.message || error}`)
        } finally {
            setPrintData(null)
        }
    }

    // Download PDF after preview
    const handleConfirmDownloadPDF = () => {
        if (!pdfPreviewImage) return

        try {
            // Create PDF from the preview image
            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'a4'
            })

            // Create an image element to get dimensions
            const img = new Image()
            img.src = pdfPreviewImage

            const pageWidth = 210 // A4 width in mm
            const imgWidth = pageWidth
            const imgHeight = (img.height * imgWidth) / img.width

            pdf.addImage(pdfPreviewImage, 'JPEG', 0, 0, imgWidth, imgHeight)
            pdf.save(pdfPreviewFilename)

            // Close modal
            setPdfPreviewOpen(false)
            setPdfPreviewImage(null)
            setPdfPreviewFilename('')
        } catch (error: any) {
            console.error('[PDF] Error downloading PDF:', error)
            alert(`Erro ao baixar PDF: ${error.message || error}`)
        }
    }

    // Close PDF preview modal
    const handleClosePdfPreview = () => {
        setPdfPreviewOpen(false)
        setPdfPreviewImage(null)
        setPdfPreviewFilename('')
    }

    // Send PDF via WhatsApp
    const handleSendPdfWhatsApp = async () => {
        if (!pdfPreviewImage || !printData) return

        const client = printData.client
        if (!client?.phone) {
            alert('Cliente não possui telefone cadastrado.')
            return
        }

        // Check WhatsApp connection
        const status = await window.db.whatsapp.status()
        if (!status.isConnected) {
            alert('WhatsApp não está conectado. Vá até a página do WhatsApp para conectar.')
            return
        }

        setSendingPdfWhatsApp(true)

        try {
            // Generate PDF from preview image
            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'a4'
            })

            const img = new Image()
            img.src = pdfPreviewImage

            const pageWidth = 210
            const imgWidth = pageWidth
            const imgHeight = (img.height * imgWidth) / img.width

            pdf.addImage(pdfPreviewImage, 'JPEG', 0, 0, imgWidth, imgHeight)

            // Get PDF as base64 data URI
            const pdfBase64 = pdf.output('datauristring')

            // Format phone number
            const phone = client.phone.replace(/\D/g, '')
            const formattedPhone = phone.length <= 11 ? `55${phone}` : phone

            const osNumber = printData.workOrder.id.slice(0, 8).toUpperCase()
            const caption = `📋 Ordem de Serviço #${osNumber}`

            const result = await window.db.whatsapp.sendFile(
                formattedPhone,
                pdfBase64,
                pdfPreviewFilename,
                caption
            )

            if (result.success) {
                alert('PDF enviado com sucesso pelo WhatsApp!')
                handleClosePdfPreview()
            } else {
                throw new Error(result.error || 'Erro ao enviar')
            }
        } catch (error: any) {
            console.error('[WhatsApp] Error sending PDF:', error)
            alert(`Erro ao enviar PDF: ${error.message || error}`)
        } finally {
            setSendingPdfWhatsApp(false)
        }
    }

    // Send Work Order as text message via WhatsApp
    const handleSendWhatsApp = async (workOrder: WorkOrder) => {
        const client = clients.find(c => c.id === workOrder.client_id)
        const vehicle = vehicles.find(v => v.id === workOrder.vehicle_id)

        if (!client?.phone) {
            alert('Cliente não possui telefone cadastrado.')
            return
        }

        // Check WhatsApp connection
        const status = await window.db.whatsapp.status()
        if (!status.isConnected) {
            alert('WhatsApp não está conectado. Vá até a página do WhatsApp para conectar.')
            return
        }

        setSendingWhatsApp(true)

        try {
            // Format work order as text message
            const osNumber = workOrder.id.slice(0, 8).toUpperCase()
            const vehicleInfo = vehicle ? `${vehicle.brand || ''} ${vehicle.model} - ${vehicle.plate}`.trim() : 'N/A'
            const statusLabels: Record<string, string> = {
                'PENDING': 'Pendente',
                'IN_PROGRESS': 'Em Andamento',
                'COMPLETED': 'Concluída',
                'CANCELLED': 'Cancelada'
            }
            const statusText = statusLabels[workOrder.status] || workOrder.status

            // Format items if available
            let itemsText = ''
            if (workOrder.items && workOrder.items.length > 0) {
                itemsText = workOrder.items.map((item: any, index: number) =>
                    `${index + 1}. ${item.name}: R$ ${item.total?.toFixed(2) || '0.00'}`
                ).join('\n')
            }

            // Build message
            const message = `
🔧 *ORDEM DE SERVIÇO #${osNumber}*

📋 *Status:* ${statusText}
🚗 *Veículo:* ${vehicleInfo}
👤 *Cliente:* ${client.name}

${workOrder.description ? `📝 *Descrição:*\n${workOrder.description}\n` : ''}
${itemsText ? `📦 *Itens/Serviços:*\n${itemsText}\n` : ''}
💰 *Total:* R$ ${(workOrder.total || 0).toFixed(2)}

---
${settings?.workshopName || 'Mechanic Manager'}
            `.trim()

            // Format phone number
            const phone = client.phone.replace(/\D/g, '')
            const formattedPhone = phone.length <= 11 ? `55${phone}` : phone

            const result = await window.db.whatsapp.send(formattedPhone, message)

            if (result.success) {
                alert('Ordem de serviço enviada com sucesso!')
            } else {
                throw new Error(result.error || 'Erro ao enviar')
            }
        } catch (error: any) {
            console.error('[WhatsApp] Error sending message:', error)
            alert(`Erro ao enviar mensagem: ${error.message || error}`)
        } finally {
            setSendingWhatsApp(false)
        }
    }

    const handleSendQuoteApproval = async (workOrder: WorkOrder) => {
        const client = clients.find(c => c.id === workOrder.client_id)
        const vehicle = vehicles.find(v => v.id === workOrder.vehicle_id)

        if (!client?.phone) {
            alert('Cliente não possui telefone cadastrado.')
            return
        }

        // Check WhatsApp connection
        const status = await window.db.whatsapp.status()
        if (!status.isConnected) {
            alert('WhatsApp não está conectado. Vá até a página do WhatsApp para conectar.')
            return
        }

        setSendingWhatsApp(true)

        try {
            const vehicleInfo = vehicle ? `${vehicle.brand || ''} ${vehicle.model} ${vehicle.plate ? `- ${vehicle.plate}` : ''}`.trim() : 'N/A'

            // Format items
            let itemsText = ''
            if (workOrder.items && workOrder.items.length > 0) {
                // Aggregate items by name
                const aggregatedItems: Record<string, { quantity: number, total: number }> = {}
                workOrder.items.forEach(item => {
                    const name = item.name.trim()
                    if (!aggregatedItems[name]) {
                        aggregatedItems[name] = { quantity: 0, total: 0 }
                    }
                    aggregatedItems[name].quantity += item.quantity
                    aggregatedItems[name].total += item.total
                })

                itemsText = Object.entries(aggregatedItems).map(([name, data]) =>
                    `- ${name} (Qtd: ${data.quantity}) - R$ ${data.total.toFixed(2)}`
                ).join('\n')
            }

            const message = `
Olá ${client.name}, segue o orçamento para o seu veículo:

🚗 *Veículo:* ${vehicleInfo}

${itemsText ? `📦 *Peças e Serviços:*\n${itemsText}\n` : ''}
💰 *Total:* R$ ${(workOrder.total || 0).toFixed(2)}

${workOrder.description ? `📝 *Observações:*\n${workOrder.description}\n` : ''}
*Para aprovar o serviço, por favor responda com SIM.*

Aguardo seu retorno!
${settings?.workshopName || 'Oficina'}
            `.trim()

            const phone = client.phone.replace(/\D/g, '')
            const formattedPhone = phone.length <= 11 ? `55${phone}` : phone

            const result = await window.db.whatsapp.send(formattedPhone, message)

            if (result.success) {
                // Update status to WAITING_APPROVAL
                await window.db.workOrders.updateStatus(workOrder.id, 'WAITING_APPROVAL')
                await loadData()
                alert('Orçamento enviado com sucesso! Status atualizado para "Aguardando Aprovação".')
            } else {
                alert('Erro ao enviar mensagem: ' + result.error)
            }
        } catch (error) {
            console.error('Error sending quote approval:', error)
            alert('Erro ao enviar orçamento')
        } finally {
            setSendingWhatsApp(false)
        }
    }

    // Load data
    const loadData = useCallback(async () => {
        setIsLoading(true)
        try {
            const [ordersData, clientsData, vehiclesData] = await Promise.all([
                window.db.workOrders.findAll(),
                window.db.clients.findAll(),
                window.db.vehicles.findAll(),
            ])
            setWorkOrders(ordersData)
            setClients(clientsData)
            setVehicles(vehiclesData)

            // Load services, products, and suppliers
            const [servicesData, productsData, suppliersData] = await Promise.all([
                window.db.services.findAll(),
                window.db.products.findAll(),
                window.db.suppliers.findAll()
            ])
            setServices(servicesData)
            setProducts(productsData)
            setSuppliers(suppliersData)

            const settingsData = await window.db.settings.get()
            setSettings(settingsData)
        } catch (error) {
            console.error('Error loading data:', error)
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        loadData()
    }, [loadData])

    // Filter vehicles when client changes
    useEffect(() => {
        if (formData.client_id) {
            const clientVehicles = vehicles.filter(v => v.owner_id === formData.client_id)
            setFilteredVehicles(clientVehicles)
            if (clientVehicles.length === 1) {
                setFormData(prev => ({ ...prev, vehicle_id: clientVehicles[0].id }))
            } else if (!clientVehicles.find(v => v.id === formData.vehicle_id)) {
                setFormData(prev => ({ ...prev, vehicle_id: '' }))
            }
        } else {
            setFilteredVehicles([])
            setFormData(prev => ({ ...prev, vehicle_id: '' }))
        }
        setShowVehicleForm(false)
    }, [formData.client_id, vehicles])

    // Reset form when dialog closes
    useEffect(() => {
        if (!isDialogOpen) {
            resetForm()
        }
    }, [isDialogOpen])

    const resetForm = () => {
        setFormData({ client_id: '', vehicle_id: '', description: '', total: '', items: [] })
        setClientFormData({ name: '', cpf: '', phone: '', email: '' })
        setVehicleFormData({ plate: '', model: '', brand: '', year: '', km: '' })
        setCpfSearch('')
        setCpfSearched(false)
        setSelectedClient(null)
        setShowClientForm(false)
        setShowVehicleForm(false)
    }

    // Filter work orders
    const filteredOrders = workOrders.filter(wo => {
        const matchesSearch =
            wo.client_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            wo.vehicle_plate?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            wo.description?.toLowerCase().includes(searchQuery.toLowerCase())
        const matchesStatus = statusFilter === 'all' || wo.status === statusFilter
        return matchesSearch && matchesStatus
    })

    // Format CPF
    const formatCpf = (value: string) => {
        const numbers = value.replace(/\D/g, '')
        return numbers
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})/, '$1-$2')
            .replace(/(-\d{2})\d+?$/, '$1')
    }

    // Search client by CPF
    const handleCpfSearch = async () => {
        if (!cpfSearch || cpfSearch.replace(/\D/g, '').length < 11) {
            alert('Digite um CPF válido com 11 dígitos')
            return
        }

        setIsSearchingCpf(true)
        setCpfSearched(true)

        try {
            const cleanCpf = cpfSearch.replace(/\D/g, '')
            const allClients = await window.db.clients.findAll()
            const found = allClients.find(c => c.cpf?.replace(/\D/g, '') === cleanCpf)

            if (found) {
                setSelectedClient(found)
                setFormData(prev => ({ ...prev, client_id: found.id }))
                setShowClientForm(false)
            } else {
                setSelectedClient(null)
                setFormData(prev => ({ ...prev, client_id: '' }))
                setClientFormData(prev => ({ ...prev, cpf: cpfSearch }))
                setShowClientForm(true)
            }
        } catch (error) {
            console.error('Error searching CPF:', error)
        } finally {
            setIsSearchingCpf(false)
        }
    }

    // Create client inline
    const handleCreateClient = async () => {
        if (!clientFormData.name) {
            alert('Preencha o nome do cliente')
            return
        }

        try {
            const newClient = await window.db.clients.create({
                name: clientFormData.name,
                cpf: clientFormData.cpf || null,
                phone: clientFormData.phone || null,
                email: clientFormData.email || null,
            })

            const updatedClients = await window.db.clients.findAll()
            setClients(updatedClients)
            setSelectedClient(newClient)
            setFormData(prev => ({ ...prev, client_id: newClient.id }))
            setShowClientForm(false)
        } catch (error) {
            console.error('Error creating client:', error)
            alert('Erro ao cadastrar cliente')
        }
    }

    // Format plate
    const formatPlate = (value: string) => {
        return value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7)
    }

    // Create vehicle inline
    const handleCreateVehicle = async () => {
        if (!vehicleFormData.plate || !vehicleFormData.model) {
            alert('Preencha placa e modelo do veículo')
            return
        }

        try {
            const newVehicle = await window.db.vehicles.create({
                plate: vehicleFormData.plate,
                model: vehicleFormData.model,
                brand: vehicleFormData.brand || null,
                color: null,
                year: vehicleFormData.year ? parseInt(vehicleFormData.year) : null,
                km: vehicleFormData.km ? parseInt(vehicleFormData.km) : null,
                owner_id: formData.client_id,
            })

            const updatedVehicles = await window.db.vehicles.findAll()
            setVehicles(updatedVehicles)
            setFormData(prev => ({ ...prev, vehicle_id: newVehicle.id }))
            setShowVehicleForm(false)
            setVehicleFormData({ plate: '', model: '', brand: '', year: '', km: '' })
        } catch (error) {
            console.error('Error creating vehicle:', error)
            alert('Erro ao cadastrar veículo')
        }
    }

    // Add item
    const addItem = (type: 'SERVICE' | 'PRODUCT', item: any) => {
        const newItem: WorkOrderItem = {
            id: crypto.randomUUID(),
            type,
            name: item.name,
            quantity: 1,
            price: item.price,
            total: item.price
        }

        setFormData(prev => {
            const newItems = [...prev.items, newItem]
            const newTotal = newItems.reduce((acc, curr) => acc + curr.total, 0)
            return {
                ...prev,
                items: newItems,
                total: newTotal.toFixed(2),
            }
        })
    }

    // Remove item
    const removeItem = (itemId: string) => {
        setFormData(prev => {
            const newItems = prev.items.filter(item => item.id !== itemId)
            const newTotal = newItems.reduce((acc, curr) => acc + curr.total, 0)
            return {
                ...prev,
                items: newItems,
                total: newTotal.toFixed(2),
            }
        })
    }

    // Create order
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!formData.client_id || !formData.vehicle_id) {
            alert('Selecione um cliente e um veículo')
            return
        }

        try {
            await window.db.workOrders.create({
                client_id: formData.client_id,
                vehicle_id: formData.vehicle_id,
                description: formData.description,
                total: formData.items.length > 0
                    ? formData.items.reduce((acc, item) => acc + item.total, 0)
                    : parseFloat(formData.total) || 0,
                items: formData.items,
            } as any)
            await loadData()
            setIsDialogOpen(false)
        } catch (error) {
            console.error('Error creating order:', error)
            alert('Erro ao criar ordem de serviço')
        }
    }

    // Update status
    const handleStatusChange = async (id: string, newStatus: string) => {
        try {
            const updatedOrder = await window.db.workOrders.updateStatus(id, newStatus as WorkOrder['status'])

            // If order is completed, send completion message and schedule follow-ups
            if (newStatus === 'COMPLETED' && updatedOrder) {
                await sendCompletionMessage(updatedOrder)
                await scheduleFollowUpMessages(updatedOrder)
            }

            await loadData()
        } catch (error) {
            console.error('Error updating status:', error)
        }
    }

    // Send completion message via WhatsApp
    const sendCompletionMessage = async (order: WorkOrder) => {
        try {
            // Get settings
            const settings = await window.db.settings.get()
            if (!settings?.completionMessage?.enabled) return

            // Get client details
            const client = clients.find(c => c.id === order.client_id)
            if (!client?.phone) {
                console.log('[Completion] Client has no phone number')
                return
            }

            // Get vehicle details
            const vehicle = vehicles.find(v => v.id === order.vehicle_id)

            // Replace variables in message
            let message = settings.completionMessage.message
                .replace(/{nome}/g, client.name)
                .replace(/{veiculo}/g, vehicle?.model || '')
                .replace(/{placa}/g, vehicle?.plate || '')
                .replace(/{servico}/g, order.description || 'serviço')

            // Create scheduled message record first
            const scheduledMsg = await window.db.scheduledMessages.create({
                work_order_id: order.id,
                client_id: order.client_id,
                phone: client.phone,
                message: message,
                type: 'COMPLETION',
                scheduled_for: new Date().toISOString(),
            })

            // Check WhatsApp status
            const status = await window.db.whatsapp.status()
            if (!status.isConnected) {
                console.log('[Completion] WhatsApp not connected, message saved as pending')
                return
            }

            // Send message
            const result = await window.db.whatsapp.send(client.phone, message)
            if (result.success) {
                await window.db.scheduledMessages.markSent(scheduledMsg.id)
                console.log('[Completion] Message sent and recorded successfully')
            } else {
                console.error('[Completion] Failed to send message:', result.error)
            }
        } catch (error) {
            console.error('[Completion] Error sending message:', error)
        }
    }

    // Schedule follow-up messages (7 days, 30 days, 6 months)
    const scheduleFollowUpMessages = async (order: WorkOrder) => {
        try {
            // Get settings
            const settings = await window.db.settings.get()
            if (!settings?.followUpMessages) return

            // Get client details
            const client = clients.find(c => c.id === order.client_id)
            if (!client?.phone) {
                console.log('[Schedule] Client has no phone number, skipping scheduling')
                return
            }

            // Get vehicle details
            const vehicle = vehicles.find(v => v.id === order.vehicle_id)

            const now = new Date()

            // Helper to replace message variables
            const replaceVariables = (msg: string) => {
                return msg
                    .replace(/{nome}/g, client.name)
                    .replace(/{veiculo}/g, vehicle?.model || '')
                    .replace(/{placa}/g, vehicle?.plate || '')
                    .replace(/{servico}/g, order.description || 'serviço')
            }

            // Get preferred time or default to 9:00
            const [hours, minutes] = (settings.preferredSendTime || '09:00').split(':').map(Number)

            // Helper to set time
            const setScheduledTime = (date: Date) => {
                date.setHours(hours || 9, minutes || 0, 0, 0)
                return date
            }

            // Schedule 7-day message (now configurable)
            if (settings.followUpMessages.day7?.enabled) {
                const delay = settings.followUpMessages.day7.delayDays || 7
                const scheduledTime = new Date(now)
                scheduledTime.setDate(scheduledTime.getDate() + delay)
                setScheduledTime(scheduledTime)

                await window.db.scheduledMessages.create({
                    work_order_id: order.id,
                    client_id: order.client_id,
                    phone: client.phone,
                    message: replaceVariables(settings.followUpMessages.day7.message),
                    type: 'DAY_7',
                    scheduled_for: scheduledTime.toISOString(),
                })
                console.log(`[Schedule] Scheduled message 1 (${delay} days) for`, scheduledTime.toLocaleDateString())
            }

            // Schedule 30-day message (now configurable)
            if (settings.followUpMessages.day30?.enabled) {
                const delay = settings.followUpMessages.day30.delayDays || 30
                const scheduledTime = new Date(now)
                scheduledTime.setDate(scheduledTime.getDate() + delay)
                setScheduledTime(scheduledTime)

                await window.db.scheduledMessages.create({
                    work_order_id: order.id,
                    client_id: order.client_id,
                    phone: client.phone,
                    message: replaceVariables(settings.followUpMessages.day30.message),
                    type: 'DAY_30',
                    scheduled_for: scheduledTime.toISOString(),
                })
                console.log(`[Schedule] Scheduled message 2 (${delay} days) for`, scheduledTime.toLocaleDateString())
            }

            // Schedule 6-month message (now configurable)
            if (settings.followUpMessages.month6?.enabled) {
                const delay = settings.followUpMessages.month6.delayDays || 180
                const scheduledTime = new Date(now)
                scheduledTime.setDate(scheduledTime.getDate() + delay)
                setScheduledTime(scheduledTime)

                await window.db.scheduledMessages.create({
                    work_order_id: order.id,
                    client_id: order.client_id,
                    phone: client.phone,
                    message: replaceVariables(settings.followUpMessages.month6.message),
                    type: 'MONTH_6',
                    scheduled_for: scheduledTime.toISOString(),
                })
                console.log(`[Schedule] Scheduled message 3 (${delay} days) for`, scheduledTime.toLocaleDateString())
            }

            console.log('[Schedule] Follow-up messages scheduled successfully')
        } catch (error) {
            console.error('[Schedule] Error scheduling messages:', error)
        }
    }

    // Delete order
    const handleDelete = async (id: string) => {
        if (window.confirm('Tem certeza que deseja excluir esta ordem de serviço?')) {
            try {
                await window.db.workOrders.delete(id)
                await loadData()
            } catch (error) {
                console.error('Error deleting order:', error)
            }
        }
    }

    // Open quote request dialog
    const openQuoteDialog = (order: WorkOrder) => {
        setQuoteOrder(order)
        setQuoteNotes('') // Reset notes

        // Pre-select all product items
        const productItems = order.items?.filter(item => item.type === 'PRODUCT') || []
        setSelectedQuoteItems(productItems.map(item => item.id))

        // Pre-select suppliers that have 'geral' category
        const generalSuppliers = suppliers.filter(s => s.categories?.includes('geral'))
        setSelectedSuppliers(generalSuppliers.map(s => s.id))

        setQuoteDialogOpen(true)
    }

    // Generate quote message
    const generateQuoteMessage = (items: WorkOrderItem[], order: WorkOrder) => {
        const vehicle = vehicles.find(v => v.id === order.vehicle_id)

        // Aggregate items by name
        const aggregatedItems: Record<string, number> = {}
        items.forEach(item => {
            const name = item.name.trim()
            aggregatedItems[name] = (aggregatedItems[name] || 0) + item.quantity
        })

        const itemsList = Object.entries(aggregatedItems)
            .map(([name, quantity]) => `- ${name} (Qtd: ${quantity})`)
            .join('\n')

        let message = `Olá, gostaria de solicitar orçamento para:

Veículo: ${vehicle?.brand || ''} ${vehicle?.model || ''}

Peças:
${itemsList}`

        if (quoteNotes.trim()) {
            message += `\n\nObservações:\n${quoteNotes}`
        }

        message += `\n\nAguardo retorno.`

        return message
    }

    // Send quote to suppliers
    const sendQuoteToSuppliers = async () => {
        if (!quoteOrder || selectedQuoteItems.length === 0 || selectedSuppliers.length === 0) return

        // Check WhatsApp connection
        const status = await window.db.whatsapp.status()
        if (!status.isConnected) {
            alert('WhatsApp não está conectado. Vá até a página do WhatsApp para conectar.')
            return
        }

        setSendingQuote(true)

        const selectedItems = quoteOrder.items?.filter(item => selectedQuoteItems.includes(item.id)) || []
        const message = generateQuoteMessage(selectedItems, quoteOrder)

        let successCount = 0
        let failCount = 0

        for (const supplierId of selectedSuppliers) {
            const supplier = suppliers.find(s => s.id === supplierId)
            if (!supplier) continue

            try {
                const phone = supplier.phone.replace(/\D/g, '')
                const formattedPhone = phone.length <= 11 ? `55${phone}` : phone

                const result = await window.db.whatsapp.send(formattedPhone, message)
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

        setSendingQuote(false)

        if (successCount > 0) {
            alert(`Orçamento enviado para ${successCount} fornecedor(es)!`)
        }
        if (failCount > 0) {
            alert(`Falha ao enviar para ${failCount} fornecedor(es)`)
        }

        // Reset and close
        setQuoteDialogOpen(false)
        setQuoteOrder(null)
        setSelectedQuoteItems([])
        setSelectedSuppliers([])
    }

    // Format currency
    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
    }

    // Format date
    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('pt-BR', {
            day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
        })
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <ClipboardList className="h-8 w-8" />
                        Ordens de Serviço
                    </h1>
                    <p className="text-muted-foreground">Gerencie as ordens de serviço da oficina</p>
                </div>

                <div className="flex gap-2">
                    <Button variant="outline" size="icon" onClick={loadData} disabled={isLoading}>
                        <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                    </Button>

                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                <Plus className="mr-2 h-4 w-4" />
                                Nova OS
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
                            <form onSubmit={handleSubmit}>
                                <DialogHeader>
                                    <DialogTitle>Nova Ordem de Serviço</DialogTitle>
                                    <DialogDescription>
                                        Busque o cliente por CPF para criar uma nova OS.
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="grid gap-4 py-4">
                                    {/* Step 1: CPF Search */}
                                    <div className="space-y-2">
                                        <Label>Buscar Cliente por CPF</Label>
                                        <div className="flex gap-2">
                                            <Input
                                                placeholder="000.000.000-00"
                                                value={cpfSearch}
                                                onChange={(e) => {
                                                    setCpfSearch(formatCpf(e.target.value))
                                                    if (cpfSearched) {
                                                        setCpfSearched(false)
                                                        setSelectedClient(null)
                                                        setShowClientForm(false)
                                                    }
                                                }}
                                                maxLength={14}
                                                disabled={!!selectedClient}
                                            />
                                            <Button
                                                type="button"
                                                onClick={handleCpfSearch}
                                                disabled={isSearchingCpf || !!selectedClient}
                                            >
                                                {isSearchingCpf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                                            </Button>
                                            {selectedClient && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => {
                                                        setCpfSearch('')
                                                        setCpfSearched(false)
                                                        setSelectedClient(null)
                                                        setFormData(prev => ({ ...prev, client_id: '', vehicle_id: '' }))
                                                        setShowClientForm(false)
                                                    }}
                                                >
                                                    Limpar
                                                </Button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Client Found */}
                                    {selectedClient && (
                                        <Card className="border-green-200 bg-green-50">
                                            <CardContent className="py-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                                                        <User className="h-5 w-5 text-green-600" />
                                                    </div>
                                                    <div>
                                                        <p className="font-medium">{selectedClient.name}</p>
                                                        <p className="text-xs text-muted-foreground">
                                                            CPF: {selectedClient.cpf} {selectedClient.phone && `• ${selectedClient.phone}`}
                                                        </p>
                                                    </div>
                                                    <CheckCircle className="h-5 w-5 text-green-600 ml-auto" />
                                                </div>
                                            </CardContent>
                                        </Card>
                                    )}

                                    {/* Client Not Found - Show Form */}
                                    {cpfSearched && !selectedClient && showClientForm && (
                                        <Card className="border-dashed border-yellow-300 bg-yellow-50/50">
                                            <CardHeader className="py-3">
                                                <CardTitle className="text-sm flex items-center gap-2">
                                                    <User className="h-4 w-4" />
                                                    Cliente não encontrado - Cadastrar novo
                                                </CardTitle>
                                            </CardHeader>
                                            <CardContent className="space-y-3 py-0 pb-3">
                                                <div className="space-y-1">
                                                    <Label htmlFor="c-name" className="text-xs">Nome *</Label>
                                                    <Input
                                                        id="c-name"
                                                        placeholder="Nome completo"
                                                        value={clientFormData.name}
                                                        onChange={(e) => setClientFormData(prev => ({ ...prev, name: e.target.value }))}
                                                        className="h-8"
                                                    />
                                                </div>
                                                <div className="grid grid-cols-2 gap-3">
                                                    <div className="space-y-1">
                                                        <Label htmlFor="c-cpf" className="text-xs">CPF</Label>
                                                        <Input
                                                            id="c-cpf"
                                                            value={clientFormData.cpf}
                                                            onChange={(e) => setClientFormData(prev => ({ ...prev, cpf: formatCpf(e.target.value) }))}
                                                            className="h-8"
                                                            disabled
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <Label htmlFor="c-phone" className="text-xs">Telefone</Label>
                                                        <Input
                                                            id="c-phone"
                                                            placeholder="(11) 99999-9999"
                                                            value={clientFormData.phone}
                                                            onChange={(e) => setClientFormData(prev => ({ ...prev, phone: e.target.value }))}
                                                            className="h-8"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="flex gap-2 pt-2">
                                                    <Button type="button" size="sm" onClick={handleCreateClient}>
                                                        Cadastrar Cliente
                                                    </Button>
                                                    <Button type="button" size="sm" variant="outline" onClick={() => setShowClientForm(false)}>
                                                        Cancelar
                                                    </Button>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    )}

                                    {/* Step 2: Vehicle Select (only after client selected) */}
                                    {selectedClient && (
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <Label htmlFor="vehicle">Veículo *</Label>
                                                {!showVehicleForm && (
                                                    <Button
                                                        type="button"
                                                        variant="link"
                                                        size="sm"
                                                        className="h-auto p-0 text-xs"
                                                        onClick={() => setShowVehicleForm(true)}
                                                    >
                                                        <Plus className="h-3 w-3 mr-1" />
                                                        Cadastrar novo veículo
                                                    </Button>
                                                )}
                                            </div>

                                            {!showVehicleForm ? (
                                                <>
                                                    <select
                                                        id="vehicle"
                                                        value={formData.vehicle_id}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, vehicle_id: e.target.value }))}
                                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                                        required
                                                    >
                                                        <option value="">
                                                            {filteredVehicles.length === 0 ? 'Nenhum veículo cadastrado' : 'Selecione um veículo'}
                                                        </option>
                                                        {filteredVehicles.map(vehicle => (
                                                            <option key={vehicle.id} value={vehicle.id}>
                                                                {vehicle.plate} - {vehicle.brand ? `${vehicle.brand} ` : ''}{vehicle.model}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    {filteredVehicles.length === 0 && (
                                                        <p className="text-xs text-muted-foreground">
                                                            Este cliente não possui veículos cadastrados.
                                                            <Button
                                                                type="button"
                                                                variant="link"
                                                                size="sm"
                                                                className="h-auto p-0 ml-1 text-xs"
                                                                onClick={() => setShowVehicleForm(true)}
                                                            >
                                                                Cadastrar agora
                                                            </Button>
                                                        </p>
                                                    )}
                                                </>
                                            ) : (
                                                <Card className="border-dashed">
                                                    <CardHeader className="py-3">
                                                        <CardTitle className="text-sm flex items-center gap-2">
                                                            <Car className="h-4 w-4" />
                                                            Novo Veículo
                                                        </CardTitle>
                                                    </CardHeader>
                                                    <CardContent className="space-y-3 py-0 pb-3">
                                                        <div className="grid grid-cols-2 gap-3">
                                                            <div className="space-y-1">
                                                                <Label htmlFor="v-plate" className="text-xs">Placa *</Label>
                                                                <Input
                                                                    id="v-plate"
                                                                    placeholder="ABC1D23"
                                                                    value={vehicleFormData.plate}
                                                                    onChange={(e) => setVehicleFormData(prev => ({ ...prev, plate: formatPlate(e.target.value) }))}
                                                                    maxLength={7}
                                                                    className="h-8"
                                                                />
                                                            </div>
                                                            <div className="space-y-1">
                                                                <Label htmlFor="v-model" className="text-xs">Modelo *</Label>
                                                                <Input
                                                                    id="v-model"
                                                                    placeholder="Civic, Corolla..."
                                                                    value={vehicleFormData.model}
                                                                    onChange={(e) => setVehicleFormData(prev => ({ ...prev, model: e.target.value }))}
                                                                    className="h-8"
                                                                />
                                                            </div>
                                                        </div>
                                                        <div className="grid grid-cols-3 gap-3">
                                                            <div className="space-y-1">
                                                                <Label htmlFor="v-brand" className="text-xs">Marca</Label>
                                                                <Input
                                                                    id="v-brand"
                                                                    placeholder="Honda"
                                                                    value={vehicleFormData.brand}
                                                                    onChange={(e) => setVehicleFormData(prev => ({ ...prev, brand: e.target.value }))}
                                                                    className="h-8"
                                                                />
                                                            </div>
                                                            <div className="space-y-1">
                                                                <Label htmlFor="v-year" className="text-xs">Ano</Label>
                                                                <Input
                                                                    id="v-year"
                                                                    type="number"
                                                                    placeholder="2024"
                                                                    value={vehicleFormData.year}
                                                                    onChange={(e) => setVehicleFormData(prev => ({ ...prev, year: e.target.value }))}
                                                                    className="h-8"
                                                                />
                                                            </div>
                                                            <div className="space-y-1">
                                                                <Label htmlFor="v-km" className="text-xs">KM</Label>
                                                                <Input
                                                                    id="v-km"
                                                                    type="number"
                                                                    placeholder="50000"
                                                                    value={vehicleFormData.km}
                                                                    onChange={(e) => setVehicleFormData(prev => ({ ...prev, km: e.target.value }))}
                                                                    className="h-8"
                                                                />
                                                            </div>
                                                        </div>
                                                        <div className="flex gap-2 pt-2">
                                                            <Button type="button" size="sm" onClick={handleCreateVehicle}>
                                                                Cadastrar Veículo
                                                            </Button>
                                                            <Button type="button" size="sm" variant="outline" onClick={() => setShowVehicleForm(false)}>
                                                                Cancelar
                                                            </Button>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            )}
                                        </div>
                                    )}

                                    {/* Step 3: Service Details (only after vehicle selected) */}
                                    {selectedClient && formData.vehicle_id && (
                                        <>
                                            {/* Items Section */}
                                            <div className="space-y-3 border rounded-md p-3 bg-white/50">
                                                <div className="flex items-center justify-between">
                                                    <h3 className="font-medium text-sm flex items-center gap-2">
                                                        <span>Itens da OS</span>
                                                        <span className="text-xs font-normal text-muted-foreground">
                                                            {formData.items.length} item(ns)
                                                        </span>
                                                    </h3>
                                                </div>

                                                {/* Add Item Buttons */}
                                                <div className="grid grid-cols-2 gap-2">
                                                    <select
                                                        className="flex h-9 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                                        onChange={(e) => {
                                                            const s = services.find(x => x.id === e.target.value);
                                                            if (s) addItem('SERVICE', s);
                                                            e.target.value = "";
                                                        }}
                                                        disabled={services.length === 0}
                                                    >
                                                        <option value="">+ Adicionar Serviço</option>
                                                        {services.map(s => <option value={s.id} key={s.id}>{s.name} - R$ {s.price.toFixed(2)}</option>)}
                                                    </select>

                                                    <select
                                                        className="flex h-9 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                                        onChange={(e) => {
                                                            const p = products.find(x => x.id === e.target.value);
                                                            if (p) addItem('PRODUCT', p);
                                                            e.target.value = "";
                                                        }}
                                                        disabled={products.length === 0}
                                                    >
                                                        <option value="">+ Adicionar Peça</option>
                                                        {products.map(p => <option value={p.id} key={p.id}>{p.name} - R$ {p.price.toFixed(2)}</option>)}
                                                    </select>
                                                </div>

                                                {/* List */}
                                                <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                                                    {formData.items.length === 0 ? (
                                                        <div className="text-center py-6 text-muted-foreground border-2 border-dashed rounded-lg bg-slate-50/50">
                                                            Nenhum item adicionado à ordem de serviço.
                                                            <br />
                                                            <span className="text-xs">Adicione serviços ou peças acima.</span>
                                                        </div>
                                                    ) : (
                                                        formData.items.map((item) => (
                                                            <div key={item.id} className="flex justify-between items-center text-sm p-2 bg-white rounded border shadow-sm">
                                                                <div>
                                                                    <div className="font-medium">{item.name}</div>
                                                                    <div className="flex items-center gap-2">
                                                                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${item.type === 'SERVICE' ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'}`}>
                                                                            {item.type === 'SERVICE' ? 'SERVIÇO' : 'PEÇA'}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-3">
                                                                    <div className="font-semibold">R$ {item.total.toFixed(2)}</div>
                                                                    <Button
                                                                        type="button"
                                                                        size="icon"
                                                                        variant="ghost"
                                                                        className="h-7 w-7 text-muted-foreground hover:text-red-600 hover:bg-red-50 rounded-full"
                                                                        onClick={() => removeItem(item.id)}
                                                                    >
                                                                        <Trash2 className="h-3.5 w-3.5" />
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>

                                                {/* Totals */}
                                                <div className="flex justify-between items-center pt-3 border-t mt-2">
                                                    <div className="text-sm font-medium">Total Geral</div>
                                                    <div className="text-xl font-bold text-primary">
                                                        R$ {parseFloat(formData.total || '0').toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <Label htmlFor="description">Observações (Opcional)</Label>
                                                <Textarea
                                                    id="description"
                                                    placeholder="Observações adicionais sobre o serviço..."
                                                    value={formData.description}
                                                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                                                    rows={2}
                                                />
                                            </div>
                                        </>
                                    )}
                                </div>

                                <DialogFooter>
                                    <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                                        Cancelar
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={!formData.client_id || !formData.vehicle_id || showClientForm || showVehicleForm}
                                    >
                                        Criar OS
                                    </Button>
                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        placeholder="Buscar por cliente, placa ou descrição..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                    />
                </div>

                <div className="flex gap-2 flex-wrap">
                    <Button variant={statusFilter === 'all' ? 'default' : 'outline'} size="sm" onClick={() => setStatusFilter('all')}>
                        Todas
                    </Button>
                    {Object.entries(statusConfig).map(([key, config]) => (
                        <Button key={key} variant={statusFilter === key ? 'default' : 'outline'} size="sm" onClick={() => setStatusFilter(key)}>
                            {config.label}
                        </Button>
                    ))}
                </div>
            </div>

            {/* Order List */}
            {isLoading ? (
                <Card>
                    <CardContent className="flex items-center justify-center py-12">
                        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                    </CardContent>
                </Card>
            ) : filteredOrders.length === 0 ? (
                <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12">
                        <ClipboardList className="h-12 w-12 text-muted-foreground/50 mb-4" />
                        <p className="text-muted-foreground">
                            {searchQuery || statusFilter !== 'all' ? 'Nenhuma ordem de serviço encontrada.' : 'Nenhuma ordem de serviço cadastrada.'}
                        </p>
                        {!searchQuery && statusFilter === 'all' && (
                            <Button className="mt-4" onClick={() => setIsDialogOpen(true)}>
                                <Plus className="mr-2 h-4 w-4" />
                                Criar primeira OS
                            </Button>
                        )}
                    </CardContent>
                </Card>
            ) : (
                <div className="grid gap-4">
                    {filteredOrders.map((order) => {
                        const status = statusConfig[order.status]
                        const StatusIcon = status.icon

                        return (
                            <Card key={order.id} className="hover:border-primary/50 transition-colors">
                                <CardHeader className="pb-2">
                                    <div className="flex items-start justify-between">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                                                    <StatusIcon className="h-3 w-3" />
                                                    {status.label}
                                                </span>
                                                <span className="text-xs text-muted-foreground">
                                                    #{order.id.slice(0, 8).toUpperCase()}
                                                </span>
                                            </div>
                                            <CardTitle className="text-lg flex items-center gap-2">
                                                <User className="h-4 w-4" />
                                                {order.client_name}
                                            </CardTitle>
                                            <CardDescription className="flex items-center gap-2">
                                                <Car className="h-3 w-3" />
                                                {order.vehicle_plate} - {order.vehicle_model}
                                            </CardDescription>
                                        </div>

                                        <div className="text-right space-y-2">
                                            <div className="font-bold text-lg flex items-center gap-1 justify-end">
                                                <DollarSign className="h-4 w-4" />
                                                {formatCurrency(order.total)}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {formatDate(order.created_at)}
                                            </div>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    {order.description && (
                                        <p className="text-sm text-muted-foreground mb-4">{order.description}</p>
                                    )}

                                    {/* Items List in Card */}
                                    {order.items && order.items.length > 0 && (
                                        <div className="mb-4 space-y-1">
                                            {order.items.slice(0, 3).map((item, idx) => (
                                                <div key={idx} className="text-sm flex justify-between">
                                                    <span>{item.quantity}x {item.name}</span>
                                                    <span className="text-muted-foreground">{formatCurrency(item.total)}</span>
                                                </div>
                                            ))}
                                            {order.items.length > 3 && (
                                                <p className="text-xs text-muted-foreground pt-1">
                                                    + {order.items.length - 3} itens...
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex gap-2">
                                            {/* Custom Actions based on Status */}
                                            {order.status === 'DRAFT' ? (
                                                <Button size="sm" onClick={() => handleSendQuoteApproval(order)} className="gap-2 bg-indigo-600 hover:bg-indigo-700">
                                                    <Send className="h-4 w-4" />
                                                    Enviar Orçamento
                                                </Button>
                                            ) : order.status === 'WAITING_APPROVAL' ? (
                                                <>
                                                    <Button size="sm" onClick={() => handleStatusChange(order.id, 'CONFIRMED')} className="gap-2 bg-green-600 hover:bg-green-700">
                                                        <Check className="h-4 w-4" />
                                                        Aprovar Serviço
                                                    </Button>
                                                    <Button size="sm" variant="outline" onClick={() => handleSendQuoteApproval(order)} title="Reenviar Orçamento">
                                                        <RefreshCw className="h-3 w-3" />
                                                    </Button>
                                                </>
                                            ) : status.next && (
                                                <Button size="sm" onClick={() => handleStatusChange(order.id, status.next!)}>
                                                    Avançar para {statusConfig[status.next].label}
                                                </Button>
                                            )}
                                            {order.status !== 'CANCELED' && order.status !== 'COMPLETED' && (
                                                <Button size="sm" variant="outline" onClick={() => handleStatusChange(order.id, 'CANCELED')}>
                                                    Cancelar
                                                </Button>
                                            )}
                                        </div>



                                        <div className="flex gap-1">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => openQuoteDialog(order)}
                                                className="gap-2"
                                            >
                                                <Truck className="h-4 w-4" />
                                                Solicitar Orçamento
                                            </Button>
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                onClick={() => setViewOrder(order)}
                                                title="Ver Detalhes"
                                            >
                                                <Eye className="h-4 w-4" />
                                            </Button>
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                onClick={() => preparePrint(order)}
                                                title="Imprimir OS"
                                            >
                                                <Printer className="h-4 w-4" />
                                            </Button>
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                onClick={() => handleDownloadPDF(order)}
                                                title="Baixar PDF"
                                            >
                                                <Download className="h-4 w-4" />
                                            </Button>
                                            <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(order.id)}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        )
                    })}
                </div>
            )}


            {/* Details Dialog */}
            <Dialog open={!!viewOrder} onOpenChange={(open) => !open && setViewOrder(null)}>
                <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <ClipboardList className="h-5 w-5" />
                            Detalhes da Ordem de Serviço
                            {viewOrder && (
                                <span className="text-sm font-normal text-muted-foreground ml-2">
                                    #{viewOrder.id.slice(0, 8).toUpperCase()}
                                </span>
                            )}
                        </DialogTitle>
                    </DialogHeader>

                    {viewOrder && (
                        <div className="space-y-6 py-4">
                            {/* Status and Date */}
                            <div className="flex items-center justify-between bg-muted/50 p-4 rounded-lg">
                                <div className="flex items-center gap-2">
                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusConfig[viewOrder.status].color}`}>
                                        {statusConfig[viewOrder.status].label}
                                    </span>
                                    <span className="text-sm text-muted-foreground">
                                        {formatDate(viewOrder.created_at)}
                                    </span>
                                </div>
                                <div className="text-lg font-bold flex items-center gap-1">
                                    <DollarSign className="h-4 w-4" />
                                    {formatCurrency(viewOrder.total)}
                                </div>
                            </div>

                            {/* Client and Vehicle Info */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Card>
                                    <CardHeader className="py-3">
                                        <CardTitle className="text-sm font-medium flex items-center gap-2">
                                            <User className="h-4 w-4" />
                                            Cliente
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="py-3 text-sm">
                                        <p className="font-semibold">{viewOrder.client_name}</p>
                                        {/* We might need to fetch full client details if not all in viewOrder, but currently we rely on what we have or could fetch on open. 
                                            For now, let's show what we have in the listing logic (which seems to be joined data).
                                            Wait, `workOrders` state has `client_name`. To get phone etc for this view we might need to look up the client from `clients` array.
                                        */}
                                        {clients.find(c => c.id === viewOrder.client_id)?.phone && (
                                            <p className="text-muted-foreground">{clients.find(c => c.id === viewOrder.client_id)?.phone}</p>
                                        )}
                                        {clients.find(c => c.id === viewOrder.client_id)?.cpf && (
                                            <p className="text-muted-foreground">CPF: {clients.find(c => c.id === viewOrder.client_id)?.cpf}</p>
                                        )}
                                    </CardContent>
                                </Card>
                                <Card>
                                    <CardHeader className="py-3">
                                        <CardTitle className="text-sm font-medium flex items-center gap-2">
                                            <Car className="h-4 w-4" />
                                            Veículo
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="py-3 text-sm">
                                        <p className="font-semibold">{viewOrder.vehicle_model}</p>
                                        <p className="text-muted-foreground">{viewOrder.vehicle_plate}</p>
                                    </CardContent>
                                </Card>
                            </div>

                            {/* Description */}
                            {viewOrder.description && (
                                <div className="space-y-2">
                                    <Label>Descrição / Diagnóstico</Label>
                                    <div className="bg-muted p-3 rounded-md text-sm whitespace-pre-wrap">
                                        {viewOrder.description}
                                    </div>
                                </div>
                            )}

                            {/* Items */}
                            <div className="space-y-2">
                                <Label>Serviços e Peças</Label>
                                <div className="border rounded-md overflow-hidden">
                                    <table className="w-full text-sm">
                                        <thead className="bg-muted">
                                            <tr>
                                                <th className="text-left py-2 px-3 font-medium">Item</th>
                                                <th className="text-center py-2 px-3 font-medium w-20">Qtd</th>
                                                <th className="text-right py-2 px-3 font-medium w-24">Preço</th>
                                                <th className="text-right py-2 px-3 font-medium w-24">Total</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {viewOrder.items && viewOrder.items.length > 0 ? (
                                                viewOrder.items.map((item, idx) => (
                                                    <tr key={idx}>
                                                        <td className="py-2 px-3">
                                                            <div className="font-medium">{item.name}</div>
                                                            <div className="text-xs text-muted-foreground capitalize">
                                                                {item.type === 'SERVICE' ? 'Serviço' : 'Produto'}
                                                            </div>
                                                        </td>
                                                        <td className="py-2 px-3 text-center">{item.quantity}</td>
                                                        <td className="py-2 px-3 text-right">{formatCurrency(item.price)}</td>
                                                        <td className="py-2 px-3 text-right">{formatCurrency(item.total)}</td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan={4} className="py-4 text-center text-muted-foreground italic">
                                                        Nenhum item detalhado.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                        <tfoot className="bg-muted/50 font-medium">
                                            <tr>
                                                <td colSpan={3} className="py-2 px-3 text-right">Total</td>
                                                <td className="py-2 px-3 text-right">{formatCurrency(viewOrder.total)}</td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    <DialogFooter className="gap-2 sm:gap-0 flex-wrap">
                        <Button variant="outline" onClick={() => setViewOrder(null)}>
                            Fechar
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => viewOrder && openQuoteDialog(viewOrder)}
                        >
                            <Truck className="mr-2 h-4 w-4" />
                            Solicitar Orçamento
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => viewOrder && handleSendWhatsApp(viewOrder)}
                            disabled={sendingWhatsApp}
                        >
                            {sendingWhatsApp ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                                <MessageCircle className="mr-2 h-4 w-4" />
                            )}
                            Enviar por WhatsApp
                        </Button>
                        <Button onClick={() => viewOrder && handleDownloadPDF(viewOrder)} variant="outline">
                            <Download className="mr-2 h-4 w-4" />
                            Baixar PDF
                        </Button>
                        <Button onClick={() => viewOrder && preparePrint(viewOrder)}>
                            <Printer className="mr-2 h-4 w-4" />
                            Imprimir
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Stats */}
            <div className="text-sm text-muted-foreground text-center">
                {filteredOrders.length} de {workOrders.length} ordem(ns) de serviço
            </div>

            {/* PDF Preview Modal */}
            <Dialog open={pdfPreviewOpen} onOpenChange={handleClosePdfPreview}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Eye className="h-5 w-5" />
                            Preview da Ordem de Serviço
                        </DialogTitle>
                        <DialogDescription>
                            Visualize o documento antes de fazer o download
                        </DialogDescription>
                    </DialogHeader>

                    {/* PDF Preview Image */}
                    <div className="mt-4 border rounded-lg overflow-hidden bg-gray-100">
                        {pdfPreviewImage && (
                            <img
                                src={pdfPreviewImage}
                                alt="Preview do PDF"
                                className="w-full h-auto"
                            />
                        )}
                    </div>

                    <DialogFooter className="mt-4 gap-2">
                        <Button variant="outline" onClick={handleClosePdfPreview}>
                            <X className="mr-2 h-4 w-4" />
                            Fechar
                        </Button>
                        <Button
                            variant="outline"
                            onClick={handleSendPdfWhatsApp}
                            disabled={sendingPdfWhatsApp}
                        >
                            {sendingPdfWhatsApp ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                                <MessageCircle className="mr-2 h-4 w-4" />
                            )}
                            Enviar por WhatsApp
                        </Button>
                        <Button onClick={handleConfirmDownloadPDF}>
                            <Download className="mr-2 h-4 w-4" />
                            Baixar PDF
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Quote Request Dialog */}
            <Dialog open={quoteDialogOpen} onOpenChange={(open) => {
                setQuoteDialogOpen(open)
                if (!open) setQuoteOrder(null)
            }}>
                <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Truck className="h-5 w-5" />
                            Solicitar Orçamento {quoteOrder?.id ? `#${quoteOrder.id.slice(0, 8).toUpperCase()}` : ''}
                        </DialogTitle>
                        <DialogDescription>
                            Selecione os itens e fornecedores para enviar a solicitação via WhatsApp
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-6 py-4">
                        {/* Selected Items */}
                        <div className="space-y-3">
                            <Label className="text-sm font-medium">Itens para orçamento</Label>
                            {quoteOrder?.items?.filter(item => item.type === 'PRODUCT').length === 0 ? (
                                <p className="text-sm text-muted-foreground">Nenhum produto na OS.</p>
                            ) : (
                                <div className="grid gap-2 max-h-[150px] overflow-y-auto">
                                    {quoteOrder?.items?.filter(item => item.type === 'PRODUCT').map(item => (
                                        <div
                                            key={item.id}
                                            className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${selectedQuoteItems.includes(item.id)
                                                ? 'border-primary bg-primary/5'
                                                : 'hover:bg-muted'
                                                }`}
                                            onClick={() => {
                                                setSelectedQuoteItems(prev =>
                                                    prev.includes(item.id)
                                                        ? prev.filter(id => id !== item.id)
                                                        : [...prev, item.id]
                                                )
                                            }}
                                        >
                                            <div
                                                className="flex items-center justify-center h-4 w-4 rounded-sm border border-primary"
                                                style={{ backgroundColor: selectedQuoteItems.includes(item.id) ? 'hsl(var(--primary))' : 'transparent' }}
                                            >
                                                {selectedQuoteItems.includes(item.id) && (
                                                    <Check className="h-3 w-3 text-primary-foreground" />
                                                )}
                                            </div>
                                            <div className="flex-1">
                                                <p className="font-medium">{item.name}</p>
                                                <p className="text-xs text-muted-foreground">Qtd: {item.quantity}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>



                        {/* Quote Notes */}
                        <div className="space-y-2">
                            <Label>Observações / Comentários</Label>
                            <Textarea
                                placeholder="Ex: Peças originais apenas, ou verificar disponibilidade para entrega..."
                                value={quoteNotes}
                                onChange={(e) => setQuoteNotes(e.target.value)}
                            />
                        </div>

                        {/* Message Preview */}
                        {selectedQuoteItems.length > 0 && quoteOrder && (
                            <div className="space-y-2">
                                <Label className="text-sm font-medium">Prévia da mensagem</Label>
                                <div className="bg-muted rounded-lg p-3 text-sm whitespace-pre-wrap">
                                    {generateQuoteMessage(
                                        quoteOrder.items?.filter(item => selectedQuoteItems.includes(item.id)) || [],
                                        quoteOrder
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Suppliers Selection */}
                        <div className="space-y-3 border-t pt-4">
                            <div className="flex items-center justify-between">
                                <Label className="text-sm font-medium">
                                    Fornecedores ({suppliers.length})
                                </Label>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                        if (selectedSuppliers.length === suppliers.length) {
                                            setSelectedSuppliers([])
                                        } else {
                                            setSelectedSuppliers(suppliers.map(s => s.id))
                                        }
                                    }}
                                >
                                    {selectedSuppliers.length === suppliers.length ? (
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

                            {suppliers.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    Nenhum fornecedor cadastrado. Cadastre fornecedores na página de Fornecedores.
                                </p>
                            ) : (
                                <div className="grid gap-2 max-h-[200px] overflow-y-auto">
                                    {suppliers.map(supplier => (
                                        <div
                                            key={supplier.id}
                                            className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${selectedSuppliers.includes(supplier.id)
                                                ? 'border-primary bg-primary/5'
                                                : 'hover:bg-muted'
                                                }`}
                                            onClick={() => {
                                                setSelectedSuppliers(prev =>
                                                    prev.includes(supplier.id)
                                                        ? prev.filter(id => id !== supplier.id)
                                                        : [...prev, supplier.id]
                                                )
                                            }}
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
                                                {supplier.categories?.map(cat => (
                                                    <Badge key={cat} variant="secondary" className="text-xs">
                                                        {cat}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setQuoteDialogOpen(false)}>
                            Cancelar
                        </Button>
                        <Button
                            onClick={sendQuoteToSuppliers}
                            disabled={sendingQuote || selectedQuoteItems.length === 0 || selectedSuppliers.length === 0}
                        >
                            {sendingQuote ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Enviando...
                                </>
                            ) : (
                                <>
                                    <Send className="mr-2 h-4 w-4" />
                                    Enviar para {selectedSuppliers.length} fornecedor(es)
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Hidden Print Component - positioned off-screen for html2canvas capture */}
            <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
                {printData && (
                    <WorkOrderPrint
                        ref={printRef}
                        workOrder={printData.workOrder}
                        client={printData.client}
                        vehicle={printData.vehicle}
                        settings={printData.settings}
                    />
                )}
            </div>
        </div >
    )
}
