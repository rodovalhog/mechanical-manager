import { app, BrowserWindow, session } from 'electron'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { setupIpcHandlers } from './ipc/handlers'
import { setMainWindow, cleanupWhatsApp, setMessageTrigger, tryRestoreSession } from './whatsapp/service'
import { startMobileServer, stopMobileServer } from './mobile/server'
import { startScheduledMessageChecker, stopScheduledMessageChecker, checkAndSendPendingMessages } from './scheduler/messageScheduler'
import { setupStripeHandlers } from './stripe/handlers'

// Wire up WhatsApp connection trigger for pending messages
setMessageTrigger(checkAndSendPendingMessages)

// Configure Content-Security-Policy headers for production security
function setupCSP() {
  const isDev = !!process.env['VITE_DEV_SERVER_URL']

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    // In development, allow unsafe-inline for Vite HMR
    const scriptSrc = isDev
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'; "
      : "script-src 'self'; "

    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; " +
          scriptSrc +
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
          "font-src 'self' https://fonts.gstatic.com; " +
          "img-src 'self' data: blob: https:; " +
          "connect-src 'self' data: blob: https://viacep.com.br https://*.supabase.co wss://*.supabase.co; " +
          "object-src 'none'; " +
          "base-uri 'self'; " +
          "form-action 'self'; " +
          "frame-ancestors 'none'"
        ]
      }
    })
  })
}

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// The built directory structure
process.env.APP_ROOT = path.join(__dirname, '..')

export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, 'public') : RENDERER_DIST

let win: BrowserWindow | null

function createWindow() {
  console.log('[App] Creating window...')

  // Setup IPC handlers
  setupIpcHandlers()
  setupStripeHandlers()

  win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    icon: path.join(process.env.VITE_PUBLIC, 'electron-vite.svg'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'hiddenInset',
    show: false,
  })

  // Set main window for WhatsApp events
  setMainWindow(win)

  // Show window when ready
  win.once('ready-to-show', () => {
    win?.show()
  })

  win.webContents.on('did-finish-load', () => {
    win?.webContents.send('main-process-message', (new Date).toLocaleString())

    // Try to restore WhatsApp session automatically
    tryRestoreSession().then((restored) => {
      if (restored) {
        console.log('[App] WhatsApp session restored on startup')
      }
    })
  })

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL)
  } else {
    win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }

  // Open DevTools in development
  if (VITE_DEV_SERVER_URL) {
    win.webContents.openDevTools()
  }

  // Start scheduled message checker
  startScheduledMessageChecker()

  // Start mobile upload server
  startMobileServer(win)
}

// Cleanup on quit
app.on('before-quit', async () => {
  stopScheduledMessageChecker()
  stopMobileServer()
  await cleanupWhatsApp()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.whenReady().then(() => {
  setupCSP()
  createWindow()
})
