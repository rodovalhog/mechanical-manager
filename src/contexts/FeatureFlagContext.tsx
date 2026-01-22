import React, { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

interface FeatureFlagContextType {
    modules: Record<string, boolean>
    loading: boolean
    isModuleEnabled: (moduleKey: string) => boolean
}

const FeatureFlagContext = createContext<FeatureFlagContextType>({
    modules: {},
    loading: true,
    isModuleEnabled: () => true // Default to true if loading or error
})

export function FeatureFlagProvider({ children }: { children: React.ReactNode }) {
    const [modules, setModules] = useState<Record<string, boolean>>({})
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const fetchModules = async () => {
            try {
                // If credentials aren't set, default to all enabled (dev mode)
                const envUrl = import.meta.env.VITE_SUPABASE_URL
                if (!envUrl || envUrl === 'YOUR_SUPABASE_URL') {
                    console.warn('Supabase credentials not set. Defaulting to all modules enabled.')
                    setLoading(false)
                    return
                }

                // Add timeout to prevent infinite loading
                const timeoutPromise = new Promise((_, reject) =>
                    setTimeout(() => reject(new Error('Feature flags timeout')), 3000)
                )

                const queryPromise = supabase
                    .from('app_modules')
                    .select('module_key, is_enabled')

                const result = await Promise.race([queryPromise, timeoutPromise]) as any
                const { data, error } = result

                if (error) {
                    console.warn('Feature flags not available, using defaults:', error.message)
                    // Still set loading to false - use defaults
                    setLoading(false)
                    return
                }

                if (data) {
                    const moduleMap: Record<string, boolean> = {}
                    data.forEach((item: { module_key: string; is_enabled: boolean }) => {
                        moduleMap[item.module_key] = item.is_enabled
                    })
                    setModules(moduleMap)
                }
            } catch (err) {
                console.warn('Feature flags unavailable, using defaults:', err)
            } finally {
                setLoading(false)
            }
        }

        fetchModules()

        // Optional: Realtime subscription
        /* 
        const channel = supabase
            .channel('schema-db-changes')
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'app_modules',
                },
                (payload) => {
                    const newItem = payload.new as { module_key: string, is_enabled: boolean }
                    setModules(prev => ({
                        ...prev,
                        [newItem.module_key]: newItem.is_enabled
                    }))
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
        */
    }, [])

    const isModuleEnabled = (moduleKey: string) => {
        // If loading, or if key module is undefined (not in DB), we could default to true or false.
        // Let's default to TRUE if not found in the map, so we don't accidentally hide new features 
        // if the DB isn't updated yet, UNLESS we explicitly want to gate them.
        // Or default to FALSE for security.
        // Let's go with: If it exists in map, use value. If not, default to TRUE.
        if (loading) return true
        if (modules[moduleKey] === undefined) return true
        return modules[moduleKey]
    }

    return (
        <FeatureFlagContext.Provider value={{ modules, loading, isModuleEnabled }}>
            {children}
        </FeatureFlagContext.Provider>
    )
}

export const useFeatureFlags = () => useContext(FeatureFlagContext)
