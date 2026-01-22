import { ipcRenderer, contextBridge } from 'electron'

// Type definitions for the API
interface Client {
  id: string
  name: string
  cpf: string | null
  phone: string | null
  email: string | null
  cep: string | null
  street: string | null
  number: string | null
  complement: string | null
  neighborhood: string | null
  city: string | null
  state: string | null
  created_at: string
  updated_at: string
}

interface Vehicle {
  id: string
  plate: string
  model: string
  brand: string | null
  year: number | null
  color: string | null
  km: number | null
  owner_id: string
  owner_name?: string
  created_at: string
  updated_at: string
}

interface WorkOrder {
  id: string
  client_id: string
  vehicle_id: string
  status: 'DRAFT' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELED'
  description: string | null
  total: number
  client_name?: string
  vehicle_plate?: string
  vehicle_model?: string
  created_at: string
  updated_at: string
}

// Database API exposed to renderer
const dbApi = {
  // Clients
  clients: {
    findAll: (): Promise<Client[]> => ipcRenderer.invoke('clients:findAll'),
    findById: (id: string): Promise<Client | undefined> => ipcRenderer.invoke('clients:findById', id),
    search: (query: string): Promise<Client[]> => ipcRenderer.invoke('clients:search', query),
    create: (data: Partial<Client>): Promise<Client> => ipcRenderer.invoke('clients:create', data),
    update: (id: string, data: Partial<Client>): Promise<Client | undefined> => ipcRenderer.invoke('clients:update', { id, ...data }),
    delete: (id: string): Promise<boolean> => ipcRenderer.invoke('clients:delete', id),
  },

  // Vehicles
  vehicles: {
    findAll: (): Promise<Vehicle[]> => ipcRenderer.invoke('vehicles:findAll'),
    findById: (id: string): Promise<Vehicle | undefined> => ipcRenderer.invoke('vehicles:findById', id),
    findByOwner: (ownerId: string): Promise<Vehicle[]> => ipcRenderer.invoke('vehicles:findByOwner', ownerId),
    create: (data: Omit<Vehicle, 'id' | 'created_at' | 'updated_at' | 'owner_name'>): Promise<Vehicle> => ipcRenderer.invoke('vehicles:create', data),
    update: (id: string, data: Partial<Vehicle>): Promise<Vehicle | undefined> => ipcRenderer.invoke('vehicles:update', { id, ...data }),
    delete: (id: string): Promise<boolean> => ipcRenderer.invoke('vehicles:delete', id),
  },

  // Work Orders
  workOrders: {
    findAll: (): Promise<WorkOrder[]> => ipcRenderer.invoke('workOrders:findAll'),
    findById: (id: string): Promise<WorkOrder | undefined> => ipcRenderer.invoke('workOrders:findById', id),
    findByStatus: (status: string): Promise<WorkOrder[]> => ipcRenderer.invoke('workOrders:findByStatus', status),
    create: (data: { client_id: string; vehicle_id: string; description?: string; total?: number }): Promise<WorkOrder> => ipcRenderer.invoke('workOrders:create', data),
    updateStatus: (id: string, status: 'DRAFT' | 'WAITING_APPROVAL' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELED'): Promise<any> => ipcRenderer.invoke('workOrders:updateStatus', { id, status }),
    delete: (id: string): Promise<boolean> => ipcRenderer.invoke('workOrders:delete', id),
  },

  // Database utilities
  database: {
    backup: (): Promise<string | null> => ipcRenderer.invoke('database:backup'),
  },

  // WhatsApp
  whatsapp: {
    init: (): Promise<{ success: boolean; error?: string }> => ipcRenderer.invoke('whatsapp:init'),
    disconnect: (): Promise<{ success: boolean }> => ipcRenderer.invoke('whatsapp:disconnect'),
    status: (): Promise<{ isConnected: boolean; qrCode: string | null }> => ipcRenderer.invoke('whatsapp:status'),
    send: (phone: string, message: string): Promise<{ success: boolean; messageId?: string; error?: string }> =>
      ipcRenderer.invoke('whatsapp:send', { phone, message }),
    checkNumber: (phone: string): Promise<{ exists: boolean; error?: string }> =>
      ipcRenderer.invoke('whatsapp:checkNumber', phone),
    getProfilePic: (phone: string): Promise<{ url?: string; error?: string }> =>
      ipcRenderer.invoke('whatsapp:getProfilePic', phone),
    sendImage: (phone: string, caption: string, imagePath: string): Promise<{ success: boolean; messageId?: string; error?: string }> =>
      ipcRenderer.invoke('whatsapp:sendImage', { phone, caption, imagePath }),
    sendFile: (phone: string, base64Data: string, filename: string, caption?: string): Promise<{ success: boolean; messageId?: string; error?: string }> =>
      ipcRenderer.invoke('whatsapp:sendFile', { phone, base64Data, filename, caption }),
  },

  // Auth Session (Electron file-based persistence)
  auth: {
    saveSession: (sessionData: string): Promise<{ success: boolean; error?: string }> =>
      ipcRenderer.invoke('auth:saveSession', sessionData),
    getSession: (): Promise<{ success: boolean; data: string | null; error?: string }> =>
      ipcRenderer.invoke('auth:getSession'),
    clearSession: (): Promise<{ success: boolean; error?: string }> =>
      ipcRenderer.invoke('auth:clearSession'),
  },

  // Settings
  settings: {
    get: (): Promise<any> => ipcRenderer.invoke('settings:get'),
    updateFollowUpMessages: (messages: any): Promise<any> => ipcRenderer.invoke('settings:updateFollowUpMessages', messages),
    updateCompletionMessage: (message: any): Promise<any> => ipcRenderer.invoke('settings:updateCompletionMessage', message),
    updatePreferredSendTime: (time: string): Promise<any> => ipcRenderer.invoke('settings:updatePreferredSendTime', time),
    updateWorkshopName: (name: string): Promise<any> => ipcRenderer.invoke('settings:updateWorkshopName', name),
    updateWorkshopDetails: (details: any): Promise<any> => ipcRenderer.invoke('settings:updateWorkshopDetails', details),
  },

  // System
  system: {
    backup: (): Promise<{ success: boolean; path?: string; error?: string }> => ipcRenderer.invoke('system:backup'),
    restore: (): Promise<{ success: boolean; error?: string }> => ipcRenderer.invoke('system:restore'),
    reset: (): Promise<{ success: boolean }> => ipcRenderer.invoke('reset-system'),
  },

  // Scheduled Messages
  scheduledMessages: {
    findAll: (): Promise<any[]> => ipcRenderer.invoke('scheduledMessages:findAll'),
    create: (data: any): Promise<any> => ipcRenderer.invoke('scheduledMessages:create', data),
    markSent: (id: string): Promise<any> => ipcRenderer.invoke('scheduledMessages:markSent', id),
    delete: (id: string): Promise<boolean> => ipcRenderer.invoke('scheduledMessages:delete', id),
  },

  // Services
  services: {
    findAll: (): Promise<any[]> => ipcRenderer.invoke('services:findAll'),
    create: (data: any): Promise<any> => ipcRenderer.invoke('services:create', data),
    update: (data: any): Promise<any> => ipcRenderer.invoke('services:update', data),
    delete: (id: string): Promise<boolean> => ipcRenderer.invoke('services:delete', id),
  },

  // Products
  products: {
    findAll: (): Promise<any[]> => ipcRenderer.invoke('products:findAll'),
    create: (data: any): Promise<any> => ipcRenderer.invoke('products:create', data),
    update: (data: any): Promise<any> => ipcRenderer.invoke('products:update', data),
    delete: (id: string): Promise<boolean> => ipcRenderer.invoke('products:delete', id),
  },

  // Suppliers
  suppliers: {
    findAll: (): Promise<any[]> => ipcRenderer.invoke('suppliers:findAll'),
    findByCategory: (category: string): Promise<any[]> => ipcRenderer.invoke('suppliers:findByCategory', category),
    create: (data: any): Promise<any> => ipcRenderer.invoke('suppliers:create', data),
    update: (data: any): Promise<any> => ipcRenderer.invoke('suppliers:update', data),
    delete: (id: string): Promise<boolean> => ipcRenderer.invoke('suppliers:delete', id),
  },

  // Photo utilities
  saveVehiclePhoto: (plate: string, base64Data: string): Promise<string> =>
    ipcRenderer.invoke('photo:saveVehicle', { plate, base64Data }),

  loadPhotoAsBase64: (filePath: string): Promise<string> =>
    ipcRenderer.invoke('photo:loadAsBase64', filePath),

  // Mobile
  mobile: {
    getServerInfo: (): Promise<{ ip: string; port: number; url: string }> => ipcRenderer.invoke('mobile:getServerInfo'),
  },

  // Marketing
  marketing: {
    saveImage: (base64Data: string): Promise<string> =>
      ipcRenderer.invoke('marketing:saveImage', { base64Data }),
  },

  // Stripe payments
  stripe: {
    createCheckout: (params: { priceId: string; userId?: string; email?: string; planType: string }): Promise<{ success: boolean; url?: string; sessionId?: string; error?: string }> =>
      ipcRenderer.invoke('stripe:create-checkout', params),
    createPortal: (params: { customerId: string }): Promise<{ success: boolean; url?: string; error?: string }> =>
      ipcRenderer.invoke('stripe:create-portal', params),
    getSubscription: (params: { subscriptionId: string }): Promise<{ success: boolean; subscription?: any; error?: string }> =>
      ipcRenderer.invoke('stripe:get-subscription', params),
  },
}

// Expose API via contextBridge
contextBridge.exposeInMainWorld('db', dbApi)

// Also expose ipcRenderer for messages
contextBridge.exposeInMainWorld('ipcRenderer', {
  on: (channel: string, callback: (...args: any[]) => void) => {
    ipcRenderer.on(channel, (_event, ...args) => callback(...args))
  },
  removeAllListeners: (channel: string) => {
    ipcRenderer.removeAllListeners(channel)
  },
})

// Type declaration for renderer
declare global {
  interface Window {
    db: typeof dbApi
    ipcRenderer: {
      on: (channel: string, callback: (...args: any[]) => void) => void
      removeAllListeners: (channel: string) => void
    }
  }
}
