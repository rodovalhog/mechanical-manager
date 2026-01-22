import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Loader2, Wrench, CheckCircle, Eye, EyeOff, AlertCircle } from 'lucide-react'

export default function ResetPassword() {
    const navigate = useNavigate()
    const { updatePassword, session } = useAuth()
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState(false)

    // Check if user has a valid session (came from reset link)
    useEffect(() => {
        if (!session) {
            // Give some time for session to load
            const timeout = setTimeout(() => {
                if (!session) {
                    setError('Link de recuperação inválido ou expirado. Solicite um novo.')
                }
            }, 2000)
            return () => clearTimeout(timeout)
        }
    }, [session])

    // Password strength validation
    const passwordStrength = () => {
        if (password.length === 0) return null
        if (password.length < 6) return { level: 'weak', text: 'Muito fraca', color: 'text-red-500' }
        if (password.length < 8) return { level: 'medium', text: 'Média', color: 'text-yellow-500' }
        if (password.length >= 8 && /[A-Z]/.test(password) && /[0-9]/.test(password)) {
            return { level: 'strong', text: 'Forte', color: 'text-green-500' }
        }
        return { level: 'good', text: 'Boa', color: 'text-blue-500' }
    }

    const strength = passwordStrength()

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)

        // Validations
        if (password.length < 6) {
            setError('A senha deve ter pelo menos 6 caracteres')
            return
        }

        if (password !== confirmPassword) {
            setError('As senhas não coincidem')
            return
        }

        setIsLoading(true)

        const { error } = await updatePassword(password)

        if (error) {
            setError('Erro ao atualizar senha. Tente novamente ou solicite um novo link.')
            setIsLoading(false)
        } else {
            setSuccess(true)
            setIsLoading(false)
            // Redirect to login after 3 seconds
            setTimeout(() => {
                navigate('/login', { state: { message: 'Senha alterada com sucesso!' } })
            }, 3000)
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100 p-4">
            <Card className="w-full max-w-md">
                <CardHeader className="text-center">
                    <div className="mx-auto w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mb-4">
                        <Wrench className="h-8 w-8 text-white" />
                    </div>
                    <CardTitle className="text-2xl">Redefinir senha</CardTitle>
                    <CardDescription>
                        {success
                            ? 'Sua senha foi alterada com sucesso!'
                            : 'Crie uma nova senha para sua conta'}
                    </CardDescription>
                </CardHeader>

                {success ? (
                    <CardContent className="space-y-4">
                        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-4 rounded-lg text-sm flex items-start gap-3">
                            <CheckCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
                            <div>
                                <p className="font-medium">Senha alterada!</p>
                                <p className="text-xs mt-1">
                                    Você será redirecionado para o login em instantes...
                                </p>
                            </div>
                        </div>
                    </CardContent>
                ) : (
                    <form onSubmit={handleSubmit}>
                        <CardContent className="space-y-4">
                            {error && (
                                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-start gap-2">
                                    <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                                    {error}
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label htmlFor="password">Nova senha</Label>
                                <div className="relative">
                                    <Input
                                        id="password"
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder="••••••••"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                        disabled={isLoading}
                                        className="pr-10"
                                    />
                                    <button
                                        type="button"
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                        onClick={() => setShowPassword(!showPassword)}
                                    >
                                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                </div>
                                {strength && (
                                    <p className={`text-xs ${strength.color}`}>
                                        Força da senha: {strength.text}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="confirmPassword">Confirmar nova senha</Label>
                                <Input
                                    id="confirmPassword"
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="••••••••"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    required
                                    disabled={isLoading}
                                />
                                {confirmPassword && password !== confirmPassword && (
                                    <p className="text-xs text-red-500">As senhas não coincidem</p>
                                )}
                            </div>

                            <div className="text-xs text-muted-foreground bg-muted rounded-lg p-3">
                                <p className="font-medium mb-1">Dicas para uma senha forte:</p>
                                <ul className="list-disc list-inside space-y-0.5">
                                    <li>Mínimo de 6 caracteres</li>
                                    <li>Inclua letras maiúsculas e números</li>
                                    <li>Evite senhas óbvias</li>
                                </ul>
                            </div>
                        </CardContent>

                        <CardFooter>
                            <Button
                                type="submit"
                                className="w-full"
                                disabled={isLoading || !password || password !== confirmPassword}
                            >
                                {isLoading ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                        Alterando...
                                    </>
                                ) : (
                                    'Alterar senha'
                                )}
                            </Button>
                        </CardFooter>
                    </form>
                )}
            </Card>
        </div>
    )
}
