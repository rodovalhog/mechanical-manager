import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Loader2, Wrench, ArrowLeft, Mail, CheckCircle } from 'lucide-react'

export default function ForgotPassword() {
    const { resetPassword } = useAuth()
    const [email, setEmail] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState(false)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setIsLoading(true)
        setError(null)

        const { error } = await resetPassword(email)

        if (error) {
            setError('Erro ao enviar email de recuperação. Verifique se o email está correto.')
            setIsLoading(false)
        } else {
            setSuccess(true)
            setIsLoading(false)
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100 p-4">
            <Card className="w-full max-w-md">
                <CardHeader className="text-center">
                    <div className="mx-auto w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mb-4">
                        <Wrench className="h-8 w-8 text-white" />
                    </div>
                    <CardTitle className="text-2xl">Esqueci minha senha</CardTitle>
                    <CardDescription>
                        {success
                            ? 'Verifique seu email para continuar'
                            : 'Digite seu email para receber o link de recuperação'}
                    </CardDescription>
                </CardHeader>

                {success ? (
                    <CardContent className="space-y-4">
                        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-4 rounded-lg text-sm flex items-start gap-3">
                            <CheckCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
                            <div>
                                <p className="font-medium">Email enviado!</p>
                                <p className="text-xs mt-1">
                                    Enviamos um link de recuperação para <strong>{email}</strong>.
                                    Verifique sua caixa de entrada e spam.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted rounded-lg p-3">
                            <Mail className="h-4 w-4" />
                            <span>O link expira em 1 hora</span>
                        </div>
                    </CardContent>
                ) : (
                    <form onSubmit={handleSubmit}>
                        <CardContent className="space-y-4">
                            {error && (
                                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                                    {error}
                                </div>
                            )}
                            <div className="space-y-2">
                                <Label htmlFor="email">Email</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    placeholder="seu@email.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                    disabled={isLoading}
                                />
                            </div>
                        </CardContent>
                        <CardFooter className="flex flex-col gap-4">
                            <Button type="submit" className="w-full" disabled={isLoading}>
                                {isLoading ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                        Enviando...
                                    </>
                                ) : (
                                    <>
                                        <Mail className="h-4 w-4 mr-2" />
                                        Enviar link de recuperação
                                    </>
                                )}
                            </Button>
                        </CardFooter>
                    </form>
                )}

                <CardFooter className="pt-0">
                    <Link to="/login" className="w-full">
                        <Button variant="ghost" className="w-full">
                            <ArrowLeft className="h-4 w-4 mr-2" />
                            Voltar ao login
                        </Button>
                    </Link>
                </CardFooter>
            </Card>
        </div>
    )
}
