import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { MessageSquare, Mail, Phone, Globe, HelpCircle } from 'lucide-react'

export default function Support() {
    const [formData, setFormData] = useState({
        name: '',
        subject: '',
        message: ''
    })

    const supportNumber = '5562999999999' // Placeholder - User should update this
    const supportEmail = 'suporte@nexdor.com.br'

    const handleWhatsAppClick = () => {
        const text = `*Suporte NexDor*\n\n*Nome:* ${formData.name}\n*Assunto:* ${formData.subject}\n*Mensagem:* ${formData.message}`
        const encodedText = encodeURIComponent(text)
        window.open(`https://wa.me/${supportNumber}?text=${encodedText}`, '_blank')
    }

    const handleEmailClick = () => {
        const subject = encodeURIComponent(`Suporte NexDor - ${formData.subject}`)
        const body = encodeURIComponent(`Nome: ${formData.name}\n\n${formData.message}`)
        window.open(`mailto:${supportEmail}?subject=${subject}&body=${body}`)
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Suporte e Ajuda</h1>
                <p className="text-muted-foreground">Entre em contato com a equipe oficial de desenvolvimento NexDor</p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                {/* Contact Form */}
                <Card>
                    <CardHeader>
                        <CardTitle>Enviar Mensagem</CardTitle>
                        <CardDescription>
                            Descreva seu problema ou sugestão. Nossa equipe responderá o mais breve possível.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="name">Seu Nome</Label>
                            <Input
                                id="name"
                                placeholder="Como devemos chamar você?"
                                value={formData.name}
                                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="subject">Assunto</Label>
                            <Input
                                id="subject"
                                placeholder="Dúvida, Problema, Sugestão..."
                                value={formData.subject}
                                onChange={(e) => setFormData(prev => ({ ...prev, subject: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="message">Mensagem</Label>
                            <Textarea
                                id="message"
                                placeholder="Detalhe sua solicitação aqui..."
                                rows={5}
                                value={formData.message}
                                onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
                            />
                        </div>

                        <div className="flex gap-2 pt-2">
                            <Button
                                className="flex-1 bg-green-600 hover:bg-green-700"
                                onClick={handleWhatsAppClick}
                                disabled={!formData.message}
                            >
                                <MessageSquare className="mr-2 h-4 w-4" />
                                Enviar via WhatsApp
                            </Button>
                            <Button
                                variant="outline"
                                className="flex-1"
                                onClick={handleEmailClick}
                                disabled={!formData.message}
                            >
                                <Mail className="mr-2 h-4 w-4" />
                                Enviar via E-mail
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Info Card */}
                <div className="space-y-6">
                    <Card className="bg-primary/5 border-primary/20">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <HelpCircle className="h-5 w-5 text-primary" />
                                Sobre a NexDor
                            </CardTitle>
                            <CardDescription>
                                Soluções inteligentes para gestão automotiva
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <p className="text-sm text-foreground/80">
                                A <strong>NexDor</strong> é especializada em desenvolver software de alta performance para oficinas mecânicas e centros automotivos, simplificando processos e aumentando a produtividade.
                            </p>

                            <div className="space-y-3 pt-4 border-t border-primary/10">
                                <div className="flex items-center gap-3 text-sm">
                                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                                        <Globe className="h-4 w-4 text-primary" />
                                    </div>
                                    <div>
                                        <p className="font-medium">Website</p>
                                        <p className="text-muted-foreground">www.nexdor.com.br</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 text-sm">
                                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                                        <Mail className="h-4 w-4 text-primary" />
                                    </div>
                                    <div>
                                        <p className="font-medium">Email de Contato</p>
                                        <p className="text-muted-foreground">{supportEmail}</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 text-sm">
                                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                                        <Phone className="h-4 w-4 text-primary" />
                                    </div>
                                    <div>
                                        <p className="font-medium">Central de Atendimento</p>
                                        <p className="text-muted-foreground">(34) 99173-9878</p>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-6 text-center text-sm text-muted-foreground">
                            <p>Versão do Sistema: <strong>1.0.0</strong></p>
                            <p>© {new Date().getFullYear()} NexDor Tecnologia. Todos os direitos reservados.</p>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    )
}
