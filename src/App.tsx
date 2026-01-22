import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Layout } from '@/components/Layout'
import { AuthProvider, useAuth } from '@/contexts/AuthContext'
import Dashboard from '@/pages/Dashboard'
import Login from '@/pages/Login'
import Register from '@/pages/Register'
import Pricing from '@/pages/Pricing'
import Clients from '@/pages/Clients'
import ClientDetails from '@/pages/ClientDetails'
import WhatsApp from '@/pages/WhatsApp'
import WorkOrders from '@/pages/WorkOrders'
import Vehicles from '@/pages/Vehicles'
import MessageSettings from '@/pages/MessageSettings'
import ScheduledMessages from '@/pages/ScheduledMessages'
import Settings from '@/pages/Settings'
import Services from '@/pages/Services'
import Products from '@/pages/Products'
import Support from '@/pages/Support'
import Marketing from '@/pages/Marketing'
import Financial from '@/pages/Financial'
import Suppliers from '@/pages/Suppliers'
import ForgotPassword from '@/pages/ForgotPassword'
import ResetPassword from '@/pages/ResetPassword'
import { Toaster, toast } from 'sonner'
import { ProtectedModuleRoute } from '@/components/ProtectedModuleRoute'
import { Loader2 } from 'lucide-react'

// Protected Route wrapper that requires authentication
function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

// Redirect authenticated users away from login/register
function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}

function AppRoutes() {
  // Listen for mobile data changes
  useEffect(() => {
    const handleMobileData = (_event: any, data: { type: string }) => {
      if (data.type === 'workorder') {
        toast.success('📋 Nova OS recebida!', {
          description: 'Uma nova ordem de serviço foi criada pelo celular.',
          duration: 5000,
        })
        if (Notification.permission === 'granted') {
          new Notification('Nova OS Recebida!', {
            body: 'Uma nova ordem de serviço foi criada pelo celular.',
            icon: '📋'
          })
        }
      } else if (data.type === 'client') {
        toast.info('👤 Novo cliente cadastrado pelo celular')
      } else if (data.type === 'vehicle') {
        toast.info('🚗 Novo veículo cadastrado pelo celular')
      }
    }

    if (Notification.permission === 'default') {
      Notification.requestPermission()
    }

    window.ipcRenderer?.on('mobile:data-changed', handleMobileData)

    return () => {
      window.ipcRenderer?.removeAllListeners?.('mobile:data-changed')
    }
  }, [])

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
      <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* Pricing page (accessible for auth users to upgrade) */}
      <Route path="/pricing" element={<Pricing />} />

      {/* Protected routes */}
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route path="/" element={<ProtectedModuleRoute module="dashboard"><Dashboard /></ProtectedModuleRoute>} />
        <Route path="/clients" element={<ProtectedModuleRoute module="clients"><Clients /></ProtectedModuleRoute>} />
        <Route path="/clients/:id" element={<ProtectedModuleRoute module="clients"><ClientDetails /></ProtectedModuleRoute>} />
        <Route path="/vehicles" element={<ProtectedModuleRoute module="vehicles"><Vehicles /></ProtectedModuleRoute>} />
        <Route path="/work-orders" element={<ProtectedModuleRoute module="work-orders"><WorkOrders /></ProtectedModuleRoute>} />
        <Route path="/services" element={<ProtectedModuleRoute module="services"><Services /></ProtectedModuleRoute>} />
        <Route path="/products" element={<ProtectedModuleRoute module="products"><Products /></ProtectedModuleRoute>} />
        <Route path="/suppliers" element={<ProtectedModuleRoute module="suppliers"><Suppliers /></ProtectedModuleRoute>} />
        <Route path="/marketing" element={<ProtectedModuleRoute module="marketing"><Marketing /></ProtectedModuleRoute>} />
        <Route path="/whatsapp" element={<ProtectedModuleRoute module="whatsapp"><WhatsApp /></ProtectedModuleRoute>} />
        <Route path="/scheduled-messages" element={<ProtectedModuleRoute module="scheduled-messages"><ScheduledMessages /></ProtectedModuleRoute>} />
        <Route path="/message-settings" element={<ProtectedModuleRoute module="message-settings"><MessageSettings /></ProtectedModuleRoute>} />
        <Route path="/settings" element={<ProtectedModuleRoute module="settings"><Settings /></ProtectedModuleRoute>} />
        <Route path="/financial" element={<ProtectedModuleRoute module="financial"><Financial /></ProtectedModuleRoute>} />
        <Route path="/support" element={<ProtectedModuleRoute module="support"><Support /></ProtectedModuleRoute>} />
      </Route>
    </Routes>
  )
}

function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" richColors />
      <AppRoutes />
    </AuthProvider>
  )
}

export default App
