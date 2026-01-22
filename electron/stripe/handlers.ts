import { ipcMain, shell } from 'electron'
import Stripe from 'stripe'
// @ts-ignore
import { config } from 'dotenv'
import path from 'path'
import { app } from 'electron'

// Load environment variables
const envPath = app.isPackaged
    ? path.join(process.resourcesPath, '.env')
    : path.join(process.cwd(), '.env')
config({ path: envPath })

// Lazy initialization of Stripe client
let stripeClient: Stripe | null = null

function getStripe(): Stripe {
    if (!stripeClient) {
        const secretKey = process.env.STRIPE_SECRET_KEY
        if (!secretKey) {
            console.warn('[Stripe] STRIPE_SECRET_KEY not configured')
            throw new Error('Stripe not configured')
        }
        stripeClient = new Stripe(secretKey, {
            apiVersion: '2025-12-15.clover' as Stripe.LatestApiVersion,
        })
    }
    return stripeClient
}

export function setupStripeHandlers() {
    // Create a checkout session
    ipcMain.handle('stripe:create-checkout', async (_event, params: {
        priceId: string
        userId?: string
        email?: string
        planType: string
    }) => {
        try {
            const stripe = getStripe()
            const { priceId, userId, email, planType } = params

            // Determine if this is a subscription or one-time payment
            const isSubscription = planType !== 'lifetime'

            const sessionParams: Stripe.Checkout.SessionCreateParams = {
                payment_method_types: ['card'],
                line_items: [
                    {
                        price: priceId,
                        quantity: 1,
                    },
                ],
                mode: isSubscription ? 'subscription' : 'payment',
                success_url: 'https://mechanic-manager.com/payment-success?session_id={CHECKOUT_SESSION_ID}',
                cancel_url: 'https://mechanic-manager.com/payment-cancelled',
                customer_email: email,
                metadata: {
                    userId: userId || '',
                    planType,
                },
                allow_promotion_codes: true,
            }

            // For subscriptions, add metadata
            if (isSubscription) {
                sessionParams.subscription_data = {
                    metadata: {
                        userId: userId || '',
                        planType,
                    },
                }
            }

            const session = await stripe.checkout.sessions.create(sessionParams)

            // Open the checkout URL in the default browser
            if (session.url) {
                shell.openExternal(session.url)
            }

            return { success: true, url: session.url, sessionId: session.id }
        } catch (error: any) {
            console.error('[Stripe] Error creating checkout session:', error)
            return { success: false, error: error.message }
        }
    })

    // Create a customer portal session (for managing subscriptions)
    ipcMain.handle('stripe:create-portal', async (_event, params: {
        customerId: string
    }) => {
        try {
            const stripe = getStripe()
            const { customerId } = params

            const session = await stripe.billingPortal.sessions.create({
                customer: customerId,
                return_url: 'https://mechanic-manager.com/settings',
            })

            if (session.url) {
                shell.openExternal(session.url)
            }

            return { success: true, url: session.url }
        } catch (error: any) {
            console.error('[Stripe] Error creating portal session:', error)
            return { success: false, error: error.message }
        }
    })

    // Get subscription status from Stripe
    ipcMain.handle('stripe:get-subscription', async (_event, params: {
        subscriptionId: string
    }) => {
        try {
            const stripe = getStripe()
            const { subscriptionId } = params

            const subscription = await stripe.subscriptions.retrieve(subscriptionId)

            return {
                success: true,
                subscription: {
                    id: subscription.id,
                    status: subscription.status,
                    currentPeriodEnd: new Date((subscription as any).current_period_end * 1000).toISOString(),
                    cancelAtPeriodEnd: subscription.cancel_at_period_end,
                },
            }
        } catch (error: any) {
            console.error('[Stripe] Error getting subscription:', error)
            return { success: false, error: error.message }
        }
    })

    console.log('[Stripe] IPC handlers ready')
}
