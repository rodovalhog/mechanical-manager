import { app } from 'electron'
import { createRequire } from 'node:module'
import path from 'node:path'
import fs from 'node:fs'

// Use createRequire to load CommonJS modules in ESM context
const require = createRequire(import.meta.url)
const initSqlJs = require('sql.js')

// Database singleton
let db: any = null

// Get database path in userData
export function getDatabasePath(): string {
  const userDataPath = app.getPath('userData')
  return path.join(userDataPath, 'oficina-manager.db')
}

// Initialize database
export async function initializeDatabase(): Promise<void> {
  const dbPath = getDatabasePath()
  const dbDir = path.dirname(dbPath)

  // Ensure directory exists
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true })
  }

  console.log(`[Database] Initializing at: ${dbPath}`)

  // Initialize sql.js
  const SQL = await initSqlJs()

  // Load existing database or create new one
  if (fs.existsSync(dbPath)) {
    const buffer = fs.readFileSync(dbPath)
    db = new SQL.Database(buffer)
  } else {
    db = new SQL.Database()
  }

  // Run migrations
  runMigrations()

  console.log('[Database] Initialized successfully!')
}

// Save database to file
export function saveDatabase(): void {
  if (db) {
    const dbPath = getDatabasePath()
    const data = db.export()
    const buffer = Buffer.from(data)
    fs.writeFileSync(dbPath, buffer)
  }
}

// Get database instance
export function getDb(): any {
  if (!db) {
    throw new Error('Database not initialized. Call initializeDatabase() first.')
  }
  return db
}

// Close database
export function closeDatabase(): void {
  if (db) {
    saveDatabase()
    db.close()
    db = null
    console.log('[Database] Closed')
  }
}

// Run a query and return results as objects
export function query<T = any>(sql: string, params: any[] = []): T[] {
  const stmt = db.prepare(sql)
  if (params.length > 0) {
    stmt.bind(params)
  }

  const results: T[] = []
  while (stmt.step()) {
    results.push(stmt.getAsObject() as T)
  }
  stmt.free()
  return results
}

// Run a statement (INSERT, UPDATE, DELETE)
export function run(sql: string, params: any[] = []): void {
  db.run(sql, params)
  saveDatabase()
}

// Generate UUID
export function generateId(): string {
  return crypto.randomUUID()
}

// Migration system
const CURRENT_VERSION = 1

function runMigrations(): void {
  const result = db.exec('PRAGMA user_version')
  const version = result.length > 0 && result[0].values.length > 0 ? result[0].values[0][0] : 0

  console.log(`[Database] Current version: ${version}, Target: ${CURRENT_VERSION}`)

  if (version < 1) {
    console.log('[Database] Running migration v1: Initial schema')
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        name TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `)

    db.run(`
      CREATE TABLE IF NOT EXISTS clients (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        cpf TEXT UNIQUE,
        phone TEXT,
        email TEXT,
        address TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `)

    db.run(`
      CREATE TABLE IF NOT EXISTS vehicles (
        id TEXT PRIMARY KEY,
        plate TEXT NOT NULL UNIQUE,
        model TEXT NOT NULL,
        brand TEXT,
        year INTEGER,
        color TEXT,
        km INTEGER,
        owner_id TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (owner_id) REFERENCES clients(id) ON DELETE CASCADE
      )
    `)

    db.run(`
      CREATE TABLE IF NOT EXISTS work_orders (
        id TEXT PRIMARY KEY,
        client_id TEXT NOT NULL,
        vehicle_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'DRAFT',
        description TEXT,
        total REAL NOT NULL DEFAULT 0.0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE RESTRICT,
        FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE RESTRICT
      )
    `)

    db.run(`
      CREATE TABLE IF NOT EXISTS whatsapp_config (
        id TEXT PRIMARY KEY,
        phone_id TEXT,
        waba_id TEXT,
        access_token TEXT,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `)

    db.run('PRAGMA user_version = 1')
    saveDatabase()
  }

  console.log('[Database] Migrations complete')
}

// Backup database
export function backupDatabase(): string | null {
  if (!db) return null

  const dbPath = getDatabasePath()
  const backupPath = dbPath.replace('.db', `-backup-${Date.now()}.db`)

  try {
    const data = db.export()
    const buffer = Buffer.from(data)
    fs.writeFileSync(backupPath, buffer)
    console.log(`[Database] Backup created: ${backupPath}`)
    return backupPath
  } catch (error) {
    console.error('[Database] Backup failed:', error)
    return null
  }
}
