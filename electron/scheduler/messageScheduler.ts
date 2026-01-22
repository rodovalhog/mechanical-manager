import { scheduledMessagesDb } from '../database/jsonDb'
import { sendMessage, getWhatsAppStatus } from '../whatsapp/service'

let checkInterval: NodeJS.Timeout | null = null

// Start the scheduled message checker
export function startScheduledMessageChecker(): void {
    if (checkInterval) {
        console.log('[Scheduler] Already running')
        return
    }

    console.log('[Scheduler] Starting scheduled message checker')

    // Check every 5 minutes
    checkInterval = setInterval(async () => {
        await checkAndSendPendingMessages()
    }, 5 * 60 * 1000)

    // Also check immediately on start
    checkAndSendPendingMessages()
}

// Stop the scheduler
export function stopScheduledMessageChecker(): void {
    if (checkInterval) {
        clearInterval(checkInterval)
        checkInterval = null
        console.log('[Scheduler] Stopped')
    }
}

// Check and send pending messages (exported for WhatsApp connection trigger)
export async function checkAndSendPendingMessages(): Promise<void> {
    try {
        // Check WhatsApp status first
        const status = getWhatsAppStatus()
        if (!status.isConnected) {
            console.log('[Scheduler] WhatsApp not connected, skipping check')
            return
        }

        // Get pending messages
        const pendingMessages = scheduledMessagesDb.findPending()

        if (pendingMessages.length === 0) {
            console.log('[Scheduler] No pending messages')
            return
        }

        console.log(`[Scheduler] Found ${pendingMessages.length} pending message(s)`)

        for (const msg of pendingMessages) {
            try {
                console.log(`[Scheduler] Sending ${msg.type} message to ${msg.phone}`)

                const result = await sendMessage(msg.phone, msg.message)

                if (result.success) {
                    scheduledMessagesDb.markSent(msg.id)
                    console.log(`[Scheduler] Message ${msg.id} sent successfully`)
                } else {
                    scheduledMessagesDb.markFailed(msg.id, result.error || 'Unknown error')
                    console.error(`[Scheduler] Message ${msg.id} failed:`, result.error)
                }
            } catch (error: any) {
                scheduledMessagesDb.markFailed(msg.id, error.message)
                console.error(`[Scheduler] Error sending message ${msg.id}:`, error)
            }

            // Wait a bit between messages to avoid spam detection
            await new Promise(resolve => setTimeout(resolve, 2000))
        }
    } catch (error) {
        console.error('[Scheduler] Error checking pending messages:', error)
    }
}

// Manual trigger for checking messages
export async function triggerMessageCheck(): Promise<{ sent: number; failed: number; pending: number }> {
    const status = getWhatsAppStatus()
    if (!status.isConnected) {
        return { sent: 0, failed: 0, pending: scheduledMessagesDb.findAll().filter(m => m.status === 'PENDING').length }
    }

    let sent = 0
    let failed = 0

    const pendingMessages = scheduledMessagesDb.findPending()

    for (const msg of pendingMessages) {
        try {
            const result = await sendMessage(msg.phone, msg.message)

            if (result.success) {
                scheduledMessagesDb.markSent(msg.id)
                sent++
            } else {
                scheduledMessagesDb.markFailed(msg.id, result.error || 'Unknown error')
                failed++
            }
        } catch (error: any) {
            scheduledMessagesDb.markFailed(msg.id, error.message)
            failed++
        }

        await new Promise(resolve => setTimeout(resolve, 2000))
    }

    const remaining = scheduledMessagesDb.findAll().filter(m => m.status === 'PENDING').length

    return { sent, failed, pending: remaining }
}
