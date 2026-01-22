import { query, run, generateId } from './connection'

// ==================== CLIENTS ====================

export interface Client {
    id: string
    name: string
    cpf: string | null
    phone: string | null
    email: string | null
    address: string | null
    created_at: string
    updated_at: string
}

export interface CreateClientInput {
    name: string
    cpf?: string
    phone?: string
    email?: string
    address?: string
}

export const clientsRepository = {
    findAll(): Client[] {
        return query<Client>('SELECT * FROM clients ORDER BY created_at DESC')
    },

    findById(id: string): Client | undefined {
        const results = query<Client>('SELECT * FROM clients WHERE id = ?', [id])
        return results[0]
    },

    search(searchQuery: string): Client[] {
        const pattern = `%${searchQuery}%`
        return query<Client>(
            'SELECT * FROM clients WHERE name LIKE ? OR cpf LIKE ? OR phone LIKE ? OR email LIKE ? ORDER BY name',
            [pattern, pattern, pattern, pattern]
        )
    },

    create(input: CreateClientInput): Client {
        const id = generateId()
        const now = new Date().toISOString()

        run(
            'INSERT INTO clients (id, name, cpf, phone, email, address, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [id, input.name, input.cpf || null, input.phone || null, input.email || null, input.address || null, now, now]
        )

        return this.findById(id)!
    },

    update(id: string, input: Partial<CreateClientInput>): Client | undefined {
        const existing = this.findById(id)
        if (!existing) return undefined

        const now = new Date().toISOString()
        run(
            'UPDATE clients SET name = ?, cpf = ?, phone = ?, email = ?, address = ?, updated_at = ? WHERE id = ?',
            [
                input.name ?? existing.name,
                input.cpf ?? existing.cpf,
                input.phone ?? existing.phone,
                input.email ?? existing.email,
                input.address ?? existing.address,
                now,
                id
            ]
        )

        return this.findById(id)
    },

    delete(id: string): boolean {
        const existing = this.findById(id)
        if (!existing) return false
        run('DELETE FROM clients WHERE id = ?', [id])
        return true
    }
}

// ==================== VEHICLES ====================

export interface Vehicle {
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

export interface CreateVehicleInput {
    plate: string
    model: string
    brand?: string
    year?: number
    color?: string
    km?: number
    owner_id: string
}

export const vehiclesRepository = {
    findAll(): Vehicle[] {
        return query<Vehicle>(`
      SELECT v.*, c.name as owner_name
      FROM vehicles v
      LEFT JOIN clients c ON v.owner_id = c.id
      ORDER BY v.created_at DESC
    `)
    },

    findById(id: string): Vehicle | undefined {
        const results = query<Vehicle>(`
      SELECT v.*, c.name as owner_name
      FROM vehicles v
      LEFT JOIN clients c ON v.owner_id = c.id
      WHERE v.id = ?
    `, [id])
        return results[0]
    },

    findByOwnerId(ownerId: string): Vehicle[] {
        return query<Vehicle>('SELECT * FROM vehicles WHERE owner_id = ? ORDER BY plate', [ownerId])
    },

    create(input: CreateVehicleInput): Vehicle {
        const id = generateId()
        const now = new Date().toISOString()

        run(
            'INSERT INTO vehicles (id, plate, model, brand, year, color, km, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [id, input.plate.toUpperCase(), input.model, input.brand || null, input.year || null, input.color || null, input.km || null, input.owner_id, now, now]
        )

        return this.findById(id)!
    },

    update(id: string, input: Partial<CreateVehicleInput>): Vehicle | undefined {
        const existing = this.findById(id)
        if (!existing) return undefined

        const now = new Date().toISOString()
        run(
            'UPDATE vehicles SET plate = ?, model = ?, brand = ?, year = ?, color = ?, km = ?, updated_at = ? WHERE id = ?',
            [
                input.plate?.toUpperCase() ?? existing.plate,
                input.model ?? existing.model,
                input.brand ?? existing.brand,
                input.year ?? existing.year,
                input.color ?? existing.color,
                input.km ?? existing.km,
                now,
                id
            ]
        )

        return this.findById(id)
    },

    delete(id: string): boolean {
        const existing = this.findById(id)
        if (!existing) return false
        run('DELETE FROM vehicles WHERE id = ?', [id])
        return true
    }
}

// ==================== WORK ORDERS ====================

export type WorkOrderStatus = 'DRAFT' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELED'

export interface WorkOrder {
    id: string
    client_id: string
    vehicle_id: string
    status: WorkOrderStatus
    description: string | null
    total: number
    client_name?: string
    vehicle_plate?: string
    vehicle_model?: string
    created_at: string
    updated_at: string
}

export interface CreateWorkOrderInput {
    client_id: string
    vehicle_id: string
    description?: string
    total?: number
}

export const workOrdersRepository = {
    findAll(): WorkOrder[] {
        return query<WorkOrder>(`
      SELECT wo.*, c.name as client_name, v.plate as vehicle_plate, v.model as vehicle_model
      FROM work_orders wo
      LEFT JOIN clients c ON wo.client_id = c.id
      LEFT JOIN vehicles v ON wo.vehicle_id = v.id
      ORDER BY wo.created_at DESC
    `)
    },

    findById(id: string): WorkOrder | undefined {
        const results = query<WorkOrder>(`
      SELECT wo.*, c.name as client_name, v.plate as vehicle_plate, v.model as vehicle_model
      FROM work_orders wo
      LEFT JOIN clients c ON wo.client_id = c.id
      LEFT JOIN vehicles v ON wo.vehicle_id = v.id
      WHERE wo.id = ?
    `, [id])
        return results[0]
    },

    findByStatus(status: WorkOrderStatus): WorkOrder[] {
        return query<WorkOrder>(`
      SELECT wo.*, c.name as client_name, v.plate as vehicle_plate, v.model as vehicle_model
      FROM work_orders wo
      LEFT JOIN clients c ON wo.client_id = c.id
      LEFT JOIN vehicles v ON wo.vehicle_id = v.id
      WHERE wo.status = ?
      ORDER BY wo.created_at DESC
    `, [status])
    },

    create(input: CreateWorkOrderInput): WorkOrder {
        const id = generateId()
        const now = new Date().toISOString()

        run(
            'INSERT INTO work_orders (id, client_id, vehicle_id, status, description, total, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [id, input.client_id, input.vehicle_id, 'DRAFT', input.description || null, input.total || 0, now, now]
        )

        return this.findById(id)!
    },

    updateStatus(id: string, status: WorkOrderStatus): WorkOrder | undefined {
        const existing = this.findById(id)
        if (!existing) return undefined

        const now = new Date().toISOString()
        run('UPDATE work_orders SET status = ?, updated_at = ? WHERE id = ?', [status, now, id])

        return this.findById(id)
    },

    delete(id: string): boolean {
        const existing = this.findById(id)
        if (!existing) return false
        run('DELETE FROM work_orders WHERE id = ?', [id])
        return true
    }
}
