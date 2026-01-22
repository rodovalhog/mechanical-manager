import { ipcMain } from 'electron'
import { getDb, saveDatabase, generateId } from './db'

export function setupIpcHandlers() {
  // Client Handlers
  ipcMain.handle('get-clients', () => {
    const db = getDb()
    const stmt = db.prepare('SELECT * FROM Client ORDER BY createdAt DESC')
    const results: any[] = []
    while (stmt.step()) {
      results.push(stmt.getAsObject())
    }
    stmt.free()
    return results
  })

  ipcMain.handle('create-client', (_, data) => {
    const db = getDb()
    const id = generateId()
    const now = new Date().toISOString()
    db.run(
      'INSERT INTO Client (id, name, cpf, phone, email, address, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, data.name, data.cpf || null, data.phone || null, data.email || null, data.address || null, now, now]
    )
    saveDatabase()
    return { id, ...data, createdAt: now, updatedAt: now }
  })

  ipcMain.handle('update-client', (_, { id, ...data }) => {
    const db = getDb()
    const now = new Date().toISOString()
    db.run(
      'UPDATE Client SET name = ?, cpf = ?, phone = ?, email = ?, address = ?, updatedAt = ? WHERE id = ?',
      [data.name, data.cpf || null, data.phone || null, data.email || null, data.address || null, now, id]
    )
    saveDatabase()
    return { id, ...data, updatedAt: now }
  })

  ipcMain.handle('delete-client', (_, id) => {
    const db = getDb()
    db.run('DELETE FROM Client WHERE id = ?', [id])
    saveDatabase()
    return { success: true }
  })

  // Vehicle Handlers
  ipcMain.handle('get-vehicles', () => {
    const db = getDb()
    const stmt = db.prepare(`
      SELECT Vehicle.*, Client.name as ownerName 
      FROM Vehicle 
      LEFT JOIN Client ON Vehicle.ownerId = Client.id
    `)
    const results: any[] = []
    while (stmt.step()) {
      results.push(stmt.getAsObject())
    }
    stmt.free()
    return results
  })

  ipcMain.handle('create-vehicle', (_, data) => {
    const db = getDb()
    const id = generateId()
    db.run(
      'INSERT INTO Vehicle (id, plate, model, year, km, ownerId) VALUES (?, ?, ?, ?, ?, ?)',
      [id, data.plate, data.model, data.year || null, data.km || null, data.ownerId]
    )
    saveDatabase()
    return { id, ...data }
  })

  // Work Order Handlers
  ipcMain.handle('get-work-orders', () => {
    const db = getDb()
    const stmt = db.prepare(`
      SELECT WorkOrder.*, Client.name as clientName, Vehicle.plate as vehiclePlate, Vehicle.model as vehicleModel
      FROM WorkOrder 
      LEFT JOIN Client ON WorkOrder.clientId = Client.id
      LEFT JOIN Vehicle ON WorkOrder.vehicleId = Vehicle.id
      ORDER BY WorkOrder.createdAt DESC
    `)
    const results: any[] = []
    while (stmt.step()) {
      results.push(stmt.getAsObject())
    }
    stmt.free()
    return results
  })

  ipcMain.handle('create-work-order', (_, data) => {
    const db = getDb()
    const id = generateId()
    const now = new Date().toISOString()
    db.run(
      'INSERT INTO WorkOrder (id, clientId, vehicleId, status, description, total, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, data.clientId, data.vehicleId, data.status || 'DRAFT', data.description || null, data.total || 0, now, now]
    )
    saveDatabase()
    return { id, ...data, createdAt: now, updatedAt: now }
  })

  ipcMain.handle('update-work-order-status', (_, { id, status }) => {
    const db = getDb()
    const now = new Date().toISOString()
    db.run('UPDATE WorkOrder SET status = ?, updatedAt = ? WHERE id = ?', [status, now, id])
    saveDatabase()
    return { id, status, updatedAt: now }
  })
}
