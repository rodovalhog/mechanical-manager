import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { User, Session } from '@supabase/supabase-js'
import { supabase, getSubscription, isSubscriptionValid, getRemainingTrialDays, Subscription } from '@/lib/supabase'

interface AuthContextType {
    user: User | null
    session: Session | null
    subscription: Subscription | null
    isLoading: boolean
    isAuthenticated: boolean
    hasValidLicense: boolean
    trialDaysRemaining: number
    signIn: (email: string, password: string) => Promise<{ error: Error | null }>
    signUp: (email: string, password: string, name: string) => Promise<{ error: Error | null }>
    signOut: () => Promise<void>
    refreshSubscription: () => Promise<void>
    resetPassword: (email: string) => Promise<{ error: Error | null }>
    updatePassword: (newPassword: string) => Promise<{ error: Error | null }>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null)
    const [session, setSession] = useState<Session | null>(null)
    const [subscription, setSubscription] = useState<Subscription | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [hasValidLicense, setHasValidLicense] = useState(false)
    const [trialDaysRemaining, setTrialDaysRemaining] = useState(0)

    // Refresh subscription status
    const refreshSubscription = async () => {
        if (!user) {
            setSubscription(null)
            setHasValidLicense(false)
            setTrialDaysRemaining(0)
            return
        }

        const sub = await getSubscription(user.id)
        setSubscription(sub)

        const valid = await isSubscriptionValid(sub)
        setHasValidLicense(valid)

        const days = await getRemainingTrialDays(sub)
        setTrialDaysRemaining(days)
    }

    // Initialize auth state
    useEffect(() => {
        let mounted = true

        const initAuth = async () => {
            try {
                // First restore session from Electron storage to localStorage
                const { restoreSessionFromElectron } = await import('@/lib/supabase')
                await restoreSessionFromElectron()

                // Debug: Check if session exists in storage after restoration
                const storedSession = localStorage.getItem('mechanic-manager-auth')
                console.log('[Auth] Stored session in localStorage:', storedSession ? 'EXISTS' : 'NOT FOUND')

                // Add timeout to prevent infinite loading
                const timeoutPromise = new Promise((_, reject) =>
                    setTimeout(() => reject(new Error('Auth timeout')), 5000)
                )

                const sessionPromise = supabase.auth.getSession()

                // Race between session fetch and timeout
                const result = await Promise.race([sessionPromise, timeoutPromise]) as any
                const currentSession = result?.data?.session ?? null

                console.log('[Auth] Session from Supabase:', currentSession ? 'FOUND' : 'NULL')

                if (mounted) {
                    setSession(currentSession)
                    setUser(currentSession?.user ?? null)
                }

                // Check subscription if user exists
                if (currentSession?.user && mounted) {
                    try {
                        const sub = await getSubscription(currentSession.user.id)
                        setSubscription(sub)

                        const valid = await isSubscriptionValid(sub)
                        setHasValidLicense(valid)

                        const days = await getRemainingTrialDays(sub)
                        setTrialDaysRemaining(days)
                    } catch (subError) {
                        console.warn('Error fetching subscription, continuing without:', subError)
                        // If subscription check fails, still allow access (graceful degradation)
                        setHasValidLicense(true)
                    }
                }
            } catch (error) {
                console.warn('Auth initialization error, using fallback:', error)
                // On error, allow access (offline mode / graceful degradation)
                if (mounted) {
                    setUser(null)
                    setSession(null)
                    setHasValidLicense(true) // Allow access in offline mode
                }
            } finally {
                if (mounted) {
                    setIsLoading(false)
                }
            }
        }

        initAuth()

        // Listen for auth changes
        const { data: { subscription: authSubscription } } = supabase.auth.onAuthStateChange(
            async (_event, newSession) => {
                if (mounted) {
                    setSession(newSession)
                    setUser(newSession?.user ?? null)

                    if (newSession?.user) {
                        const sub = await getSubscription(newSession.user.id)
                        setSubscription(sub)

                        const valid = await isSubscriptionValid(sub)
                        setHasValidLicense(valid)

                        const days = await getRemainingTrialDays(sub)
                        setTrialDaysRemaining(days)
                    } else {
                        setSubscription(null)
                        setHasValidLicense(false)
                        setTrialDaysRemaining(0)
                    }
                }
            }
        )

        return () => {
            mounted = false
            authSubscription.unsubscribe()
        }
    }, [])

    const signIn = async (email: string, password: string) => {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
        })

        if (!error && data.user) {
            // Try to fetch subscription from Supabase
            try {
                const sub = await getSubscription(data.user.id)
                if (sub) {
                    setSubscription(sub)
                    const valid = await isSubscriptionValid(sub)
                    setHasValidLicense(valid)
                    const days = await getRemainingTrialDays(sub)
                    setTrialDaysRemaining(days)
                } else {
                    // No subscription found - create local trial
                    const trialEndsAt = new Date()
                    trialEndsAt.setDate(trialEndsAt.getDate() + 14)

                    setSubscription({
                        id: 'local-trial',
                        user_id: data.user.id,
                        stripe_subscription_id: null,
                        plan_type: 'trial',
                        status: 'trialing',
                        trial_ends_at: trialEndsAt.toISOString(),
                        current_period_end: null,
                        created_at: new Date().toISOString(),
                        updated_at: new Date().toISOString(),
                    })
                    setHasValidLicense(true)
                    setTrialDaysRemaining(14)
                }
            } catch (subError) {
                console.warn('Could not fetch subscription, using local trial:', subError)
                // Create local trial on error
                const trialEndsAt = new Date()
                trialEndsAt.setDate(trialEndsAt.getDate() + 14)

                setSubscription({
                    id: 'local-trial',
                    user_id: data.user.id,
                    stripe_subscription_id: null,
                    plan_type: 'trial',
                    status: 'trialing',
                    trial_ends_at: trialEndsAt.toISOString(),
                    current_period_end: null,
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                })
                setHasValidLicense(true)
                setTrialDaysRemaining(14)
            }
        }

        return { error }
    }

    const signUp = async (email: string, password: string, name: string) => {
        try {
            // Add timeout to prevent infinite hanging
            const signUpPromise = supabase.auth.signUp({
                email,
                password,
                options: {
                    data: { name }
                }
            })

            const timeoutPromise = new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Tempo esgotado. Verifique sua conexão.')), 10000)
            )

            const { data, error } = await Promise.race([signUpPromise, timeoutPromise]) as any

            if (error) {
                console.error('SignUp error from Supabase:', error)
                return { error }
            }

            // Check if email confirmation is required
            // When email confirmation is enabled, user is created but identities array is empty
            if (data?.user && (!data.user.identities || data.user.identities.length === 0)) {
                return {
                    error: null,
                    needsEmailConfirmation: true,
                    message: 'Conta criada! Verifique seu email para confirmar.'
                }
            }

            if (!data?.user) {
                return { error: new Error('Erro ao criar conta. Tente novamente.') }
            }

            // Try to create profile and trial subscription in Supabase
            // If tables don't exist, continue anyway (will use local trial mode)
            const trialEndsAt = new Date()
            trialEndsAt.setDate(trialEndsAt.getDate() + 14) // 14 days trial

            try {
                await supabase
                    .from('profiles')
                    .insert({
                        id: data.user.id,
                        email: data.user.email,
                        name,
                    })
            } catch (profileError) {
                console.warn('Could not create profile (table may not exist):', profileError)
            }

            try {
                await supabase
                    .from('subscriptions')
                    .insert({
                        user_id: data.user.id,
                        plan_type: 'trial',
                        status: 'trialing',
                        trial_ends_at: trialEndsAt.toISOString(),
                    })
            } catch (subError) {
                console.warn('Could not create subscription (table may not exist):', subError)
            }

            // Set local subscription state as fallback
            setSubscription({
                id: 'local-trial',
                user_id: data.user.id,
                stripe_subscription_id: null,
                plan_type: 'trial',
                status: 'trialing',
                trial_ends_at: trialEndsAt.toISOString(),
                current_period_end: null,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
            })
            setHasValidLicense(true)
            setTrialDaysRemaining(14)

            return { error: null }
        } catch (err: any) {
            console.error('SignUp error:', err)
            return { error: err }
        }
    }

    const signOut = async () => {
        await supabase.auth.signOut()
        setUser(null)
        setSession(null)
        setSubscription(null)
        setHasValidLicense(false)
        setTrialDaysRemaining(0)
    }

    const resetPassword = async (email: string) => {
        try {
            const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: 'mechanic-manager://reset-password',
            })
            return { error }
        } catch (err: any) {
            return { error: err }
        }
    }

    const updatePassword = async (newPassword: string) => {
        try {
            const { error } = await supabase.auth.updateUser({
                password: newPassword,
            })
            return { error }
        } catch (err: any) {
            return { error: err }
        }
    }

    const value: AuthContextType = {
        user,
        session,
        subscription,
        isLoading,
        isAuthenticated: !!user,
        hasValidLicense,
        trialDaysRemaining,
        signIn,
        signUp,
        signOut,
        refreshSubscription,
        resetPassword,
        updatePassword,
    }

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    )
}

export function useAuth() {
    const context = useContext(AuthContext)
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider')
    }
    return context
}
