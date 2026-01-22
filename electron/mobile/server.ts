import express from 'express'
import multer from 'multer'
import path from 'path'
import fs from 'fs'
import ip from 'ip'
import { app, BrowserWindow } from 'electron'
import { clientsDb, vehiclesDb, workOrdersDb } from '../database/jsonDb'

let server: any
const PORT = 3456

// HTML Templates
const getLayout = (title: string, content: string, activeTab: string = '') => `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>${title} - Mechanic Manager</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { 
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, sans-serif;
            background: #f3f4f6; 
            color: #1f2937;
            min-height: 100vh;
            padding-bottom: 80px;
        }
        .header {
            background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
            color: white;
            padding: 16px 20px;
            position: sticky;
            top: 0;
            z-index: 100;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .header h1 { font-size: 1.25rem; font-weight: 600; }
        .header p { font-size: 0.875rem; opacity: 0.9; }
        .container { padding: 16px; max-width: 600px; margin: 0 auto; }
        .card {
            background: white;
            border-radius: 12px;
            padding: 16px;
            margin-bottom: 12px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .card-title { font-weight: 600; margin-bottom: 8px; }
        .card-subtitle { color: #6b7280; font-size: 0.875rem; }
        .form-group { margin-bottom: 16px; }
        .form-group label { 
            display: block; 
            font-weight: 500; 
            margin-bottom: 6px; 
            font-size: 0.875rem;
            color: #374151;
        }
        .form-group input, .form-group select, .form-group textarea {
            width: 100%;
            padding: 12px;
            border: 1px solid #d1d5db;
            border-radius: 8px;
            font-size: 16px;
            transition: border-color 0.2s;
        }
        .form-group input:focus, .form-group select:focus {
            outline: none;
            border-color: #2563eb;
            box-shadow: 0 0 0 3px rgba(37,99,235,0.1);
        }
        .btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 12px 24px;
            border-radius: 8px;
            font-size: 1rem;
            font-weight: 600;
            border: none;
            cursor: pointer;
            width: 100%;
            transition: all 0.2s;
        }
        .btn-primary {
            background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
            color: white;
        }
        .btn-primary:active { transform: scale(0.98); }
        .btn-secondary {
            background: #f3f4f6;
            color: #374151;
            border: 1px solid #d1d5db;
        }
        .nav-bottom {
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            background: white;
            display: flex;
            justify-content: space-around;
            padding: 8px 0 max(8px, env(safe-area-inset-bottom));
            box-shadow: 0 -2px 10px rgba(0,0,0,0.1);
            z-index: 100;
        }
        .nav-item {
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 8px 16px;
            color: #6b7280;
            text-decoration: none;
            font-size: 0.75rem;
            border-radius: 8px;
            transition: all 0.2s;
        }
        .nav-item.active { color: #2563eb; background: #eff6ff; }
        .nav-item svg { width: 24px; height: 24px; margin-bottom: 4px; }
        .list-item {
            display: flex;
            align-items: center;
            padding: 12px;
            background: white;
            border-radius: 8px;
            margin-bottom: 8px;
            box-shadow: 0 1px 2px rgba(0,0,0,0.05);
            text-decoration: none;
            color: inherit;
        }
        .list-item:active { background: #f9fafb; }
        .list-avatar {
            width: 48px;
            height: 48px;
            border-radius: 50%;
            background: #e5e7eb;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 600;
            color: #6b7280;
            margin-right: 12px;
        }
        .list-content { flex: 1; }
        .list-title { font-weight: 500; }
        .list-subtitle { color: #6b7280; font-size: 0.875rem; }
        .success-message {
            background: #d1fae5;
            color: #065f46;
            padding: 12px;
            border-radius: 8px;
            margin-bottom: 16px;
            text-align: center;
        }
        .fab {
            position: fixed;
            bottom: 90px;
            right: 20px;
            width: 56px;
            height: 56px;
            border-radius: 50%;
            background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
            color: white;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 12px rgba(37,99,235,0.4);
            text-decoration: none;
            font-size: 24px;
        }
        .empty-state {
            text-align: center;
            padding: 40px 20px;
            color: #6b7280;
        }
        .empty-state svg { width: 64px; height: 64px; margin-bottom: 16px; opacity: 0.5; }
    </style>
</head>
<body>
    ${content}
    <nav class="nav-bottom">
        <a href="/" class="nav-item ${activeTab === 'home' ? 'active' : ''}">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/></svg>
            Início
        </a>
        <a href="/clients" class="nav-item ${activeTab === 'clients' ? 'active' : ''}">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/></svg>
            Clientes
        </a>
        <a href="/os" class="nav-item ${activeTab === 'os' ? 'active' : ''}">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
            OS
        </a>
        <a href="/photo" class="nav-item ${activeTab === 'photo' ? 'active' : ''}">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
            Foto
        </a>
    </nav>
</body>
</html>
`

const getHomePage = () => getLayout('Início', `
    <div class="header">
        <h1>📱 Mechanic Manager</h1>
        <p>Versão Mobile</p>
    </div>
    <div class="container">
        <a href="/clients/new" class="card" style="text-decoration:none; display:flex; align-items:center;">
            <div style="width:48px;height:48px;background:#dbeafe;border-radius:12px;display:flex;align-items:center;justify-content:center;margin-right:12px;font-size:24px;">👤</div>
            <div>
                <div class="card-title">Novo Cliente</div>
                <div class="card-subtitle">Cadastrar cliente rapidamente</div>
            </div>
        </a>
        <a href="/vehicles/new" class="card" style="text-decoration:none; display:flex; align-items:center;">
            <div style="width:48px;height:48px;background:#fef3c7;border-radius:12px;display:flex;align-items:center;justify-content:center;margin-right:12px;font-size:24px;">🚗</div>
            <div>
                <div class="card-title">Novo Veículo</div>
                <div class="card-subtitle">Cadastrar veículo de cliente</div>
            </div>
        </a>
        <a href="/photo" class="card" style="text-decoration:none; display:flex; align-items:center;">
            <div style="width:48px;height:48px;background:#d1fae5;border-radius:12px;display:flex;align-items:center;justify-content:center;margin-right:12px;font-size:24px;">📷</div>
            <div>
                <div class="card-title">Tirar Foto</div>
                <div class="card-subtitle">Fotografar veículo</div>
            </div>
        </a>
    </div>
`, 'home')

const getClientsListPage = (clients: any[], success?: string) => getLayout('Clientes', `
    <div class="header">
        <h1>👤 Clientes</h1>
        <p>${clients.length} cadastrados</p>
    </div>
    <div class="container">
        ${success ? `<div class="success-message">✅ ${success}</div>` : ''}
        ${clients.length === 0 ? `
            <div class="empty-state">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                <p>Nenhum cliente cadastrado</p>
            </div>
        ` : clients.map(c => `
            <div class="list-item">
                <div class="list-avatar">${(c.name || '?')[0].toUpperCase()}</div>
                <div class="list-content">
                    <div class="list-title">${c.name}</div>
                    <div class="list-subtitle">${c.phone || 'Sem telefone'}</div>
                </div>
            </div>
        `).join('')}
    </div>
    <a href="/clients/new" class="fab">+</a>
`, 'clients')

const getNewClientPage = () => getLayout('Novo Cliente', `
    <div class="header">
        <h1>👤 Novo Cliente</h1>
        <p>Preencha os dados</p>
    </div>
    <div class="container">
        <form action="/api/clients" method="POST">
            <div class="card">
                <div class="form-group">
                    <label>Nome *</label>
                    <input type="text" name="name" required placeholder="Nome completo">
                </div>
                <div class="form-group">
                    <label>Telefone *</label>
                    <input type="tel" name="phone" required placeholder="(00) 00000-0000">
                </div>
                <div class="form-group">
                    <label>CPF/CNPJ</label>
                    <input type="text" name="document" placeholder="000.000.000-00">
                </div>
                <div class="form-group">
                    <label>Email</label>
                    <input type="email" name="email" placeholder="email@exemplo.com">
                </div>
            </div>
            <button type="submit" class="btn btn-primary">Salvar Cliente</button>
        </form>
    </div>
`, 'clients')

const getVehiclesListPage = (vehicles: any[], clients: any[], success?: string) => getLayout('Veículos', `
    <div class="header">
        <h1>🚗 Veículos</h1>
        <p>${vehicles.length} cadastrados</p>
    </div>
    <div class="container">
        ${success ? `<div class="success-message">✅ ${success}</div>` : ''}
        ${vehicles.length === 0 ? `
            <div class="empty-state">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/></svg>
                <p>Nenhum veículo cadastrado</p>
            </div>
        ` : vehicles.map(v => {
    const client = clients.find((c: any) => c.id === v.client_id)
    return `
            <div class="list-item">
                <div class="list-avatar" style="background:#fef3c7;color:#92400e;">🚗</div>
                <div class="list-content">
                    <div class="list-title">${v.brand} ${v.model}</div>
                    <div class="list-subtitle">${v.plate} • ${client?.name || 'Sem dono'}</div>
                </div>
            </div>
        `}).join('')}
    </div>
    <a href="/vehicles/new" class="fab">+</a>
`, 'vehicles')

const getNewVehiclePage = (clients: any[]) => getLayout('Novo Veículo', `
    <div class="header">
        <h1>🚗 Novo Veículo</h1>
        <p>Preencha os dados</p>
    </div>
    <div class="container">
        <form action="/api/vehicles" method="POST" enctype="multipart/form-data">
            <div class="card">
                <div class="form-group">
                    <label>Cliente *</label>
                    <select name="client_id" required>
                        <option value="">Selecione o cliente</option>
                        ${clients.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Placa *</label>
                    <input type="text" name="plate" required placeholder="ABC-1234" style="text-transform:uppercase;">
                </div>
                <div class="form-group">
                    <label>Marca *</label>
                    <input type="text" name="brand" required placeholder="Ex: Volkswagen">
                </div>
                <div class="form-group">
                    <label>Modelo *</label>
                    <input type="text" name="model" required placeholder="Ex: Gol">
                </div>
                <div class="form-group">
                    <label>Ano</label>
                    <input type="number" name="year" placeholder="2020">
                </div>
                <div class="form-group">
                    <label>Cor</label>
                    <input type="text" name="color" placeholder="Ex: Prata">
                </div>
            </div>
            <div class="card">
                <div class="card-title">📷 Foto do Veículo</div>
                <div class="card-subtitle" style="margin-bottom:12px;">Opcional - tire uma foto do veículo</div>
                <label for="vehiclePhoto" style="display:block;padding:24px;text-align:center;border:2px dashed #d1d5db;border-radius:8px;cursor:pointer;transition:all 0.2s;">
                    <div id="photoPreviewContainer">
                        <div style="font-size:32px;margin-bottom:8px;">📷</div>
                        <div style="color:#6b7280;">Toque para tirar foto</div>
                    </div>
                    <img id="photoPreview" style="max-width:100%;border-radius:8px;display:none;">
                    <input type="file" id="vehiclePhoto" name="photo" accept="image/*" capture="environment" style="display:none;" onchange="previewVehiclePhoto(this)">
                </label>
            </div>
            <button type="submit" class="btn btn-primary">Salvar Veículo</button>
        </form>
    </div>
    <script>
        function previewVehiclePhoto(input) {
            if (input.files && input.files[0]) {
                var reader = new FileReader();
                reader.onload = function(e) {
                    document.getElementById('photoPreview').src = e.target.result;
                    document.getElementById('photoPreview').style.display = 'block';
                    document.getElementById('photoPreviewContainer').style.display = 'none';
                }
                reader.readAsDataURL(input.files[0]);
            }
        }
    </script>
`, 'vehicles')

const getPhotoPage = () => getLayout('Foto', `
    <div class="header">
        <h1>📷 Tirar Foto</h1>
        <p>Fotografe o veículo</p>
    </div>
    <div class="container">
        <form action="/upload" method="post" enctype="multipart/form-data">
            <div class="card" style="text-align:center;">
                <label for="fileInput" style="display:block;padding:40px;cursor:pointer;">
                    <div style="font-size:48px;margin-bottom:16px;">📷</div>
                    <div style="font-weight:500;">Toque para tirar foto</div>
                    <input type="file" id="fileInput" name="photo" accept="image/*" capture="environment" style="display:none;" onchange="previewImage(this)">
                </label>
                <img id="preview" style="max-width:100%;border-radius:8px;display:none;margin-top:16px;">
            </div>
            <button type="submit" class="btn btn-primary" id="submitBtn" disabled style="opacity:0.5;">Enviar Foto</button>
        </form>
    </div>
    <script>
        function previewImage(input) {
            if (input.files && input.files[0]) {
                var reader = new FileReader();
                reader.onload = function(e) {
                    document.getElementById('preview').src = e.target.result;
                    document.getElementById('preview').style.display = 'block';
                    document.getElementById('submitBtn').disabled = false;
                    document.getElementById('submitBtn').style.opacity = '1';
                }
                reader.readAsDataURL(input.files[0]);
            }
        }
    </script>
`, 'photo')

// OS Pages
const getStatusLabel = (status: string) => {
    const labels: any = {
        pending: '🟡 Pendente',
        in_progress: '🔵 Em Andamento',
        completed: '✅ Concluída',
        cancelled: '🔴 Cancelada'
    }
    return labels[status] || status
}

const getOSListPage = (orders: any[], clients: any[], vehicles: any[], success?: string) => getLayout('Ordens de Serviço', `
    <div class="header">
        <h1>📋 Ordens de Serviço</h1>
        <p>${orders.length} registradas</p>
    </div>
    <div class="container">
        ${success ? `<div class="success-message">✅ ${success}</div>` : ''}
        ${orders.length === 0 ? `
            <div class="empty-state">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                <p>Nenhuma OS cadastrada</p>
            </div>
        ` : orders.slice(0, 20).map(os => {
    const client = clients.find((c: any) => c.id === os.client_id)
    const vehicle = vehicles.find((v: any) => v.id === os.vehicle_id)
    return `
            <div class="list-item">
                <div class="list-avatar" style="background:#dbeafe;color:#1d4ed8;font-size:14px;">#${os.id?.slice(-4) || '?'}</div>
                <div class="list-content">
                    <div class="list-title">${client?.name || 'Cliente'} - ${vehicle?.plate || 'Veículo'}</div>
                    <div class="list-subtitle">${getStatusLabel(os.status)} • ${os.description?.slice(0, 30) || 'Sem descrição'}...</div>
                </div>
            </div>
        `}).join('')}
    </div>
    <a href="/os/new" class="fab">+</a>
`, 'os')

// Step 1: Search client by CPF/Phone
const getOSStep1Page = () => getLayout('Nova OS - Cliente', `
    <div class="header">
        <h1>📋 Nova OS (1/3)</h1>
        <p>Buscar cliente</p>
    </div>
    <div class="container">
        <div class="card">
            <div class="card-title">Buscar Cliente</div>
            <div class="card-subtitle" style="margin-bottom:16px;">Digite o CPF ou telefone do cliente</div>
            <form action="/os/search-client" method="GET">
                <div class="form-group">
                    <label>CPF ou Telefone</label>
                    <input type="text" name="q" placeholder="000.000.000-00 ou (00) 00000-0000" required>
                </div>
                <button type="submit" class="btn btn-primary">Buscar</button>
            </form>
        </div>
        <a href="/clients/new?redirect=/os/new" class="btn btn-secondary" style="margin-top:12px;">
            + Cadastrar Novo Cliente
        </a>
    </div>
`, 'os')

// Step 1.5: Client search results
const getOSClientResultPage = (client: any | null, query: string) => getLayout('Nova OS - Cliente', `
    <div class="header">
        <h1>📋 Nova OS (1/3)</h1>
        <p>Resultado da busca</p>
    </div>
    <div class="container">
        ${client ? `
            <div class="success-message">Cliente encontrado!</div>
            <div class="card">
                <div class="list-item" style="margin:0;box-shadow:none;">
                    <div class="list-avatar">${(client.name || '?')[0].toUpperCase()}</div>
                    <div class="list-content">
                        <div class="list-title">${client.name}</div>
                        <div class="list-subtitle">${client.phone || client.document || 'Sem dados'}</div>
                    </div>
                </div>
            </div>
            <a href="/os/step2?client_id=${client.id}" class="btn btn-primary" style="margin-top:16px;">
                Continuar com este cliente →
            </a>
        ` : `
            <div class="card" style="text-align:center;padding:24px;">
                <div style="font-size:48px;margin-bottom:16px;">🔍</div>
                <div class="card-title">Cliente não encontrado</div>
                <div class="card-subtitle">Nenhum cliente com "${query}"</div>
            </div>
            <a href="/os/new-client?q=${encodeURIComponent(query)}" class="btn btn-primary" style="margin-top:16px;">
                + Cadastrar Novo Cliente
            </a>
        `}
        <a href="/os/new" class="btn btn-secondary" style="margin-top:12px;">← Voltar</a>
    </div>
`, 'os')

// Step 1.5b: Create client inline
const getOSNewClientPage = (prefill: string) => getLayout('Nova OS - Novo Cliente', `
    <div class="header">
        <h1>👤 Novo Cliente</h1>
        <p>Cadastrar para a OS</p>
    </div>
    <div class="container">
        <form action="/os/create-client" method="POST">
            <div class="card">
                <div class="form-group">
                    <label>Nome *</label>
                    <input type="text" name="name" required placeholder="Nome completo">
                </div>
                <div class="form-group">
                    <label>Telefone *</label>
                    <input type="tel" name="phone" required placeholder="(00) 00000-0000" value="${prefill.match(/\d{10,11}/) ? prefill : ''}">
                </div>
                <div class="form-group">
                    <label>CPF/CNPJ</label>
                    <input type="text" name="document" placeholder="000.000.000-00" value="${prefill.match(/\d{11}/) ? prefill : ''}">
                </div>
            </div>
            <button type="submit" class="btn btn-primary">Cadastrar e Continuar</button>
        </form>
        <a href="/os/new" class="btn btn-secondary" style="margin-top:12px;">← Voltar</a>
    </div>
`, 'os')

// Step 2: Select or create vehicle
const getOSStep2Page = (client: any, vehicles: any[]) => getLayout('Nova OS - Veículo', `
    <div class="header">
        <h1>🚗 Nova OS (2/3)</h1>
        <p>Selecionar veículo</p>
    </div>
    <div class="container">
        <div class="card" style="margin-bottom:16px;">
            <div style="font-size:0.75rem;color:#6b7280;margin-bottom:4px;">Cliente:</div>
            <div style="font-weight:600;">${client.name}</div>
        </div>
        
        ${vehicles.length > 0 ? `
            <div class="card-title" style="margin-bottom:12px;">Veículos do cliente:</div>
            ${vehicles.map(v => `
                <a href="/os/step3?client_id=${client.id}&vehicle_id=${v.id}" class="list-item">
                    <div class="list-avatar" style="background:#fef3c7;color:#92400e;">🚗</div>
                    <div class="list-content">
                        <div class="list-title">${v.plate}</div>
                        <div class="list-subtitle">${v.brand || ''} ${v.model || ''}</div>
                    </div>
                    <div style="color:#2563eb;">→</div>
                </a>
            `).join('')}
        ` : `
            <div class="card" style="text-align:center;padding:24px;">
                <div style="font-size:48px;margin-bottom:16px;">🚗</div>
                <div class="card-title">Nenhum veículo</div>
                <div class="card-subtitle">Este cliente não tem veículos cadastrados</div>
            </div>
        `}
        
        <a href="/os/new-vehicle?client_id=${client.id}" class="btn btn-secondary" style="margin-top:16px;">
            + Cadastrar Novo Veículo
        </a>
        <a href="/os/new" class="btn btn-secondary" style="margin-top:8px;">← Voltar ao início</a>
    </div>
`, 'os')

// Step 2b: Create vehicle inline
const getOSNewVehiclePage = (client: any) => getLayout('Nova OS - Novo Veículo', `
    <div class="header">
        <h1>🚗 Novo Veículo</h1>
        <p>Para: ${client.name}</p>
    </div>
    <div class="container">
        <form action="/os/create-vehicle" method="POST" enctype="multipart/form-data">
            <input type="hidden" name="client_id" value="${client.id}">
            <div class="card">
                <div class="form-group">
                    <label>Placa *</label>
                    <input type="text" name="plate" required placeholder="ABC-1234" style="text-transform:uppercase;">
                </div>
                <div class="form-group">
                    <label>Marca</label>
                    <input type="text" name="brand" placeholder="Ex: Volkswagen">
                </div>
                <div class="form-group">
                    <label>Modelo *</label>
                    <input type="text" name="model" required placeholder="Ex: Gol">
                </div>
                <div class="form-group">
                    <label>Ano</label>
                    <input type="number" name="year" placeholder="2020">
                </div>
                <div class="form-group">
                    <label>Cor</label>
                    <input type="text" name="color" placeholder="Ex: Prata">
                </div>
            </div>
            <div class="card">
                <div class="card-title">📷 Foto do Veículo</div>
                <div class="card-subtitle" style="margin-bottom:12px;">Opcional - tire uma foto do veículo</div>
                <label for="osVehiclePhoto" style="display:block;padding:24px;text-align:center;border:2px dashed #d1d5db;border-radius:8px;cursor:pointer;">
                    <div id="osPhotoContainer">
                        <div style="font-size:32px;margin-bottom:8px;">📷</div>
                        <div style="color:#6b7280;">Toque para tirar foto</div>
                    </div>
                    <img id="osPhotoPreview" style="max-width:100%;border-radius:8px;display:none;">
                    <input type="file" id="osVehiclePhoto" name="photo" accept="image/*" capture="environment" style="display:none;" onchange="previewOsPhoto(this)">
                </label>
            </div>
            <button type="submit" class="btn btn-primary">Cadastrar Veículo</button>
        </form>
        <a href="/os/step2?client_id=${client.id}" class="btn btn-secondary" style="margin-top:12px;">← Voltar</a>
    </div>
    <script>
        function previewOsPhoto(input) {
            if (input.files && input.files[0]) {
                var reader = new FileReader();
                reader.onload = function(e) {
                    document.getElementById('osPhotoPreview').src = e.target.result;
                    document.getElementById('osPhotoPreview').style.display = 'block';
                    document.getElementById('osPhotoContainer').style.display = 'none';
                }
                reader.readAsDataURL(input.files[0]);
            }
        }
    </script>
`, 'os')

// Step 3: OS details and creation
const getOSStep3Page = (client: any, vehicle: any) => getLayout('Nova OS - Detalhes', `
    <div class="header">
        <h1>📋 Nova OS (3/3)</h1>
        <p>Detalhes do serviço</p>
    </div>
    <div class="container">
        <div class="card" style="margin-bottom:16px;">
            <div style="display:flex;gap:16px;">
                <div style="flex:1;">
                    <div style="font-size:0.75rem;color:#6b7280;">Cliente:</div>
                    <div style="font-weight:500;">${client.name}</div>
                </div>
                <div style="flex:1;">
                    <div style="font-size:0.75rem;color:#6b7280;">Veículo:</div>
                    <div style="font-weight:500;">${vehicle.plate}</div>
                    <div style="font-size:0.75rem;color:#6b7280;">${vehicle.brand || ''} ${vehicle.model || ''}</div>
                </div>
            </div>
        </div>
        
        <form action="/api/os" method="POST">
            <input type="hidden" name="client_id" value="${client.id}">
            <input type="hidden" name="vehicle_id" value="${vehicle.id}">
            <div class="card">
                <div class="form-group">
                    <label>Descrição do Serviço *</label>
                    <textarea name="description" required placeholder="Descreva o problema ou serviço a ser realizado..." rows="4" style="resize:none;"></textarea>
                </div>
                <div class="form-group">
                    <label>Quilometragem Atual</label>
                    <input type="number" name="mileage" placeholder="Ex: 45000">
                </div>
            </div>
            <button type="submit" class="btn btn-primary">✅ Abrir Ordem de Serviço</button>
        </form>
        <a href="/os/step2?client_id=${client.id}" class="btn btn-secondary" style="margin-top:12px;">← Voltar</a>
    </div>
`, 'os')


export function startMobileServer(mainWindow: BrowserWindow) {
    const expressApp = express()
    const uploadDir = path.join(app.getPath('userData'), 'photos')

    // Middleware
    expressApp.use(express.urlencoded({ extended: true }))
    expressApp.use(express.json())

    // Ensure upload dir exists
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true })
    }

    // Configure multer
    const storage = multer.diskStorage({
        destination: (_req: any, _file: any, cb: any) => cb(null, uploadDir),
        filename: (_req: any, file: any, cb: any) => {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9)
            cb(null, uniqueSuffix + path.extname(file.originalname))
        }
    })
    const upload = multer({ storage })

    // ==================== PAGES ====================
    expressApp.get('/', (_req: any, res: any) => res.send(getHomePage()))

    expressApp.get('/clients', (req: any, res: any) => {
        const clients = clientsDb.findAll()
        const success = req.query.success
        res.send(getClientsListPage(clients, success))
    })

    expressApp.get('/clients/new', (_req: any, res: any) => res.send(getNewClientPage()))

    expressApp.get('/vehicles', (req: any, res: any) => {
        const vehicles = vehiclesDb.findAll()
        const clients = clientsDb.findAll()
        const success = req.query.success
        res.send(getVehiclesListPage(vehicles, clients, success))
    })

    expressApp.get('/vehicles/new', (_req: any, res: any) => {
        const clients = clientsDb.findAll()
        res.send(getNewVehiclePage(clients))
    })

    expressApp.get('/photo', (_req: any, res: any) => res.send(getPhotoPage()))

    // OS Routes - Multi-step flow
    expressApp.get('/os', (req: any, res: any) => {
        const orders = workOrdersDb.findAll()
        const clients = clientsDb.findAll()
        const vehicles = vehiclesDb.findAll()
        const success = req.query.success
        res.send(getOSListPage(orders, clients, vehicles, success))
    })

    // Step 1: Start - Search client
    expressApp.get('/os/new', (_req: any, res: any) => {
        res.send(getOSStep1Page())
    })

    // Search client by CPF/phone
    expressApp.get('/os/search-client', (req: any, res: any) => {
        const query = (req.query.q || '').replace(/\D/g, '')
        const clients = clientsDb.findAll()
        const found = clients.find((c: any) =>
            c.phone?.replace(/\D/g, '').includes(query) ||
            c.cpf?.replace(/\D/g, '').includes(query)
        )
        res.send(getOSClientResultPage(found || null, req.query.q))
    })

    // Create client inline for OS
    expressApp.get('/os/new-client', (req: any, res: any) => {
        res.send(getOSNewClientPage(req.query.q || ''))
    })

    expressApp.post('/os/create-client', (req: any, res: any) => {
        try {
            const { name, phone, document } = req.body
            const newClient = clientsDb.create({ name, phone, document })
            mainWindow.webContents.send('mobile:data-changed', { type: 'client' })
            res.redirect(`/os/step2?client_id=${newClient.id}`)
        } catch (error) {
            console.error('[Mobile] Error creating client for OS:', error)
            res.status(500).send('Erro ao criar cliente')
        }
    })

    // Step 2: Select vehicle
    expressApp.get('/os/step2', (req: any, res: any) => {
        const clientId = req.query.client_id
        const clients = clientsDb.findAll()
        const client = clients.find((c: any) => c.id === clientId)
        if (!client) {
            res.redirect('/os/new')
            return
        }
        const allVehicles = vehiclesDb.findAll()
        const clientVehicles = allVehicles.filter((v: any) => v.owner_id === clientId)
        res.send(getOSStep2Page(client, clientVehicles))
    })

    // Create vehicle inline for OS
    expressApp.get('/os/new-vehicle', (req: any, res: any) => {
        const clientId = req.query.client_id
        const clients = clientsDb.findAll()
        const client = clients.find((c: any) => c.id === clientId)
        if (!client) {
            res.redirect('/os/new')
            return
        }
        res.send(getOSNewVehiclePage(client))
    })

    expressApp.post('/os/create-vehicle', upload.single('photo'), (req: any, res: any) => {
        try {
            const { client_id, plate, brand, model, year, color } = req.body
            const photoPath = req.file ? req.file.path : null
            const newVehicle = vehiclesDb.create({
                client_id,
                plate: plate.toUpperCase(),
                brand,
                model,
                year: year ? parseInt(year) : null,
                color,
                photo: photoPath
            })
            mainWindow.webContents.send('mobile:data-changed', { type: 'vehicle' })
            if (req.file) {
                mainWindow.webContents.send('mobile:photo-received', {
                    path: req.file.path,
                    filename: req.file.filename,
                    type: 'vehicle'
                })
            }
            res.redirect(`/os/step3?client_id=${client_id}&vehicle_id=${newVehicle.id}`)
        } catch (error) {
            console.error('[Mobile] Error creating vehicle for OS:', error)
            res.status(500).send('Erro ao criar veículo')
        }
    })

    // Step 3: OS details
    expressApp.get('/os/step3', (req: any, res: any) => {
        const { client_id, vehicle_id } = req.query
        const clients = clientsDb.findAll()
        const vehicles = vehiclesDb.findAll()
        const client = clients.find((c: any) => c.id === client_id)
        const vehicle = vehicles.find((v: any) => v.id === vehicle_id)
        if (!client || !vehicle) {
            res.redirect('/os/new')
            return
        }
        res.send(getOSStep3Page(client, vehicle))
    })


    // ==================== API ====================
    expressApp.post('/api/clients', (req: any, res: any) => {
        try {
            const { name, phone, document, email } = req.body
            clientsDb.create({ name, phone, document, email })
            mainWindow.webContents.send('mobile:data-changed', { type: 'client' })
            res.redirect('/clients?success=Cliente cadastrado!')
        } catch (error) {
            console.error('[Mobile] Error creating client:', error)
            res.status(500).send('Erro ao criar cliente')
        }
    })

    expressApp.post('/api/vehicles', upload.single('photo'), (req: any, res: any) => {
        try {
            const { client_id, plate, brand, model, year, color } = req.body
            const photoPath = req.file ? req.file.path : null
            vehiclesDb.create({
                client_id,
                plate: plate.toUpperCase(),
                brand,
                model,
                year: year ? parseInt(year) : null,
                color,
                photo: photoPath
            })
            mainWindow.webContents.send('mobile:data-changed', { type: 'vehicle' })
            if (req.file) {
                mainWindow.webContents.send('mobile:photo-received', {
                    path: req.file.path,
                    filename: req.file.filename,
                    type: 'vehicle'
                })
            }
            res.redirect('/vehicles?success=Veículo cadastrado!')
        } catch (error) {
            console.error('[Mobile] Error creating vehicle:', error)
            res.status(500).send('Erro ao criar veículo')
        }
    })

    // OS API
    expressApp.post('/api/os', (req: any, res: any) => {
        try {
            const { client_id, vehicle_id, description, mileage } = req.body
            workOrdersDb.create({
                client_id,
                vehicle_id,
                description,
                mileage: mileage ? parseInt(mileage) : null,
                status: 'pending',
                services: [],
                products: []
            })
            mainWindow.webContents.send('mobile:data-changed', { type: 'workorder' })
            res.redirect('/os?success=OS aberta com sucesso!')
        } catch (error) {
            console.error('[Mobile] Error creating OS:', error)
            res.status(500).send('Erro ao criar OS')
        }
    })

    // Photo upload
    expressApp.post('/upload', upload.single('photo'), (req: any, res: any) => {
        if (req.file) {
            console.log('[Mobile] Photo uploaded:', req.file.path)
            mainWindow.webContents.send('mobile:photo-received', {
                path: req.file.path,
                filename: req.file.filename,
                url: `file://${req.file.path}`
            })
            res.send(getLayout('Sucesso', `
                <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:60vh;text-align:center;padding:20px;">
                    <div style="font-size:64px;margin-bottom:16px;">✅</div>
                    <h2 style="margin-bottom:8px;">Foto Enviada!</h2>
                    <p style="color:#6b7280;margin-bottom:24px;">A foto foi salva no sistema.</p>
                    <a href="/photo" class="btn btn-primary" style="max-width:200px;">Tirar Outra</a>
                </div>
            `, 'photo'))
        } else {
            res.status(400).send('Erro ao enviar foto')
        }
    })

    // Start server
    try {
        // Close existing server if any
        if (server) {
            server.close()
            server = null
        }

        server = expressApp.listen(PORT, '0.0.0.0', () => {
            console.log(`[Mobile] Server running on port ${PORT}`)
        })
        server.on('error', (e: any) => {
            if (e.code === 'EADDRINUSE') {
                console.error(`[Mobile] Port ${PORT} is already in use. The mobile server may already be running.`)
            } else {
                console.error('[Mobile] Server error:', e)
            }
        })
    } catch (err) {
        console.error('[Mobile] Failed to start server:', err)
    }
}

export function stopMobileServer() {
    if (server) {
        server.close(() => {
            console.log('[Mobile] Server stopped')
        })
        server = null
    }
}

export function getServerInfo() {
    try {
        const address = ip.address()
        console.log('[Mobile] Getting server info:', address, PORT)
        return {
            ip: address,
            port: PORT,
            url: `http://${address}:${PORT}`
        }
    } catch (error) {
        console.error('[Mobile] Error getting IP:', error)
        return {
            ip: '127.0.0.1',
            port: PORT,
            url: `http://127.0.0.1:${PORT}`
        }
    }
}

