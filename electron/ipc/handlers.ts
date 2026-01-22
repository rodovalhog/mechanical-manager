import { ipcMain, dialog, app } from 'electron'
import { clientsDb, vehiclesDb, workOrdersDb, saveDatabase, loadDatabase, settingsDb, scheduledMessagesDb, productsDb, servicesDb, suppliersDb, resetDatabase } from '../database/jsonDb'
import fs from 'fs'
import path from 'path'
import {
    initWhatsApp,
    disconnectWhatsApp,
    sendMessage,
    checkNumber,
    getWhatsAppStatus,
    getProfilePic,
    sendImage,
    sendFile,
} from '../whatsapp/service'
import { getServerInfo } from '../mobile/server'

export function setupIpcHandlers(): void {
    console.log('[IPC] Setting up handlers...')

    // ... (keep existing handlers)

    // System Reset
    ipcMain.handle('reset-system', () => {
        console.log('[IPC] reset-system called')
        resetDatabase()
        return { success: true }
    })

    // ==================== AUTH SESSION ====================
    const authSessionPath = path.join(app.getPath('userData'), 'auth-session.json')

    ipcMain.handle('auth:saveSession', (_, sessionData: string) => {
        try {
            fs.writeFileSync(authSessionPath, sessionData, 'utf-8')
            console.log('[Auth] Session saved to file')
            return { success: true }
        } catch (error) {
            console.error('[Auth] Error saving session:', error)
            return { success: false, error: String(error) }
        }
    })

    ipcMain.handle('auth:getSession', () => {
        try {
            if (fs.existsSync(authSessionPath)) {
                const data = fs.readFileSync(authSessionPath, 'utf-8')
                console.log('[Auth] Session loaded from file')
                return { success: true, data }
            }
            return { success: true, data: null }
        } catch (error) {
            console.error('[Auth] Error reading session:', error)
            return { success: false, error: String(error), data: null }
        }
    })

    ipcMain.handle('auth:clearSession', () => {
        try {
            if (fs.existsSync(authSessionPath)) {
                fs.unlinkSync(authSessionPath)
                console.log('[Auth] Session cleared')
            }
            return { success: true }
        } catch (error) {
            console.error('[Auth] Error clearing session:', error)
            return { success: false, error: String(error) }
        }
    })

    // ==================== CLIENTS ====================
    ipcMain.handle('clients:findAll', () => {
        console.log('[IPC] clients:findAll')
        return clientsDb.findAll()
    })

    ipcMain.handle('clients:findById', (_, id: string) => {
        return clientsDb.findById(id)
    })

    ipcMain.handle('clients:search', (_, query: string) => {
        return clientsDb.search(query)
    })

    ipcMain.handle('clients:create', (_, data) => {
        console.log('[IPC] clients:create', data)
        return clientsDb.create(data)
    })

    ipcMain.handle('clients:update', (_, { id, ...data }) => {
        return clientsDb.update(id, data)
    })

    ipcMain.handle('clients:delete', (_, id: string) => {
        return clientsDb.delete(id)
    })

    // ==================== VEHICLES ====================
    ipcMain.handle('vehicles:findAll', () => {
        return vehiclesDb.findAll()
    })

    ipcMain.handle('vehicles:findById', (_, id: string) => {
        return vehiclesDb.findById(id)
    })

    ipcMain.handle('vehicles:findByOwner', (_, ownerId: string) => {
        return vehiclesDb.findByOwner(ownerId)
    })

    ipcMain.handle('vehicles:create', (_, data) => {
        return vehiclesDb.create(data)
    })

    ipcMain.handle('vehicles:update', (_, { id, ...data }) => {
        return vehiclesDb.update(id, data)
    })

    ipcMain.handle('vehicles:delete', (_, id: string) => {
        return vehiclesDb.delete(id)
    })

    // ==================== WORK ORDERS ====================
    ipcMain.handle('workOrders:findAll', () => {
        return workOrdersDb.findAll()
    })

    ipcMain.handle('workOrders:findById', (_, id: string) => {
        return workOrdersDb.findById(id)
    })

    ipcMain.handle('workOrders:findByStatus', (_, status: string) => {
        return workOrdersDb.findByStatus(status)
    })

    ipcMain.handle('workOrders:create', (_, data) => {
        return workOrdersDb.create(data)
    })

    ipcMain.handle('workOrders:updateStatus', (_, { id, status }) => {
        return workOrdersDb.updateStatus(id, status)
    })

    ipcMain.handle('workOrders:delete', (_, id: string) => {
        return workOrdersDb.delete(id)
    })

    // ==================== DATABASE UTILS ====================
    ipcMain.handle('database:save', () => {
        saveDatabase()
        return { success: true }
    })

    // ==================== WHATSAPP ====================
    ipcMain.handle('whatsapp:init', async () => {
        console.log('[IPC] whatsapp:init')
        return await initWhatsApp()
    })

    ipcMain.handle('whatsapp:disconnect', async () => {
        console.log('[IPC] whatsapp:disconnect')
        return await disconnectWhatsApp()
    })

    ipcMain.handle('whatsapp:status', () => {
        return getWhatsAppStatus()
    })

    ipcMain.handle('whatsapp:send', async (_, { phone, message }) => {
        console.log('[IPC] whatsapp:send', phone)
        return await sendMessage(phone, message)
    })

    ipcMain.handle('whatsapp:sendImage', async (_, { phone, caption, imagePath }) => {
        console.log('[IPC] whatsapp:sendImage', phone)
        return await sendImage(phone, caption, imagePath)
    })

    ipcMain.handle('whatsapp:checkNumber', async (_, phone: string) => {
        return await checkNumber(phone)
    })

    ipcMain.handle('whatsapp:getProfilePic', async (_, phone: string) => {
        return await getProfilePic(phone)
    })

    ipcMain.handle('whatsapp:sendFile', async (_, { phone, base64Data, filename, caption }) => {
        console.log('[IPC] whatsapp:sendFile', phone, filename)
        return await sendFile(phone, base64Data, filename, caption)
    })

    // ==================== SETTINGS ====================
    ipcMain.handle('settings:get', () => {
        return settingsDb.get()
    })

    ipcMain.handle('settings:updateFollowUpMessages', (_, messages) => {
        return settingsDb.updateFollowUpMessages(messages)
    })

    ipcMain.handle('settings:updateCompletionMessage', (_, message) => {
        return settingsDb.updateCompletionMessage(message)
    })

    ipcMain.handle('settings:updatePreferredSendTime', (_, time: string) => {
        return settingsDb.updatePreferredSendTime(time)
    })

    ipcMain.handle('settings:updateWorkshopName', (_, name: string) => {
        return settingsDb.updateWorkshopName(name)
    })

    ipcMain.handle('settings:updateWorkshopDetails', (_, details) => {
        return settingsDb.updateWorkshopDetails(details)
    })

    ipcMain.handle('system:backup', async () => {
        const dbPath = path.join(app.getPath('userData'), 'database.json')
        const { filePath } = await dialog.showSaveDialog({
            title: 'Salvar Backup',
            defaultPath: `backup-oficina-${new Date().toISOString().split('T')[0]}.json`,
            filters: [{ name: 'JSON', extensions: ['json'] }]
        })

        if (filePath) {
            try {
                fs.copyFileSync(dbPath, filePath)
                return { success: true, path: filePath }
            } catch (error) {
                console.error('Backup error:', error)
                return { success: false, error: 'Erro ao salvar arquivo' }
            }
        }
        return { success: false, error: 'Cancelado pelo usuário' }
    })

    // System Restore
    ipcMain.handle('system:restore', async () => {
        const dbPath = path.join(app.getPath('userData'), 'database.json')
        const { filePaths } = await dialog.showOpenDialog({
            title: 'Restaurar Backup',
            filters: [{ name: 'JSON', extensions: ['json'] }],
            properties: ['openFile']
        })

        if (filePaths && filePaths.length > 0) {
            try {
                const backupPath = filePaths[0]
                const content = fs.readFileSync(backupPath, 'utf-8')
                JSON.parse(content) // Validate

                fs.copyFileSync(backupPath, dbPath)
                loadDatabase()

                return { success: true }
            } catch (error) {
                console.error('Restore error:', error)
                return { success: false, error: 'Arquivo inválido ou corrompido' }
            }
        }
        return { success: false, error: 'Cancelado pelo usuário' }
    })

    // ==================== SCHEDULED MESSAGES ====================
    ipcMain.handle('scheduledMessages:findAll', () => {
        return scheduledMessagesDb.findAll()
    })

    ipcMain.handle('scheduledMessages:create', (_, data) => {
        return scheduledMessagesDb.create(data)
    })

    ipcMain.handle('scheduledMessages:markSent', (_, id: string) => {
        return scheduledMessagesDb.markSent(id)
    })

    ipcMain.handle('scheduledMessages:delete', (_, id: string) => {
        return scheduledMessagesDb.delete(id)
    })

    // ==================== SERVICES ====================
    ipcMain.handle('services:findAll', () => {
        return servicesDb.findAll()
    })

    ipcMain.handle('services:create', (_, data) => {
        return servicesDb.create(data)
    })

    ipcMain.handle('services:update', (_, { id, ...data }) => {
        return servicesDb.update(id, data)
    })

    ipcMain.handle('services:delete', (_, id) => {
        return servicesDb.delete(id)
    })

    // ==================== PRODUCTS ====================
    ipcMain.handle('products:findAll', () => {
        return productsDb.findAll()
    })

    ipcMain.handle('products:create', (_, data) => {
        return productsDb.create(data)
    })

    ipcMain.handle('products:update', (_, { id, ...data }) => {
        return productsDb.update(id, data)
    })

    ipcMain.handle('products:delete', (_, id) => {
        return productsDb.delete(id)
    })

    // ==================== SUPPLIERS ====================
    ipcMain.handle('suppliers:findAll', () => {
        return suppliersDb.findAll()
    })

    ipcMain.handle('suppliers:findByCategory', (_, category: string) => {
        return suppliersDb.findByCategory(category)
    })

    ipcMain.handle('suppliers:create', (_, data) => {
        return suppliersDb.create(data)
    })

    ipcMain.handle('suppliers:update', (_, { id, ...data }) => {
        return suppliersDb.update(id, data)
    })

    ipcMain.handle('suppliers:delete', (_, id) => {
        return suppliersDb.delete(id)
    })

    // ==================== MOBILE ====================
    ipcMain.handle('mobile:getServerInfo', () => {
        return getServerInfo()
    })

    // ==================== PHOTOS ====================
    ipcMain.handle('photo:saveVehicle', async (_, { plate, base64Data }) => {
        try {
            const photosDir = path.join(app.getPath('userData'), 'photos')
            if (!fs.existsSync(photosDir)) {
                fs.mkdirSync(photosDir, { recursive: true })
            }

            // Extract base64 data
            const base64 = base64Data.replace(/^data:image\/\w+;base64,/, '')
            const buffer = Buffer.from(base64, 'base64')

            // Create filename using plate and timestamp
            const filename = `vehicle_${plate.replace(/[^a-zA-Z0-9]/g, '')}_${Date.now()}.jpg`
            const filePath = path.join(photosDir, filename)

            fs.writeFileSync(filePath, buffer)
            console.log('[Photo] Saved vehicle photo:', filePath)

            return filePath
        } catch (error) {
            console.error('[Photo] Error saving vehicle photo:', error)
            throw error
        }
    })

    ipcMain.handle('photo:loadAsBase64', async (_, filePath: string) => {
        try {
            if (!filePath || !fs.existsSync(filePath)) {
                return null
            }
            const buffer = fs.readFileSync(filePath)
            const base64 = buffer.toString('base64')
            const ext = path.extname(filePath).toLowerCase()
            const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg'
            return `data:${mimeType};base64,${base64}`
        } catch (error) {
            console.error('[Photo] Error loading photo:', error)
            return null
        }
    })

    ipcMain.handle('marketing:saveImage', async (_, { base64Data }) => {
        try {
            const marketingDir = path.join(app.getPath('userData'), 'marketing')
            if (!fs.existsSync(marketingDir)) {
                fs.mkdirSync(marketingDir, { recursive: true })
            }

            // Extract base64 data
            const base64 = base64Data.replace(/^data:image\/\w+;base64,/, '')
            const buffer = Buffer.from(base64, 'base64')

            // Create filename
            const filename = `marketing_${Date.now()}.jpg`
            const filePath = path.join(marketingDir, filename)

            fs.writeFileSync(filePath, buffer)
            console.log('[Marketing] Saved image:', filePath)

            return filePath
        } catch (error) {
            console.error('[Marketing] Error saving image:', error)
            throw error
        }
    })

    console.log('[IPC] Handlers ready')
}
