import { app } from 'electron'
import initSqlJs, { Database as SqlJsDatabase } from 'sql.js'
import path from 'node:path'
import fs from 'node:fs'

let db: SqlJsDatabase | null = null

// Get the user data directory (platform-specific)
const userDataPath = app.getPath('userData')
const dbPath = path.join(userDataPath, 'database.db')

// Ensure the database directory exists
if (!fs.existsSync(userDataPath)) {
  fs.mkdirSync(userDataPath, { recursive: true })
}

// Initialize database
export async function initializeDatabase() {
  console.log(`[Database] Initializing at: ${dbPath}`)

  const SQL = await initSqlJs()

  // Load existing database or create new one
  if (fs.existsSync(dbPath)) {
    const buffer = fs.readFileSync(dbPath)
    db = new SQL.Database(buffer)
  } else {
    db = new SQL.Database()
  }

  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS User (
      id TEXT PRIMARY KEY NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      name TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    
    CREATE TABLE IF NOT EXISTS Client (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      cpf TEXT UNIQUE,
      phone TEXT,
      email TEXT,
      address TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    
    CREATE TABLE IF NOT EXISTS Vehicle (
      id TEXT PRIMARY KEY NOT NULL,
      plate TEXT NOT NULL UNIQUE,
      model TEXT NOT NULL,
      year INTEGER,
      km INTEGER,
      ownerId TEXT NOT NULL,
      FOREIGN KEY (ownerId) REFERENCES Client(id) ON DELETE RESTRICT ON UPDATE CASCADE
    );
    
    CREATE TABLE IF NOT EXISTS WorkOrder (
      id TEXT PRIMARY KEY NOT NULL,
      clientId TEXT NOT NULL,
      vehicleId TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'DRAFT',
      description TEXT,
      total REAL NOT NULL DEFAULT 0.0,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (clientId) REFERENCES Client(id) ON DELETE RESTRICT ON UPDATE CASCADE,
      FOREIGN KEY (vehicleId) REFERENCES Vehicle(id) ON DELETE RESTRICT ON UPDATE CASCADE
    );
    
    CREATE TABLE IF NOT EXISTS WhatsAppConfig (
      id TEXT PRIMARY KEY NOT NULL,
      phoneId TEXT,
      wabaId TEXT,
      accessToken TEXT,
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `)

  // Save database to file
  saveDatabase()

  console.log('[Database] Initialized successfully!')
}

// Save database to file
export function saveDatabase() {
  if (db) {
    const data = db.export()
    const buffer = Buffer.from(data)
    fs.writeFileSync(dbPath, buffer)
  }
}

// Get database instance
export function getDb(): SqlJsDatabase {
  if (!db) {
    throw new Error('Database not initialized')
  }
  return db
}

// Cleanup on app quit
export function closeDatabase() {
  if (db) {
    saveDatabase()
    db.close()
    db = null
  }
}

// Helper to generate UUID
export function generateId(): string {
  return crypto.randomUUID()
}
