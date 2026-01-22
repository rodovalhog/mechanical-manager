import { createClient, SupportedStorage } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables')
}

// Flag to track if session has been restored from Electron storage
let sessionRestored = false

// Custom storage adapter that uses localStorage with Electron file backup
const electronStorage: SupportedStorage = {
    getItem: (key: string): string | null => {
        const value = localStorage.getItem(key)
        console.log(`[Auth Storage] getItem(${key}):`, value ? 'EXISTS' : 'NULL')
        return value
    },
    setItem: (key: string, value: string): void => {
        console.log(`[Auth Storage] setItem(${key})`)
        // Store in both localStorage AND Electron file storage
        localStorage.setItem(key, value)
        // Also persist to Electron (async, but we don't wait)
        if (window.db?.auth?.saveSession) {
            window.db.auth.saveSession(JSON.stringify({ key, value }))
                .catch((err: Error) => console.error('[Auth Storage] Electron save error:', err))
        }
    },
    removeItem: (key: string): void => {
        console.log(`[Auth Storage] removeItem(${key})`)
        localStorage.removeItem(key)
        if (window.db?.auth?.clearSession) {
            window.db.auth.clearSession()
                .catch((err: Error) => console.error('[Auth Storage] Electron clear error:', err))
        }
    },
}

// Function to restore session from Electron storage to localStorage
export async function restoreSessionFromElectron(): Promise<boolean> {
    if (sessionRestored) return true

    try {
        if (window.db?.auth?.getSession) {
            const result = await window.db.auth.getSession()
            if (result.success && result.data) {
                const { key, value } = JSON.parse(result.data)
                if (key && value) {
                    localStorage.setItem(key, value)
                    console.log('[Auth Storage] Restored session from Electron storage')
                    sessionRestored = true
                    return true
                }
            }
        }
    } catch (err) {
        console.error('[Auth Storage] Error restoring session:', err)
    }
    sessionRestored = true
    return false
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        storage: electronStorage,
        storageKey: 'mechanic-manager-auth',
    }
})

// Types for our database
export interface Profile {
    id: string
    email: string
    name: string | null
    stripe_customer_id: string | null
    created_at: string
}

export interface Subscription {
    id: string
    user_id: string
    stripe_subscription_id: string | null
    plan_type: 'trial' | 'monthly' | 'annual' | 'lifetime'
    status: 'active' | 'canceled' | 'expired' | 'trialing'
    trial_ends_at: string | null
    current_period_end: string | null
    created_at: string
    updated_at: string
}

// Helper functions
export async function getCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser()
    return user
}

export async function getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

    if (error) {
        console.error('Error fetching profile:', error)
        return null
    }
    return data
}

export async function getSubscription(userId: string): Promise<Subscription | null> {
    const { data, error } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .single()

    if (error) {
        if (error.code === 'PGRST116') {
            // No subscription found
            return null
        }
        console.error('Error fetching subscription:', error)
        return null
    }
    return data
}

export async function isSubscriptionValid(subscription: Subscription | null): Promise<boolean> {
    if (!subscription) return false

    const now = new Date()

    // Check status
    if (subscription.status === 'canceled' || subscription.status === 'expired') {
        return false
    }

    // Lifetime is always valid
    if (subscription.plan_type === 'lifetime' && subscription.status === 'active') {
        return true
    }

    // Check trial
    if (subscription.plan_type === 'trial' && subscription.trial_ends_at) {
        const trialEnd = new Date(subscription.trial_ends_at)
        return now < trialEnd
    }

    // Check subscription period
    if (subscription.current_period_end) {
        const periodEnd = new Date(subscription.current_period_end)
        return now < periodEnd
    }

    return subscription.status === 'active'
}

export async function getRemainingTrialDays(subscription: Subscription | null): Promise<number> {
    if (!subscription || subscription.plan_type !== 'trial' || !subscription.trial_ends_at) {
        return 0
    }

    const now = new Date()
    const trialEnd = new Date(subscription.trial_ends_at)
    const diffTime = trialEnd.getTime() - now.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

    return Math.max(0, diffDays)
}
