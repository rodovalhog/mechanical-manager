import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import {
    Settings as SettingsIcon,
    MessageSquare,
    Save,
    Loader2,
    CheckCircle,
    RefreshCw,
    Bell,
    Clock
} from 'lucide-react'

interface CompletionMessage {
    enabled: boolean
    message: string
}

interface FollowUpMessage {
    enabled: boolean
    message: string
    delayDays: number
}

interface FollowUpMessages {
    day7: FollowUpMessage
    day30: FollowUpMessage
    month6: FollowUpMessage
}

export default function MessageSettings() {
    const [isLoading, setIsLoading] = useState(true)
    const [isSaving, setIsSaving] = useState(false)
    const [saved, setSaved] = useState(false)

    const [preferredSendTime, setPreferredSendTime] = useState('09:00')

    const [completionMessage, setCompletionMessage] = useState<CompletionMessage>({
        enabled: true,
        message: '',
    })

    const [messages, setMessages] = useState<FollowUpMessages>({
        day7: { enabled: true, message: '', delayDays: 7 },
        day30: { enabled: true, message: '', delayDays: 30 },
        month6: { enabled: true, message: '', delayDays: 180 },
    })

    // Load settings
    useEffect(() => {
        const loadSettings = async () => {
            setIsLoading(true)
            try {
                const settings = await window.db.settings.get()
                if (settings?.followUpMessages) {
                    setMessages(settings.followUpMessages)
                }
                if (settings?.completionMessage) {
                    setCompletionMessage(settings.completionMessage)
                }
                if (settings?.preferredSendTime) {
                    setPreferredSendTime(settings.preferredSendTime)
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
            await Promise.all([
                window.db.settings.updateFollowUpMessages(messages),
                window.db.settings.updateCompletionMessage(completionMessage),
                window.db.settings.updatePreferredSendTime(preferredSendTime),
            ])
            setSaved(true)
            setTimeout(() => setSaved(false), 3000)
        } catch (error) {
            console.error('Error saving settings:', error)
            alert('Erro ao salvar configurações')
        } finally {
            setIsSaving(false)
        }
    }

    // Toggle message enabled
    const toggleMessage = (key: keyof FollowUpMessages) => {
        setMessages(prev => ({
            ...prev,
            [key]: { ...prev[key], enabled: !prev[key].enabled }
        }))
    }

    // Update message text
    const updateMessage = (key: keyof FollowUpMessages, text: string) => {
        setMessages(prev => ({
            ...prev,
            [key]: { ...prev[key], message: text }
        }))
    }

    // Update delay days
    const updateDelayDays = (key: keyof FollowUpMessages, days: string) => {
        const daysNum = parseInt(days)
        if (!isNaN(daysNum) && daysNum > 0) {
            setMessages(prev => ({
                ...prev,
                [key]: { ...prev[key], delayDays: daysNum }
            }))
        }
    }

    const messageConfigs = [
        {
            key: 'day7' as const,
            title: 'Acompanhamento 1 (Padrão: 7 dias)',
            description: 'Verificação de qualidade do serviço.',
            color: 'border-blue-200 bg-blue-50/50',
        },
        {
            key: 'day30' as const,
            title: 'Acompanhamento 2 (Padrão: 30 dias)',
            description: 'Verificação de funcionamento.',
            color: 'border-green-200 bg-green-50/50',
        },
        {
            key: 'month6' as const,
            title: 'Acompanhamento 3 (Padrão: 6 meses)',
            description: 'Lembrete para retorno/revisão.',
            color: 'border-purple-200 bg-purple-50/50',
        },
    ]

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-12">
                <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <SettingsIcon className="h-8 w-8" />
                        Configuração de Mensagens
                    </h1>
                    <p className="text-muted-foreground">Configure as mensagens automáticas</p>
                </div>

                <Button onClick={handleSave} disabled={isSaving}>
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
                            Salvar
                        </>
                    )}
                </Button>
            </div>

            {/* Preferred Send Time */}
            <Card>
                <CardHeader className="pb-2">
                    <div className="flex items-center gap-2">
                        <Clock className="h-5 w-5" />
                        <CardTitle className="text-base">Horário Preferido para Envio</CardTitle>
                    </div>
                    <CardDescription>
                        Define o horário em que as mensagens de acompanhamento serão enviadas
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center gap-4">
                        <Input
                            type="time"
                            value={preferredSendTime}
                            onChange={(e) => setPreferredSendTime(e.target.value)}
                            className="w-32"
                        />
                        <span className="text-sm text-muted-foreground">
                            As mensagens de 7 dias, 30 dias e 6 meses serão enviadas neste horário
                        </span>
                    </div>
                </CardContent>
            </Card>

            {/* Variables Help */}
            <Card>
                <CardHeader className="py-3">
                    <CardTitle className="text-sm">Variáveis disponíveis</CardTitle>
                </CardHeader>
                <CardContent className="py-0 pb-3">
                    <div className="flex flex-wrap gap-2 text-xs">
                        <code className="px-2 py-1 bg-muted rounded">{'{nome}'}</code>
                        <span className="text-muted-foreground">Nome do cliente</span>
                        <code className="px-2 py-1 bg-muted rounded">{'{veiculo}'}</code>
                        <span className="text-muted-foreground">Modelo do veículo</span>
                        <code className="px-2 py-1 bg-muted rounded">{'{placa}'}</code>
                        <span className="text-muted-foreground">Placa do veículo</span>
                        <code className="px-2 py-1 bg-muted rounded">{'{servico}'}</code>
                        <span className="text-muted-foreground">Descrição do serviço</span>
                    </div>
                </CardContent>
            </Card>

            {/* Completion Message */}
            <div className="space-y-4">
                <div className="flex items-center gap-2">
                    <Bell className="h-5 w-5" />
                    <h2 className="text-lg font-semibold">Mensagem de Conclusão</h2>
                </div>

                <Card className="border-orange-200 bg-orange-50/50">
                    <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                            <div>
                                <CardTitle className="text-base">Veículo Pronto</CardTitle>
                                <CardDescription>Enviada imediatamente quando a OS é concluída</CardDescription>
                            </div>
                            <Button
                                variant={completionMessage.enabled ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setCompletionMessage(prev => ({ ...prev, enabled: !prev.enabled }))}
                            >
                                {completionMessage.enabled ? 'Ativada' : 'Desativada'}
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2">
                            <Label htmlFor="msg-completion">Mensagem</Label>
                            <Textarea
                                id="msg-completion"
                                value={completionMessage.message}
                                onChange={(e) => setCompletionMessage(prev => ({ ...prev, message: e.target.value }))}
                                placeholder="Digite a mensagem que será enviada quando o veículo estiver pronto..."
                                rows={3}
                                disabled={!completionMessage.enabled}
                                className={!completionMessage.enabled ? 'opacity-50' : ''}
                            />
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Follow-up Messages */}
            <div className="space-y-4">
                <div className="flex items-center gap-2">
                    <MessageSquare className="h-5 w-5" />
                    <h2 className="text-lg font-semibold">Mensagens de Acompanhamento</h2>
                </div>

                {messageConfigs.map((config) => (
                    <Card key={config.key} className={config.color}>
                        <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                                <div>
                                    <CardTitle className="text-base">{config.title}</CardTitle>
                                    <CardDescription>{config.description}</CardDescription>
                                </div>
                                <Button
                                    variant={messages[config.key].enabled ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => toggleMessage(config.key)}
                                >
                                    {messages[config.key].enabled ? 'Ativada' : 'Desativada'}
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor={`delay-${config.key}`}>Dias após conclusão</Label>
                                    <div className="flex items-center gap-2">
                                        <Input
                                            id={`delay-${config.key}`}
                                            type="number"
                                            min="1"
                                            value={messages[config.key].delayDays}
                                            onChange={(e) => updateDelayDays(config.key, e.target.value)}
                                            disabled={!messages[config.key].enabled}
                                            className="w-24"
                                        />
                                        <span className="text-sm text-muted-foreground">dias</span>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor={`msg-${config.key}`}>Mensagem</Label>
                                    <Textarea
                                        id={`msg-${config.key}`}
                                        value={messages[config.key].message}
                                        onChange={(e) => updateMessage(config.key, e.target.value)}
                                        placeholder="Digite a mensagem..."
                                        rows={3}
                                        disabled={!messages[config.key].enabled}
                                        className={!messages[config.key].enabled ? 'opacity-50' : ''}
                                    />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Info */}
            <Card className="border-dashed">
                <CardContent className="py-4 text-sm text-muted-foreground">
                    <p>
                        <strong>Como funciona:</strong> Quando uma ordem de serviço é marcada como "Concluída",
                        a mensagem de conclusão é enviada imediatamente e as mensagens de acompanhamento são
                        agendadas para os períodos configurados no horário escolhido. As mensagens só são enviadas se o WhatsApp estiver conectado.
                    </p>
                </CardContent>
            </Card>
        </div>
    )
}
