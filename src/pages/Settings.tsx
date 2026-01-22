import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
    Settings as SettingsIcon,
    Save,
    Loader2,
    CheckCircle,
    Database,
    Building2,
    MapPin,
    Phone,
    Mail,
    QrCode,
    Upload,
    Crown,
    Calendar,
    Zap,
    CreditCard
} from 'lucide-react'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { QRCodeSVG } from 'qrcode.react'
import { useAuth } from '@/contexts/AuthContext'
import { useNavigate } from 'react-router-dom'

interface WorkshopDetails {
    name: string
    documentType: 'CPF' | 'CNPJ'
    document: string
    email: string
    phone: string
    address: {
        cep: string
        street: string
        number: string
        complement: string
        neighborhood: string
        city: string
        state: string
    }
}

const formatCPF = (value: string) => {
    return value
        .replace(/\D/g, '')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})/, '$1-$2')
        .replace(/(-\d{2})\d+?$/, '$1')
}

const formatCNPJ = (value: string) => {
    return value
        .replace(/\D/g, '')
        .replace(/(\d{2})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1/$2')
        .replace(/(\d{4})(\d)/, '$1-$2')
        .replace(/(-\d{2})\d+?$/, '$1')
}

const formatPhone = (value: string) => {
    return value
        .replace(/\D/g, '')
        .replace(/(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{5})(\d)/, '$1-$2')
        .replace(/(-\d{4})\d+?$/, '$1')
}

const formatCEP = (value: string) => {
    return value
        .replace(/\D/g, '')
        .replace(/(\d{5})(\d)/, '$1-$2')
        .replace(/(-\d{3})\d+?$/, '$1')
}

export default function Settings() {
    const [isLoading, setIsLoading] = useState(true)
    const [isSaving, setIsSaving] = useState(false)
    const [saved, setSaved] = useState(false)
    const [isBackingUp, setIsBackingUp] = useState(false)
    const [isRestoring, setIsRestoring] = useState(false)
    const [isLoadingCep, setIsLoadingCep] = useState(false)

    // Main Display Name (Nome Fantasia)
    const [workshopName, setWorkshopName] = useState('')

    // Detailed Info (Razão Social, Doc, etc)
    const [details, setDetails] = useState<WorkshopDetails>({
        name: '',
        documentType: 'CPF',
        document: '',
        email: '',
        phone: '',
        address: {
            cep: '',
            street: '',
            number: '',
            complement: '',
            neighborhood: '',
            city: '',
            state: ''
        }
    })

    // Fetch address from CEP (ViaCEP API)
    const fetchAddressFromCep = async (cep: string) => {
        const cleanCep = cep.replace(/\D/g, '')
        if (cleanCep.length !== 8) return

        setIsLoadingCep(true)
        try {
            const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`)
            const data = await response.json()

            if (!data.erro) {
                setDetails(prev => ({
                    ...prev,
                    address: {
                        ...prev.address,
                        street: data.logradouro || prev.address.street,
                        neighborhood: data.bairro || prev.address.neighborhood,
                        city: data.localidade || prev.address.city,
                        state: data.uf || prev.address.state,
                    }
                }))
            }
        } catch (error) {
            console.error('Error fetching CEP:', error)
        } finally {
            setIsLoadingCep(false)
        }
    }

    // Load settings
    useEffect(() => {
        const loadSettings = async () => {
            setIsLoading(true)
            try {
                const settings = await window.db.settings.get()
                if (settings) {
                    if (settings.workshopName) setWorkshopName(settings.workshopName)
                    if (settings.workshopDetails) {
                        setDetails(settings.workshopDetails)
                    }
                }
            } catch (error) {
                console.error('Error loading settings:', error)
            } finally {
                setIsLoading(false)
            }
        }
        loadSettings()
    }, [])

    // Save settings
    const handleSave = async () => {
        setIsSaving(true)
        setSaved(false)
        try {
            // Update workshop name (display name)
            await window.db.settings.updateWorkshopName(workshopName)

            // Update detailed info
            await window.db.settings.updateWorkshopDetails(details)

            setSaved(true)
            setTimeout(() => setSaved(false), 3000)
        } catch (error) {
            console.error('Error saving settings:', error)
            alert('Erro ao salvar configurações')
        } finally {
            setIsSaving(false)
        }
    }

    // Handle Backup
    const handleBackup = async () => {
        setIsBackingUp(true)
        try {
            const result = await window.db.system.backup()
            if (result && result.success) {
                alert(`Backup realizado com sucesso!\nSalvo em: ${result.path}`)
            } else if (result && result.error) {
                if (result.error !== 'Cancelado pelo usuário') {
                    alert(`Erro ao realizar backup: ${result.error}`)
                }
            }
        } catch (error) {
            console.error('Backup error:', error)
            alert('Erro ao realizar backup')
        } finally {
            setIsBackingUp(false)
        }
    }

    // Handle Restore
    const handleRestore = async () => {
        if (!confirm('ATENÇÃO: A restauração irá SUBSTITUIR TODOS os dados atuais pelos dados do backup.\n\nEsta ação não pode ser desfeita.\n\nDeseja continuar?')) {
            return
        }

        setIsRestoring(true)
        try {
            const result = await window.db.system.restore()
            if (result.success) {
                alert('Backup restaurado com sucesso! O sistema será recarregado.')
                setTimeout(() => {
                    window.location.reload()
                }, 1000)
            } else if (result.error && result.error !== 'Cancelado pelo usuário') {
                alert('Erro ao restaurar backup: ' + result.error)
            }
        } catch (error) {
            console.error('Error restoring backup:', error)
            alert('Erro ao restaurar backup')
        } finally {
            setIsRestoring(false)
        }
    }

    const handleDetailChange = (field: keyof WorkshopDetails, value: any) => {
        setDetails(prev => ({ ...prev, [field]: value }))
    }

    const handleAddressChange = (field: keyof WorkshopDetails['address'], value: string) => {
        setDetails(prev => ({
            ...prev,
            address: { ...prev.address, [field]: value }
        }))
    }

    return (
        <div className="space-y-6 max-w-4xl mx-auto pb-20">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <SettingsIcon className="h-8 w-8" />
                        Configurações do Sistema
                    </h1>
                    <p className="text-muted-foreground">Gerencie os dados da empresa e do sistema</p>
                </div>

                <Button onClick={handleSave} disabled={isSaving} size="lg">
                    {isSaving ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            Salvando...
                        </>
                    ) : saved ? (
                        <>
                            <CheckCircle className="h-4 w-4 mr-2" />
                            Salvo!
                        </>
                    ) : (
                        <>
                            <Save className="h-4 w-4 mr-2" />
                            Salvar Alterações
                        </>
                    )}
                </Button>
            </div>

            {/* Subscription Status */}
            <SubscriptionCard />

            {/* Basic Info */}
            <Card>
                <CardHeader className="pb-4">
                    <div className="flex items-center gap-2">
                        <Building2 className="h-5 w-5 text-primary" />
                        <CardTitle className="text-lg">Dados da Empresa</CardTitle>
                    </div>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <Label htmlFor="workshop-name">Nome Fantasia (Exibido no sistema)</Label>
                            <Input
                                id="workshop-name"
                                value={workshopName}
                                onChange={(e) => setWorkshopName(e.target.value)}
                                placeholder="Ex: Auto Center Silva"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label>Tipo de Pessoa</Label>
                            <div className="flex gap-2">
                                <Button
                                    variant={details.documentType === 'CPF' ? 'default' : 'outline'}
                                    onClick={() => handleDetailChange('documentType', 'CPF')}
                                    className="flex-1"
                                    type="button"
                                >
                                    Pessoa Física (CPF)
                                </Button>
                                <Button
                                    variant={details.documentType === 'CNPJ' ? 'default' : 'outline'}
                                    onClick={() => handleDetailChange('documentType', 'CNPJ')}
                                    className="flex-1"
                                    type="button"
                                >
                                    Pessoa Jurídica (CNPJ)
                                </Button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="legal-name">
                                {details.documentType === 'CNPJ' ? 'Razão Social' : 'Nome Completo'}
                            </Label>
                            <Input
                                id="legal-name"
                                value={details.name}
                                onChange={(e) => handleDetailChange('name', e.target.value)}
                                placeholder={details.documentType === 'CNPJ' ? 'Razão Social da Empresa' : 'Seu Nome Completo'}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="document">
                                {details.documentType === 'CNPJ' ? 'CNPJ' : 'CPF'}
                            </Label>
                            <Input
                                id="document"
                                value={details.document}
                                onChange={(e) => {
                                    const val = e.target.value
                                    handleDetailChange('document', details.documentType === 'CNPJ' ? formatCNPJ(val) : formatCPF(val))
                                }}
                                placeholder={details.documentType === 'CNPJ' ? '00.000.000/0000-00' : '000.000.000-00'}
                                maxLength={18}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="email">Email</Label>
                            <div className="relative">
                                <Mail className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="email"
                                    type="email"
                                    value={details.email}
                                    onChange={(e) => handleDetailChange('email', e.target.value)}
                                    className="pl-9"
                                    placeholder="contato@oficina.com.br"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="phone">Telefone / WhatsApp</Label>
                            <div className="relative">
                                <Phone className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="phone"
                                    value={details.phone}
                                    onChange={(e) => handleDetailChange('phone', formatPhone(e.target.value))}
                                    className="pl-9"
                                    placeholder="(00) 00000-0000"
                                    maxLength={15}
                                />
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Address */}
            <Card>
                <CardHeader className="pb-4">
                    <div className="flex items-center gap-2">
                        <MapPin className="h-5 w-5 text-primary" />
                        <CardTitle className="text-lg">Endereço</CardTitle>
                    </div>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
                        <div className="space-y-2 md:col-span-2">
                            <div className="flex items-center gap-2">
                                <Label htmlFor="cep">CEP</Label>
                                {isLoadingCep && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
                            </div>
                            <Input
                                id="cep"
                                value={details.address.cep}
                                onChange={(e) => {
                                    const formatted = formatCEP(e.target.value)
                                    handleAddressChange('cep', formatted)
                                    if (formatted.replace(/\D/g, '').length === 8) {
                                        fetchAddressFromCep(formatted)
                                    }
                                }}
                                placeholder="00000-000"
                                maxLength={9}
                                disabled={isLoadingCep}
                            />
                        </div>

                        <div className="space-y-2 md:col-span-3">
                            <Label htmlFor="street">Rua / Logradouro</Label>
                            <Input
                                id="street"
                                value={details.address.street}
                                onChange={(e) => handleAddressChange('street', e.target.value)}
                                placeholder="Ex: Av. Principal"
                            />
                        </div>

                        <div className="space-y-2 md:col-span-1">
                            <Label htmlFor="number">Número</Label>
                            <Input
                                id="number"
                                value={details.address.number}
                                onChange={(e) => handleAddressChange('number', e.target.value)}
                                placeholder="123"
                            />
                        </div>

                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="neighborhood">Bairro</Label>
                            <Input
                                id="neighborhood"
                                value={details.address.neighborhood}
                                onChange={(e) => handleAddressChange('neighborhood', e.target.value)}
                                placeholder="Centro"
                            />
                        </div>

                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="city">Cidade</Label>
                            <Input
                                id="city"
                                value={details.address.city}
                                onChange={(e) => handleAddressChange('city', e.target.value)}
                                placeholder="São Paulo"
                            />
                        </div>

                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="state">Estado (UF)</Label>
                            <Input
                                id="state"
                                value={details.address.state}
                                onChange={(e) => handleAddressChange('state', e.target.value.toUpperCase())}
                                placeholder="SP"
                                maxLength={2}
                            />
                        </div>

                        <div className="space-y-2 md:col-span-6">
                            <Label htmlFor="complement">Complemento (Opcional)</Label>
                            <Input
                                id="complement"
                                value={details.address.complement}
                                onChange={(e) => handleAddressChange('complement', e.target.value)}
                                placeholder="Ex: Sala 2, Galpão B"
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* System Data */}
            <Card>
                <CardHeader className="pb-4">
                    <div className="flex items-center gap-2">
                        <Database className="h-5 w-5 text-primary" />
                        <CardTitle className="text-lg">Dados do Sistema</CardTitle>
                    </div>
                    <CardDescription>
                        Gerenciamento de backup e restauração
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        <div className="flex items-center justify-between p-4 border rounded-lg bg-slate-50">
                            <div>
                                <h3 className="font-medium">Fazer Backup</h3>
                                <p className="text-sm text-muted-foreground">
                                    Salva uma cópia completa de todos os dados do sistema.
                                </p>
                            </div>
                            <Button variant="outline" onClick={handleBackup} disabled={isBackingUp}>
                                {isBackingUp ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                        Gerando...
                                    </>
                                ) : (
                                    <>
                                        <Database className="h-4 w-4 mr-2" />
                                        Fazer Backup
                                    </>
                                )}
                            </Button>
                        </div>

                        <div className="flex items-center justify-between p-4 border rounded-lg bg-slate-50">
                            <div>
                                <h3 className="font-medium">Restaurar Backup</h3>
                                <p className="text-sm text-muted-foreground">
                                    Restaura o sistema a partir de um arquivo de backup (.json).
                                    Isso substituirá todos os dados atuais.
                                </p>
                            </div>
                            <Button variant="outline" onClick={handleRestore} disabled={isRestoring}>
                                {isRestoring ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                        Restaurando...
                                    </>
                                ) : (
                                    <>
                                        <Upload className="h-4 w-4 mr-2" />
                                        Restaurar Backup
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Danger Zone */}
            <Card className="border-red-200">
                <CardHeader className="pb-4">
                    <div className="flex items-center gap-2">
                        <div className="h-5 w-5 text-red-500 font-bold flex items-center justify-center">!</div>
                        <CardTitle className="text-lg text-red-600">Zona de Perigo</CardTitle>
                    </div>
                    <CardDescription>
                        Ações destrutivas que não podem ser desfeitas
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center justify-between p-4 border border-red-200 rounded-lg bg-red-50">
                        <div>
                            <h3 className="font-medium text-red-900">Resetar Sistema</h3>
                            <p className="text-sm text-red-700">
                                Apaga TODOS os dados (clientes, veículos, ordens, configurações).
                                O sistema voltará ao estado original de fábrica.
                            </p>
                        </div>
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button variant="destructive">
                                    Resetar Sistema
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Resetar Sistema</DialogTitle>
                                    <DialogDescription>
                                        Você está prestes a apagar todos os dados do sistema. Esta ação não pode ser desfeita.
                                        Recomendamos fazer um backup antes de continuar.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="flex flex-col gap-3 py-4">
                                    <Button
                                        onClick={async () => {
                                            try {
                                                // 1. Backup
                                                setIsBackingUp(true)
                                                // Short delay to show UI state
                                                await new Promise(resolve => setTimeout(resolve, 500))

                                                const backupResult = await window.db.system.backup()
                                                if (!backupResult.success) {
                                                    if (backupResult.error !== 'Cancelado pelo usuário') {
                                                        alert(`Erro no backup: ${backupResult.error}`)
                                                    }
                                                    setIsBackingUp(false)
                                                    return // Stop if backup failed/cancelled
                                                }

                                                // 2. Reset
                                                if (confirm('Backup realizado com sucesso! Deseja prosseguir com o reset dos dados?')) {
                                                    setIsLoading(true)
                                                    await window.db.system.reset()
                                                    alert('Sistema resetado com sucesso! O aplicativo será reiniciado.')
                                                    window.location.reload()
                                                }
                                            } catch (error) {
                                                console.error('Error in backup & reset:', error)
                                                alert('Ocorreu um erro durante o processo.')
                                            } finally {
                                                setIsBackingUp(false)
                                                setIsLoading(false)
                                            }
                                        }}
                                        disabled={isBackingUp || isLoading}
                                        className="w-full"
                                    >
                                        {(isBackingUp || isLoading) ? (
                                            <>
                                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                                Processando...
                                            </>
                                        ) : (
                                            <>
                                                <Database className="h-4 w-4 mr-2" />
                                                Fazer Backup e Resetar (Recomendado)
                                            </>
                                        )}
                                    </Button>

                                    <Button
                                        variant="destructive"
                                        onClick={async () => {
                                            if (confirm('Tem certeza? Todos os dados serão perdidos permanentemente sem backup.')) {
                                                try {
                                                    setIsLoading(true)
                                                    await window.db.system.reset()
                                                    alert('Sistema resetado com sucesso! O aplicativo será reiniciado.')
                                                    window.location.reload()
                                                } catch (error) {
                                                    console.error('Erro ao resetar:', error)
                                                } finally {
                                                    setIsLoading(false)
                                                }
                                            }
                                        }}
                                        disabled={isLoading || isBackingUp}
                                        className="w-full"
                                    >
                                        {isLoading ? (
                                            <>
                                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                                Resetando...
                                            </>
                                        ) : (
                                            'Resetar sem Backup (Perigoso)'
                                        )}
                                    </Button>
                                </div>
                            </DialogContent>
                        </Dialog>
                    </div>
                </CardContent>
            </Card>

            {/* Mobile Connect */}
            <MobileConnectSection />
        </div>
    )
}

function MobileConnectSection() {
    const [serverInfo, setServerInfo] = useState<{ url: string, ip: string, port: number } | null>(null)
    const [_showQr, _setShowQr] = useState(false)

    useEffect(() => {
        window.db.mobile.getServerInfo().then(setServerInfo)

        const handlePhoto = (_data: any) => {
            console.log('FOTO RECEBIDA', _data)
            // Could show a toast notification here
            new Notification('Foto Recebida', { body: 'Nova foto do veículo recebida!' })
        }

        window.ipcRenderer.on('mobile:photo-received', handlePhoto)
        return () => window.ipcRenderer.removeAllListeners('mobile:photo-received')
    }, [])

    return (
        <Card>
            <CardHeader className="pb-4">
                <div className="flex items-center gap-2">
                    <Phone className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Conexão com Celular</CardTitle>
                </div>
                <CardDescription>
                    Conecte seu celular para usar o sistema.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex items-center justify-between p-4 border rounded-lg bg-slate-50">
                    <div>
                        <h3 className="font-medium">Enviar Fotos</h3>
                        <p className="text-sm text-muted-foreground">
                            Escaneie o QR Code com seu celular para usar o sistema.
                        </p>
                        {serverInfo && (
                            <p className="text-xs text-muted-foreground mt-1">
                                Endereço Local: {serverInfo.url}
                            </p>
                        )}
                    </div>
                    <Dialog>
                        <DialogTrigger asChild>
                            <Button variant="outline">
                                <QrCode className="h-4 w-4 mr-2" />
                                Conectar Celular
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md">
                            <DialogHeader>
                                <DialogTitle>Conectar Celular</DialogTitle>
                                <DialogDescription>
                                    Aponte a câmera do seu celular para este QR Code.
                                    Certifique-se de que ambos estão na mesma rede Wi-Fi.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="flex flex-col items-center justify-center p-6 space-y-4">
                                {serverInfo ? (
                                    <div className="bg-white p-4 rounded-lg shadow-sm border">
                                        <QRCodeSVG value={serverInfo.url} size={200} />
                                    </div>
                                ) : (
                                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                )}
                                <p className="text-sm text-center text-muted-foreground">
                                    Ou acesse no navegador do celular:<br />
                                    <span className="font-mono font-bold text-foreground">{serverInfo?.url}</span>
                                </p>
                            </div>
                        </DialogContent>
                    </Dialog>
                </div>
            </CardContent>
        </Card>
    )
}

function SubscriptionCard() {
    const { subscription, trialDaysRemaining, user } = useAuth()
    const navigate = useNavigate()

    const getPlanInfo = () => {
        if (!subscription) {
            return { name: 'Sem assinatura', icon: CreditCard, color: 'text-gray-500', bgColor: 'bg-gray-100' }
        }
        switch (subscription.plan_type) {
            case 'trial':
                return { name: 'Período de Teste', icon: Zap, color: 'text-blue-600', bgColor: 'bg-blue-100' }
            case 'monthly':
                return { name: 'Plano Mensal', icon: Calendar, color: 'text-green-600', bgColor: 'bg-green-100' }
            case 'annual':
                return { name: 'Plano Anual', icon: Calendar, color: 'text-purple-600', bgColor: 'bg-purple-100' }
            case 'lifetime':
                return { name: 'Plano Vitalício', icon: Crown, color: 'text-amber-600', bgColor: 'bg-amber-100' }
            default:
                return { name: 'Indefinido', icon: CreditCard, color: 'text-gray-500', bgColor: 'bg-gray-100' }
        }
    }

    const getStatusBadge = () => {
        if (!subscription) return null
        switch (subscription.status) {
            case 'active':
                return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">Ativo</span>
            case 'trialing':
                return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">Em teste</span>
            case 'canceled':
                return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">Cancelado</span>
            case 'expired':
                return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">Expirado</span>
            default:
                return null
        }
    }

    const planInfo = getPlanInfo()
    const PlanIcon = planInfo.icon

    return (
        <Card>
            <CardHeader className="pb-4">
                <div className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Minha Assinatura</CardTitle>
                </div>
                <CardDescription>
                    Informações sobre seu plano atual
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex items-center justify-between p-4 border rounded-lg bg-slate-50">
                    <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${planInfo.bgColor}`}>
                            <PlanIcon className={`h-6 w-6 ${planInfo.color}`} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="font-semibold text-lg">{planInfo.name}</h3>
                                {getStatusBadge()}
                            </div>
                            {subscription?.plan_type === 'trial' && trialDaysRemaining > 0 && (
                                <p className="text-sm text-muted-foreground">
                                    {trialDaysRemaining} {trialDaysRemaining === 1 ? 'dia restante' : 'dias restantes'}
                                </p>
                            )}
                            {subscription?.current_period_end && subscription.plan_type !== 'lifetime' && subscription.plan_type !== 'trial' && (
                                <p className="text-sm text-muted-foreground">
                                    Renovação em: {new Date(subscription.current_period_end).toLocaleDateString('pt-BR')}
                                </p>
                            )}
                            {subscription?.plan_type === 'lifetime' && (
                                <p className="text-sm text-muted-foreground">
                                    Licença permanente - Sem renovação
                                </p>
                            )}
                            {user?.email && (
                                <p className="text-xs text-muted-foreground mt-1">
                                    {user.email}
                                </p>
                            )}
                        </div>
                    </div>
                    {subscription?.plan_type === 'trial' || !subscription ? (
                        <Button onClick={() => navigate('/pricing')}>
                            Assinar agora
                        </Button>
                    ) : subscription?.plan_type !== 'lifetime' ? (
                        <Button variant="outline" onClick={() => navigate('/pricing')}>
                            Mudar plano
                        </Button>
                    ) : null}
                </div>
            </CardContent>
        </Card>
    )
}
