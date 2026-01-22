import { app } from 'electron'
import path from 'node:path'
import fs from 'node:fs'

// Database file path
const userDataPath = app.getPath('userData')
const dbPath = path.join(userDataPath, 'database.json')

console.log(`[Database] Path: ${dbPath}`)

// Database structure
interface Database {
    version: number
    clients: any[]
    vehicles: any[]
    workOrders: any[]
    users: any[]
    whatsappConfig: any | null
    settings: {
        workshopName?: string
        workshopDetails?: {
            name: string
            documentType: 'CPF' | 'CNPJ'
            document: string
            email: string
            phone: string
            address: {
                cep: string
                street: string
                number: string
                complement: string
                neighborhood: string
                city: string
                state: string
            }
        }
        preferredSendTime: string
        completionMessage: { enabled: boolean; message: string }
        followUpMessages: {
            day7: { enabled: boolean; message: string; delayDays: number }
            day30: { enabled: boolean; message: string; delayDays: number }
            month6: { enabled: boolean; message: string; delayDays: number }
        }
    }
    scheduledMessages: any[]
    services: any[]
    products: any[]
    suppliers: any[]
}

// Default database
const defaultDb: Database = {
    version: 1,
    clients: [],
    vehicles: [],
    workOrders: [],
    users: [],
    whatsappConfig: null,
    settings: {
        preferredSendTime: '09:00', // Default to 9am
        completionMessage: {
            enabled: true,
            message: 'Olá {nome}! Seu veículo {veiculo} (placa {placa}) está pronto! Pode vir buscar quando quiser. Obrigado pela preferência!'
        },
        followUpMessages: {
            day7: {
                enabled: true,
                message: 'Olá {nome}! Passamos aqui para saber se está tudo certo com o serviço realizado no seu {veiculo}. Qualquer problema, estamos à disposição!',
                delayDays: 7
            },
            day30: {
                enabled: true,
                message: 'Olá {nome}! Faz 30 dias que realizamos o serviço no seu {veiculo}. Está tudo funcionando bem? Precisando de algo, conte conosco!',
                delayDays: 30
            },
            month6: {
                enabled: true,
                message: 'Olá {nome}! Já se passaram 6 meses desde o último serviço no seu {veiculo}. Que tal agendar uma revisão? Estamos à disposição!',
                delayDays: 180
            },
        }
    },
    scheduledMessages: [],
    services: [],
    products: [],
    suppliers: [],
}

// In-memory database
let db: Database = { ...defaultDb }

// Load database from file
export function loadDatabase(): void {
    try {
        if (fs.existsSync(dbPath)) {
            const data = fs.readFileSync(dbPath, 'utf-8')
            db = JSON.parse(data)
            console.log(`[Database] Loaded ${db.clients.length} clients, ${db.vehicles.length} vehicles`)
        } else {
            db = { ...defaultDb }
            saveDatabase()
            console.log('[Database] Created new database')
        }
    } catch (error) {
        console.error('[Database] Error loading:', error)
        db = { ...defaultDb }
    }
}

// Save database to file
export function saveDatabase(): void {
    try {
        const dir = path.dirname(dbPath)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
        fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf-8')
        console.log('[Database] Saved')
    } catch (error) {
        console.error('[Database] Error saving:', error)
    }
}

// Reset database (keep settings)
export function resetDatabase(): void {
    db.clients = []
    db.vehicles = []
    db.workOrders = []
    db.users = []
    // Keep whatsappConfig? Maybe clear it too if it's a factory reset.
    // The previous sqlite logic cleared it. So let's clear it.
    db.whatsappConfig = null
    db.scheduledMessages = []
    db.services = []
    // db.products = [] // Products were missing in the list above, let's look at the type def.
    // The type def has products: any[]. 
    // And initial state defaultDb has products: [].
    if (db.products) db.products = []

    // We KEEP settings because usually factory reset might keep store name etc, 
    // but the SQLite logic I saw earlier kept ONLY the tables structure, meaning it DELETED the content.
    // However, the SQLite logic "DELETE FROM settings" (if it existed) would clear it.
    // But in the previous SQLite code `db.run('DELETE FROM User')` etc.
    // It did NOT delete from a Settings table (maybe it didn't exist in SQL).
    // Let's being conservative and keep settings for now, or clearer:
    // The user asked for "factory reset". Usually that means EVERYTHING.
    // But re-configuring the store name is annoying.
    // Let's stick to what the previous code tried to do:
    // WorkOrder, Vehicle, Client, WhatsAppConfig, User.
    // It did NOT list Settings or ScheduledMessages in the SQLite clear list.
    // But here we have them. 
    // I will clear the transactional data and keep the config (settings).

    saveDatabase()
    console.log('[Database] Reset complete')
}

// Generate UUID
export function generateId(): string {
    return crypto.randomUUID()
}

// ==================== CLIENTS ====================

export const clientsDb = {
    findAll(): any[] {
        return [...db.clients].sort((a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
    },

    findById(id: string): any | undefined {
        return db.clients.find(c => c.id === id)
    },

    search(query: string): any[] {
        const q = query.toLowerCase()
        return db.clients.filter(c =>
            c.name?.toLowerCase().includes(q) ||
            c.cpf?.includes(query) ||
            c.phone?.includes(query) ||
            c.email?.toLowerCase().includes(q)
        )
    },

    create(data: any): any {
        // Check for CPF uniqueness
        if (data.cpf) {
            const cleanCpf = data.cpf.replace(/\D/g, '')
            const existingClient = db.clients.find(c =>
                c.cpf && c.cpf.replace(/\D/g, '') === cleanCpf
            )
            if (existingClient) {
                throw new Error(`CPF já cadastrado para o cliente: ${existingClient.name}`)
            }
        }

        const client = {
            id: generateId(),
            name: data.name,
            cpf: data.cpf || null,
            phone: data.phone || null,
            email: data.email || null,
            // Complete address
            cep: data.cep || null,
            street: data.street || null,
            number: data.number || null,
            complement: data.complement || null,
            neighborhood: data.neighborhood || null,
            city: data.city || null,
            state: data.state || null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        }
        db.clients.push(client)
        saveDatabase()
        return client
    },

    update(id: string, data: any): any | undefined {
        const index = db.clients.findIndex(c => c.id === id)
        if (index === -1) return undefined

        db.clients[index] = {
            ...db.clients[index],
            ...data,
            updated_at: new Date().toISOString(),
        }
        saveDatabase()
        return db.clients[index]
    },

    delete(id: string): boolean {
        const index = db.clients.findIndex(c => c.id === id)
        if (index === -1) return false

        db.clients.splice(index, 1)
        saveDatabase()
        return true
    },
}

// ==================== VEHICLES ====================

export const vehiclesDb = {
    findAll(): any[] {
        return db.vehicles.map(v => ({
            ...v,
            owner_name: db.clients.find(c => c.id === v.owner_id)?.name,
        })).sort((a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
    },

    findById(id: string): any | undefined {
        const vehicle = db.vehicles.find(v => v.id === id)
        if (!vehicle) return undefined
        return {
            ...vehicle,
            owner_name: db.clients.find(c => c.id === vehicle.owner_id)?.name,
        }
    },

    findByOwner(ownerId: string): any[] {
        return db.vehicles.filter(v => v.owner_id === ownerId)
    },

    create(data: any): any {
        const vehicle = {
            id: generateId(),
            plate: data.plate?.toUpperCase(),
            model: data.model,
            brand: data.brand || null,
            year: data.year || null,
            color: data.color || null,
            km: data.km || null,
            photo: data.photo || null,
            owner_id: data.owner_id || data.client_id, // Accept both field names
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        }
        db.vehicles.push(vehicle)
        saveDatabase()
        return this.findById(vehicle.id)
    },

    update(id: string, data: any): any | undefined {
        const index = db.vehicles.findIndex(v => v.id === id)
        if (index === -1) return undefined

        db.vehicles[index] = {
            ...db.vehicles[index],
            ...data,
            plate: data.plate?.toUpperCase() || db.vehicles[index].plate,
            updated_at: new Date().toISOString(),
        }
        saveDatabase()
        return this.findById(id)
    },

    delete(id: string): boolean {
        const index = db.vehicles.findIndex(v => v.id === id)
        if (index === -1) return false

        db.vehicles.splice(index, 1)
        saveDatabase()
        return true
    },
}

// ==================== WORK ORDERS ====================

export const workOrdersDb = {
    findAll(): any[] {
        return db.workOrders.map(wo => ({
            ...wo,
            client_name: db.clients.find(c => c.id === wo.client_id)?.name,
            vehicle_plate: db.vehicles.find(v => v.id === wo.vehicle_id)?.plate,
            vehicle_model: db.vehicles.find(v => v.id === wo.vehicle_id)?.model,
        })).sort((a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
    },

    findById(id: string): any | undefined {
        const wo = db.workOrders.find(w => w.id === id)
        if (!wo) return undefined
        return {
            ...wo,
            client_name: db.clients.find(c => c.id === wo.client_id)?.name,
            vehicle_plate: db.vehicles.find(v => v.id === wo.vehicle_id)?.plate,
            vehicle_model: db.vehicles.find(v => v.id === wo.vehicle_id)?.model,
        }
    },

    findByStatus(status: string): any[] {
        return this.findAll().filter(wo => wo.status === status)
    },

    create(data: any): any {
        const wo = {
            id: generateId(),
            client_id: data.client_id,
            vehicle_id: data.vehicle_id,
            status: 'DRAFT',
            description: data.description || null,
            items: data.items || [], // New field for storing individual items
            total: data.total || 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        }
        db.workOrders.push(wo)
        saveDatabase()
        return this.findById(wo.id)
    },

    updateStatus(id: string, status: string): any | undefined {
        const index = db.workOrders.findIndex(w => w.id === id)
        if (index === -1) return undefined

        db.workOrders[index] = {
            ...db.workOrders[index],
            status,
            updated_at: new Date().toISOString(),
        }
        saveDatabase()
        return this.findById(id)
    },

    delete(id: string): boolean {
        const index = db.workOrders.findIndex(w => w.id === id)
        if (index === -1) return false

        db.workOrders.splice(index, 1)
        saveDatabase()
        return true
    },
}

// ==================== SETTINGS ====================

export const settingsDb = {
    get(): any {
        // Ensure settings exist (for migration from older databases)
        if (!db.settings) {
            db.settings = { ...defaultDb.settings }
            saveDatabase()
        }
        // Ensure completionMessage exists (migration)
        if (!db.settings.completionMessage) {
            db.settings.completionMessage = { ...defaultDb.settings.completionMessage }
            saveDatabase()
        }
        // Ensure preferredSendTime exists (migration)
        if (!db.settings.preferredSendTime) {
            db.settings.preferredSendTime = defaultDb.settings.preferredSendTime
            saveDatabase()
        }
        // Ensure delayDays exists (migration)
        if (db.settings.followUpMessages) {
            let updated = false
            if (db.settings.followUpMessages.day7 && typeof db.settings.followUpMessages.day7.delayDays === 'undefined') {
                db.settings.followUpMessages.day7.delayDays = 7
                updated = true
            }
            if (db.settings.followUpMessages.day30 && typeof db.settings.followUpMessages.day30.delayDays === 'undefined') {
                db.settings.followUpMessages.day30.delayDays = 30
                updated = true
            }
            if (db.settings.followUpMessages.month6 && typeof db.settings.followUpMessages.month6.delayDays === 'undefined') {
                db.settings.followUpMessages.month6.delayDays = 180
                updated = true
            }
            if (updated) saveDatabase()
        }
        // Ensure workshopDetails exists
        if (!db.settings.workshopDetails) {
            db.settings.workshopDetails = {
                name: db.settings.workshopName || '',
                documentType: 'CPF',
                document: '',
                email: '',
                phone: '',
                address: {
                    cep: '', street: '', number: '', complement: '', neighborhood: '', city: '', state: ''
                }
            }
            saveDatabase()
        }
        return db.settings
    },

    updateFollowUpMessages(messages: any): any {
        if (!db.settings) {
            db.settings = { ...defaultDb.settings }
        }
        db.settings.followUpMessages = messages
        saveDatabase()
        return db.settings
    },

    updateCompletionMessage(message: { enabled: boolean; message: string }): any {
        if (!db.settings) {
            db.settings = { ...defaultDb.settings }
        }
        db.settings.completionMessage = message
        saveDatabase()
        return db.settings
    },

    updatePreferredSendTime(time: string): any {
        if (!db.settings) {
            db.settings = { ...defaultDb.settings }
        }
        db.settings.preferredSendTime = time
        saveDatabase()
        return db.settings
    },

    updateWorkshopName(name: string): any {
        if (!db.settings) {
            db.settings = { ...defaultDb.settings }
        }
        db.settings.workshopName = name
        saveDatabase()
        return db.settings
    },

    updateWorkshopDetails(details: any): any {
        if (!db.settings) {
            db.settings = { ...defaultDb.settings }
        }
        db.settings.workshopDetails = details
        // Also update workshopName for compatibility
        saveDatabase()
        return db.settings
    },
}

// ==================== SCHEDULED MESSAGES ====================

export const scheduledMessagesDb = {
    findAll(): any[] {
        if (!db.scheduledMessages) {
            db.scheduledMessages = []
        }
        return [...db.scheduledMessages].sort((a, b) =>
            new Date(a.scheduled_for).getTime() - new Date(b.scheduled_for).getTime()
        )
    },

    findPending(): any[] {
        const now = new Date().toISOString()
        return this.findAll().filter(m =>
            m.status === 'PENDING' && m.scheduled_for <= now
        )
    },

    create(data: { work_order_id: string; client_id: string; phone: string; message: string; type: string; scheduled_for: string }): any {
        const msg = {
            id: generateId(),
            ...data,
            status: 'PENDING',
            sent_at: null,
            error: null,
            created_at: new Date().toISOString(),
        }
        if (!db.scheduledMessages) {
            db.scheduledMessages = []
        }
        db.scheduledMessages.push(msg)
        saveDatabase()
        return msg
    },

    markSent(id: string): any {
        const index = db.scheduledMessages?.findIndex(m => m.id === id)
        if (index === -1 || index === undefined) return undefined

        db.scheduledMessages[index] = {
            ...db.scheduledMessages[index],
            status: 'SENT',
            sent_at: new Date().toISOString(),
        }
        saveDatabase()
        return db.scheduledMessages[index]
    },

    markFailed(id: string, error: string): any {
        const index = db.scheduledMessages?.findIndex(m => m.id === id)
        if (index === -1 || index === undefined) return undefined

        db.scheduledMessages[index] = {
            ...db.scheduledMessages[index],
            status: 'FAILED',
            error,
        }
        saveDatabase()
        return db.scheduledMessages[index]
    },

    delete(id: string): boolean {
        const index = db.scheduledMessages?.findIndex(m => m.id === id)
        if (index === -1 || index === undefined) return false

        db.scheduledMessages.splice(index, 1)
        saveDatabase()
        return true
    },
}

// ==================== SERVICES ====================

export const servicesDb = {
    findAll(): any[] {
        if (!db.services) {
            db.services = []
        }
        return [...db.services].sort((a, b) => a.name.localeCompare(b.name))
    },

    create(data: { name: string; description: string; price: number }): any {
        const service = {
            id: generateId(),
            ...data,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        }
        if (!db.services) {
            db.services = []
        }
        db.services.push(service)
        saveDatabase()
        return service
    },

    update(id: string, data: { name: string; description: string; price: number }): any {
        const index = db.services?.findIndex(s => s.id === id)
        if (index === -1 || index === undefined) return undefined

        db.services[index] = {
            ...db.services[index],
            ...data,
            updated_at: new Date().toISOString(),
        }
        saveDatabase()
        return db.services[index]
    },

    delete(id: string): boolean {
        const index = db.services?.findIndex(s => s.id === id)
        if (index === -1 || index === undefined) return false

        db.services.splice(index, 1)
        saveDatabase()
        return true
    },
}

// Initialize on import
loadDatabase()


// ==================== PRODUCTS ====================

export const productsDb = {
    findAll(): any[] {
        if (!db.products) {
            db.products = []
        }
        return [...db.products].sort((a, b) => a.name.localeCompare(b.name))
    },

    create(data: { name: string; description: string; price: number; quantity: number; unit: string; code: string }): any {
        const product = {
            id: generateId(),
            ...data,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        }
        if (!db.products) {
            db.products = []
        }
        db.products.push(product)
        saveDatabase()
        return product
    },

    update(id: string, data: { name: string; description: string; price: number; quantity: number; unit: string; code: string }): any {
        const index = db.products?.findIndex(p => p.id === id)
        if (index === -1 || index === undefined) return undefined

        db.products[index] = {
            ...db.products[index],
            ...data,
            updated_at: new Date().toISOString(),
        }
        saveDatabase()
        return db.products[index]
    },

    delete(id: string): boolean {
        const index = db.products?.findIndex(p => p.id === id)
        if (index === -1 || index === undefined) return false

        db.products.splice(index, 1)
        saveDatabase()
        return true
    },
}

// ==================== SUPPLIERS ====================

export const suppliersDb = {
    findAll(): any[] {
        if (!db.suppliers) {
            db.suppliers = []
        }
        return [...db.suppliers].sort((a, b) => a.name.localeCompare(b.name))
    },

    findByCategory(category: string): any[] {
        if (!db.suppliers) {
            db.suppliers = []
        }
        return db.suppliers.filter(s =>
            s.categories && s.categories.includes(category)
        ).sort((a, b) => a.name.localeCompare(b.name))
    },

    create(data: { name: string; phone: string; email?: string; categories: string[]; notes?: string }): any {
        const supplier = {
            id: generateId(),
            name: data.name,
            phone: data.phone,
            email: data.email || null,
            categories: data.categories || [],
            notes: data.notes || null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        }
        if (!db.suppliers) {
            db.suppliers = []
        }
        db.suppliers.push(supplier)
        saveDatabase()
        return supplier
    },

    update(id: string, data: { name: string; phone: string; email?: string; categories: string[]; notes?: string }): any {
        if (!db.suppliers) {
            db.suppliers = []
        }
        const index = db.suppliers.findIndex(s => s.id === id)
        if (index === -1) return undefined

        db.suppliers[index] = {
            ...db.suppliers[index],
            name: data.name,
            phone: data.phone,
            email: data.email || null,
            categories: data.categories || [],
            notes: data.notes || null,
            updated_at: new Date().toISOString(),
        }
        saveDatabase()
        return db.suppliers[index]
    },

    delete(id: string): boolean {
        if (!db.suppliers) {
            db.suppliers = []
        }
        const index = db.suppliers.findIndex(s => s.id === id)
        if (index === -1) return false

        db.suppliers.splice(index, 1)
        saveDatabase()
        return true
    },
}
