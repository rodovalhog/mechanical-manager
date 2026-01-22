import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import {
    MessageCircle,
    QrCode,
    Send,
    Wifi,
    WifiOff,
    Loader2,
    CheckCircle,
    XCircle,
    RefreshCw,
    User
} from 'lucide-react'

interface Client {
    id: string
    name: string
    phone: string | null
}

export default function WhatsApp() {
    const [isConnected, setIsConnected] = useState(false)
    const [qrCode, setQrCode] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(false)
    const [isInitializing, setIsInitializing] = useState(false)

    // Send message state
    const [phone, setPhone] = useState('')
    const [message, setMessage] = useState('')
    const [sendStatus, setSendStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle')
    const [sendError, setSendError] = useState<string | null>(null)

    // Clients list for quick select
    const [clients, setClients] = useState<Client[]>([])
    const [selectedClient, setSelectedClient] = useState<Client | null>(null)

    // Load clients
    const loadClients = useCallback(async () => {
        try {
            const data = await window.db.clients.findAll()
            setClients(data.filter(c => c.phone))
        } catch (error) {
            console.error('Error loading clients:', error)
        }
    }, [])

    // Check connection status
    const checkStatus = useCallback(async () => {
        try {
            const status = await window.db.whatsapp.status()
            setIsConnected(status.isConnected)
            setQrCode(status.qrCode)
        } catch (error) {
            console.error('Error checking status:', error)
        }
    }, [])

    // Listen for WhatsApp events
    useEffect(() => {
        loadClients()
        checkStatus()

        window.ipcRenderer.on('whatsapp:qr', (data: { qrCode: string }) => {
            console.log('QR Code received')
            setQrCode(data.qrCode)
            setIsConnected(false)
            setIsInitializing(false)
        })

        window.ipcRenderer.on('whatsapp:connected', () => {
            console.log('WhatsApp connected')
            setIsConnected(true)
            setQrCode(null)
            setIsInitializing(false)
        })

        window.ipcRenderer.on('whatsapp:disconnected', () => {
            console.log('WhatsApp disconnected')
            setIsConnected(false)
        })

        return () => {
            window.ipcRenderer.removeAllListeners('whatsapp:qr')
            window.ipcRenderer.removeAllListeners('whatsapp:connected')
            window.ipcRenderer.removeAllListeners('whatsapp:disconnected')
        }
    }, [loadClients, checkStatus])

    // Initialize WhatsApp
    const handleConnect = async () => {
        setIsInitializing(true)
        try {
            const result = await window.db.whatsapp.init()
            if (!result.success) {
                // Don't show alert for timeout (expected behavior)
                // Only show for real errors
                if (result.error && result.error !== '__timeout__') {
                    console.error('WhatsApp connection error:', result.error)
                }
                setIsInitializing(false)
            }
        } catch (error) {
            console.error('Error initializing WhatsApp:', error)
            setIsInitializing(false)
        }
    }

    // Disconnect
    const handleDisconnect = async () => {
        setIsLoading(true)
        try {
            await window.db.whatsapp.disconnect()
            setIsConnected(false)
            setQrCode(null)
        } catch (error) {
            console.error('Error disconnecting:', error)
        } finally {
            setIsLoading(false)
        }
    }

    // Send message
    const handleSend = async () => {
        if (!phone || !message) {
            alert('Preencha o telefone e a mensagem')
            return
        }

        setSendStatus('sending')
        setSendError(null)

        try {
            const result = await window.db.whatsapp.send(phone, message)

            if (result.success) {
                setSendStatus('success')
                setMessage('')
                setTimeout(() => setSendStatus('idle'), 3000)
            } else {
                setSendStatus('error')
                setSendError(result.error || 'Erro desconhecido')
            }
        } catch (error: any) {
            setSendStatus('error')
            setSendError(error.message)
        }
    }

    // Select client
    const handleSelectClient = (client: Client) => {
        setSelectedClient(client)
        setPhone(client.phone || '')
    }

    // Format phone for display
    const formatPhone = (value: string) => {
        const numbers = value.replace(/\D/g, '')
        return numbers
            .replace(/(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{5})(\d)/, '$1-$2')
            .replace(/(-\d{4})\d+?$/, '$1')
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <MessageCircle className="h-8 w-8 text-green-500" />
                        WhatsApp
                    </h1>
                    <p className="text-muted-foreground">Envie mensagens para seus clientes</p>
                </div>

                <div className="flex items-center gap-2">
                    {isConnected ? (
                        <div className="flex items-center gap-2 text-green-600">
                            <Wifi className="h-5 w-5" />
                            <span className="font-medium">Conectado</span>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 text-muted-foreground">
                            <WifiOff className="h-5 w-5" />
                            <span>Desconectado</span>
                        </div>
                    )}
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                {/* Connection Status */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <QrCode className="h-5 w-5" />
                            Conexão
                        </CardTitle>
                        <CardDescription>
                            Escaneie o QR Code com seu WhatsApp
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col items-center gap-4">
                        {isConnected ? (
                            <div className="text-center space-y-4">
                                <div className="w-24 h-24 rounded-full bg-green-100 flex items-center justify-center mx-auto">
                                    <CheckCircle className="h-12 w-12 text-green-600" />
                                </div>
                                <p className="text-green-600 font-medium">WhatsApp conectado!</p>
                                <Button variant="outline" onClick={handleDisconnect} disabled={isLoading}>
                                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                                    Desconectar
                                </Button>
                            </div>
                        ) : qrCode ? (
                            <div className="text-center space-y-4">
                                <img
                                    src={qrCode}
                                    alt="QR Code WhatsApp"
                                    className="w-64 h-64 mx-auto border rounded-lg"
                                />
                                <p className="text-sm text-muted-foreground">
                                    Abra o WhatsApp no celular, vá em Dispositivos Conectados e escaneie o QR Code
                                </p>
                                <Button variant="outline" size="sm" onClick={checkStatus}>
                                    <RefreshCw className="h-4 w-4 mr-2" />
                                    Atualizar Status
                                </Button>
                            </div>
                        ) : (
                            <div className="text-center space-y-4">
                                <div className="w-24 h-24 rounded-full bg-muted flex items-center justify-center mx-auto">
                                    <QrCode className="h-12 w-12 text-muted-foreground" />
                                </div>
                                <p className="text-muted-foreground">Clique para conectar seu WhatsApp</p>
                                <Button onClick={handleConnect} disabled={isInitializing}>
                                    {isInitializing ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                            Conectando...
                                        </>
                                    ) : (
                                        'Conectar WhatsApp'
                                    )}
                                </Button>
                                {isInitializing && (
                                    <p className="text-xs text-muted-foreground">
                                        Aguarde, isso pode levar alguns segundos na primeira vez...
                                    </p>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Send Message */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Send className="h-5 w-5" />
                            Enviar Mensagem
                        </CardTitle>
                        <CardDescription>
                            Envie uma mensagem para um cliente
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {/* Quick Client Select */}
                        {clients.length > 0 && (
                            <div className="space-y-2">
                                <Label>Selecionar Cliente</Label>
                                <div className="flex flex-wrap gap-2">
                                    {clients.slice(0, 5).map((client) => (
                                        <Button
                                            key={client.id}
                                            variant={selectedClient?.id === client.id ? 'default' : 'outline'}
                                            size="sm"
                                            onClick={() => handleSelectClient(client)}
                                        >
                                            <User className="h-3 w-3 mr-1" />
                                            {client.name.split(' ')[0]}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="space-y-2">
                            <Label htmlFor="phone">Telefone</Label>
                            <Input
                                id="phone"
                                placeholder="(11) 99999-9999"
                                value={phone}
                                onChange={(e) => setPhone(formatPhone(e.target.value))}
                                maxLength={15}
                                disabled={!isConnected}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="message">Mensagem</Label>
                            <Textarea
                                id="message"
                                placeholder="Digite sua mensagem..."
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                rows={4}
                                disabled={!isConnected}
                            />
                        </div>

                        {sendStatus === 'error' && sendError && (
                            <div className="flex items-center gap-2 text-red-600 text-sm">
                                <XCircle className="h-4 w-4" />
                                {sendError}
                            </div>
                        )}

                        {sendStatus === 'success' && (
                            <div className="flex items-center gap-2 text-green-600 text-sm">
                                <CheckCircle className="h-4 w-4" />
                                Mensagem enviada com sucesso!
                            </div>
                        )}

                        <Button
                            onClick={handleSend}
                            className="w-full"
                            disabled={!isConnected || sendStatus === 'sending' || !phone || !message}
                        >
                            {sendStatus === 'sending' ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                    Enviando...
                                </>
                            ) : (
                                <>
                                    <Send className="h-4 w-4 mr-2" />
                                    Enviar Mensagem
                                </>
                            )}
                        </Button>

                        {!isConnected && (
                            <p className="text-sm text-muted-foreground text-center">
                                Conecte o WhatsApp para enviar mensagens
                            </p>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Message Templates */}
            <Card>
                <CardHeader>
                    <CardTitle>Templates de Mensagem</CardTitle>
                    <CardDescription>Use mensagens pré-definidas</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                        {[
                            { title: 'Orçamento Pronto', text: 'Olá! Seu orçamento está pronto. Entre em contato para mais detalhes.' },
                            { title: 'Serviço Concluído', text: 'Olá! Informamos que o serviço no seu veículo foi concluído. Pode vir buscar quando quiser.' },
                            { title: 'Lembrete Revisão', text: 'Olá! Está na hora da revisão do seu veículo. Agende sua visita!' },
                        ].map((template, index) => (
                            <Button
                                key={index}
                                variant="outline"
                                className="h-auto py-3 justify-start text-left"
                                onClick={() => setMessage(template.text)}
                                disabled={!isConnected}
                            >
                                <div>
                                    <div className="font-medium">{template.title}</div>
                                    <div className="text-xs text-muted-foreground line-clamp-1">{template.text}</div>
                                </div>
                            </Button>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
