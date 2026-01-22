import { create, Whatsapp, CreateOptions } from '@wppconnect-team/wppconnect'
import { app, BrowserWindow } from 'electron'
import path from 'node:path'
import fs from 'node:fs'

// Import will be done lazily to avoid circular dependency
let triggerPendingMessages: (() => Promise<void>) | null = null

// Set the trigger function (called from main after scheduler is loaded)
export function setMessageTrigger(trigger: () => Promise<void>) {
    triggerPendingMessages = trigger
}

// WhatsApp client singleton
let client: Whatsapp | null = null
let isConnected = false
let qrCode: string | null = null
let mainWindow: BrowserWindow | null = null

// Session path in userData
const sessionPath = path.join(app.getPath('userData'), 'whatsapp-session')

// Ensure session directory exists
if (!fs.existsSync(sessionPath)) {
    fs.mkdirSync(sessionPath, { recursive: true })
}

// Set the main window reference for sending events
export function setMainWindow(window: BrowserWindow) {
    mainWindow = window
}

// Send event to renderer
function sendToRenderer(channel: string, data: any) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(channel, data)
    }
}

// Get connection status
export function getWhatsAppStatus() {
    return {
        isConnected,
        qrCode: qrCode,
    }
}

// Check if session exists and try to restore it automatically
export async function tryRestoreSession(): Promise<boolean> {
    const sessionDir = path.join(sessionPath, 'oficina-manager')
    const tokenFile = path.join(sessionDir, 'session.data.json')

    // Check if session files exist
    if (fs.existsSync(sessionDir) && fs.existsSync(tokenFile)) {
        console.log('[WhatsApp] Found existing session, attempting to restore...')
        try {
            const result = await initWhatsApp()
            if (result.success) {
                console.log('[WhatsApp] Session restored successfully')
                return true
            }
        } catch (error) {
            console.log('[WhatsApp] Could not restore session:', error)
        }
    } else {
        console.log('[WhatsApp] No existing session found')
    }
    return false
}

// Initialize WhatsApp client
export async function initWhatsApp(): Promise<{ success: boolean; error?: string }> {
    // If already has a client, clean it up first
    if (client) {
        try {
            await client.close()
        } catch (e) {
            // Ignore errors during cleanup
        }
        client = null
    }

    console.log('[WhatsApp] Initializing (single attempt)...')

    // Remove lock file if exists (prevents "browser already running" error)
    const lockFile = path.join(sessionPath, 'oficina-manager', 'SingletonLock')
    if (fs.existsSync(lockFile)) {
        try {
            fs.unlinkSync(lockFile)
            console.log('[WhatsApp] Removed stale lock file')
        } catch (e) {
            console.warn('[WhatsApp] Could not remove lock file:', e)
        }
    }

    try {
        const options: CreateOptions = {
            session: 'oficina-manager',
            folderNameToken: sessionPath,
            headless: true,
            useChrome: false,
            debug: false,
            logQR: false,
            // Auto close after 60 seconds if QR not scanned - no retry
            autoClose: 60000,
            catchQR: (base64Qr, _asciiQR, attempts, _urlCode) => {
                console.log('[WhatsApp] QR Code received, attempt:', attempts)
                qrCode = base64Qr
                isConnected = false
                sendToRenderer('whatsapp:qr', { qrCode: base64Qr })
            },
            statusFind: (statusSession, _session) => {
                console.log('[WhatsApp] Status:', statusSession)

                if (statusSession === 'isLogged' || statusSession === 'inChat') {
                    isConnected = true
                    qrCode = null
                    sendToRenderer('whatsapp:connected', { isConnected: true })
                    // Trigger pending messages on connection
                    if (triggerPendingMessages) {
                        console.log('[WhatsApp] Triggering pending messages...')
                        triggerPendingMessages()
                    }
                } else if (statusSession === 'notLogged' || statusSession === 'browserClose') {
                    isConnected = false
                    sendToRenderer('whatsapp:disconnected', { isConnected: false })
                } else if (statusSession === 'autocloseCalled' || statusSession === 'qrReadError' || statusSession === 'qrReadFail') {
                    // Connection failed or timed out - notify user but don't retry
                    isConnected = false
                    qrCode = null
                    client = null
                    console.log('[WhatsApp] Connection failed or timed out. User must manually reconnect.')
                    sendToRenderer('whatsapp:connection-failed', {
                        message: 'Conexão com WhatsApp falhou ou expirou. Vá até a página do WhatsApp para conectar.'
                    })
                }
            },
        }

        client = await create(options)

        client.onStateChange((state) => {
            console.log('[WhatsApp] State changed:', state)
            if (state === 'CONNECTED') {
                isConnected = true
                qrCode = null
                sendToRenderer('whatsapp:connected', { isConnected: true })
                // Trigger pending messages on connection
                if (triggerPendingMessages) {
                    console.log('[WhatsApp] Triggering pending messages on state change...')
                    triggerPendingMessages()
                }
            } else if (state === 'CONFLICT') {
                isConnected = false
                sendToRenderer('whatsapp:disconnected', { isConnected: false })
            }
        })

        console.log('[WhatsApp] Client created successfully')
        return { success: true }
    } catch (error: any) {
        const errorMsg = error?.message || String(error) || ''

        // Check if this is an expected "Auto Close" timeout (not a real error)
        const isAutoClose = errorMsg.includes('Auto Close') ||
            errorMsg.includes('autocloseCalled') ||
            errorMsg === 'undefined' ||
            !errorMsg

        // Reset state
        client = null
        isConnected = false
        qrCode = null

        if (isAutoClose) {
            // This is expected behavior - QR code wasn't scanned in time
            console.log('[WhatsApp] Connection timed out (QR not scanned). User can retry manually.')
            sendToRenderer('whatsapp:connection-failed', {
                message: 'Tempo expirado. Escaneie o QR Code para conectar.',
                isTimeout: true
            })
            // Return success:false but without error message to avoid showing alert
            return { success: false, error: '__timeout__' }
        }

        console.error('[WhatsApp] Error initializing:', errorMsg)

        // Notify user to manually connect
        sendToRenderer('whatsapp:connection-failed', {
            message: 'Não foi possível iniciar o WhatsApp. Vá até a página do WhatsApp para tentar novamente.'
        })

        return { success: false, error: errorMsg }
    }
}

// Disconnect WhatsApp
export async function disconnectWhatsApp(): Promise<{ success: boolean }> {
    if (client) {
        try {
            await client.logout()
            await client.close()
            client = null
            isConnected = false
            qrCode = null
            console.log('[WhatsApp] Disconnected')
            return { success: true }
        } catch (error) {
            console.error('[WhatsApp] Error disconnecting:', error)
        }
    }
    return { success: false }
}

// Send text message
export async function sendMessage(
    phone: string,
    message: string
): Promise<{ success: boolean; messageId?: string; error?: string }> {
    if (!client || !isConnected) {
        return { success: false, error: 'WhatsApp não está conectado' }
    }

    try {
        // Format phone number (remove non-digits and ensure country code)
        let formattedPhone = phone.replace(/\D/g, '')

        // Add Brazil country code if not present
        if (!formattedPhone.startsWith('55')) {
            formattedPhone = '55' + formattedPhone
        }

        // Add @c.us suffix for WhatsApp
        const chatId = formattedPhone + '@c.us'

        console.log(`[WhatsApp] Checking number: ${formattedPhone}`)

        // Check if number exists first
        try {
            const numberStatus = await client.checkNumberStatus(chatId)
            if (!numberStatus.numberExists) {
                return { success: false, error: `O número ${phone} não está cadastrado no WhatsApp` }
            }
        } catch (checkErr: any) {
            console.warn('[WhatsApp] Could not verify number:', checkErr.message)
        }

        console.log(`[WhatsApp] Sending message to: ${chatId}`)

        const result = await client.sendText(chatId, message)

        console.log('[WhatsApp] Message sent:', result.id)
        return { success: true, messageId: result.id }
    } catch (error: any) {
        console.error('[WhatsApp] Error sending message:', error)

        // User-friendly error messages
        const errorMsg = error.message || String(error)
        if (errorMsg.includes('No LID for user') || errorMsg.includes('not found')) {
            return { success: false, error: 'Número não encontrado no WhatsApp. Verifique se o número está correto e cadastrado.' }
        }

        return { success: false, error: errorMsg }
    }
}

// Send image message
export async function sendImage(phone: string, caption: string, imagePath: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
    if (!client || !isConnected) {
        return { success: false, error: 'WhatsApp não está conectado' }
    }

    try {
        // Format phone number (remove non-digits and ensure country code)
        let formattedPhone = phone.replace(/\D/g, '')

        // Add Brazil country code if not present
        if (!formattedPhone.startsWith('55')) {
            formattedPhone = '55' + formattedPhone
        }

        // Add @c.us suffix for WhatsApp
        const chatId = formattedPhone + '@c.us'

        console.log(`[WhatsApp] Sending image to: ${chatId}`)

        // Check if file exists
        if (!fs.existsSync(imagePath)) {
            return { success: false, error: 'Arquivo de imagem não encontrado' }
        }

        const result = await client.sendFile(
            chatId,
            imagePath,
            'image.jpg',
            caption
        )

        console.log('[WhatsApp] Image sent:', result.id)
        return { success: true, messageId: result.id }
    } catch (error: any) {
        console.error('[WhatsApp] Error sending image:', error)
        return { success: false, error: error.message || String(error) }
    }
}

// Send file (PDF, document, etc.) from base64 data
export async function sendFile(
    phone: string,
    base64Data: string,
    filename: string,
    caption?: string
): Promise<{ success: boolean; messageId?: string; error?: string }> {
    if (!client || !isConnected) {
        return { success: false, error: 'WhatsApp não está conectado' }
    }

    try {
        // Format phone number (remove non-digits and ensure country code)
        let formattedPhone = phone.replace(/\D/g, '')

        // Add Brazil country code if not present
        if (!formattedPhone.startsWith('55')) {
            formattedPhone = '55' + formattedPhone
        }

        // Add @c.us suffix for WhatsApp
        const chatId = formattedPhone + '@c.us'

        console.log(`[WhatsApp] Sending file to: ${chatId}, filename: ${filename}`)

        // Check if number exists first
        try {
            const numberStatus = await client.checkNumberStatus(chatId)
            if (!numberStatus.numberExists) {
                return { success: false, error: `O número ${phone} não está cadastrado no WhatsApp` }
            }
        } catch (checkErr: any) {
            console.warn('[WhatsApp] Could not verify number:', checkErr.message)
        }

        // Send file using base64 data
        // wppconnect accepts base64 data URIs directly
        const result = await client.sendFile(
            chatId,
            base64Data,
            filename,
            caption || ''
        )

        console.log('[WhatsApp] File sent:', result.id)
        return { success: true, messageId: result.id }
    } catch (error: any) {
        console.error('[WhatsApp] Error sending file:', error)
        return { success: false, error: error.message || String(error) }
    }
}

// Check if number exists on WhatsApp
export async function checkNumber(phone: string): Promise<{ exists: boolean; error?: string }> {
    if (!client || !isConnected) {
        return { exists: false, error: 'WhatsApp não está conectado' }
    }

    try {
        let formattedPhone = phone.replace(/\D/g, '')
        if (!formattedPhone.startsWith('55')) {
            formattedPhone = '55' + formattedPhone
        }

        const result = await client.checkNumberStatus(formattedPhone + '@c.us')
        return { exists: result.numberExists }
    } catch (error: any) {
        return { exists: false, error: error.message }
    }
}

// Get profile picture
export async function getProfilePic(phone: string): Promise<{ url?: string; error?: string }> {
    if (!client || !isConnected) {
        return { error: 'WhatsApp não está conectado' }
    }

    try {
        let formattedPhone = phone.replace(/\D/g, '')
        if (!formattedPhone.startsWith('55')) {
            formattedPhone = '55' + formattedPhone
        }

        const result = await client.getProfilePicFromServer(formattedPhone + '@c.us')
        const url = typeof result === 'string' ? result : result?.imgFull || result?.img || undefined
        return { url }
    } catch (error: any) {
        return { error: error.message }
    }
}

// Cleanup on app quit
export async function cleanupWhatsApp() {
    if (client) {
        try {
            await client.close()
        } catch (error) {
            console.error('[WhatsApp] Error closing:', error)
        }
        client = null
    }
}
