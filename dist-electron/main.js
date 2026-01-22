import { app, ipcMain, dialog, shell, BrowserWindow, session } from "electron";
import { fileURLToPath } from "node:url";
import path$1 from "node:path";
import fs$1 from "node:fs";
import fs$2 from "fs";
import path$2 from "path";
import { create } from "@wppconnect-team/wppconnect";
import express from "express";
import multer from "multer";
import ip from "ip";
import Stripe from "stripe";
const userDataPath = app.getPath("userData");
const dbPath = path$1.join(userDataPath, "database.json");
console.log(`[Database] Path: ${dbPath}`);
const defaultDb = {
  version: 1,
  clients: [],
  vehicles: [],
  workOrders: [],
  users: [],
  whatsappConfig: null,
  settings: {
    preferredSendTime: "09:00",
    // Default to 9am
    completionMessage: {
      enabled: true,
      message: "Olá {nome}! Seu veículo {veiculo} (placa {placa}) está pronto! Pode vir buscar quando quiser. Obrigado pela preferência!"
    },
    followUpMessages: {
      day7: {
        enabled: true,
        message: "Olá {nome}! Passamos aqui para saber se está tudo certo com o serviço realizado no seu {veiculo}. Qualquer problema, estamos à disposição!",
        delayDays: 7
      },
      day30: {
        enabled: true,
        message: "Olá {nome}! Faz 30 dias que realizamos o serviço no seu {veiculo}. Está tudo funcionando bem? Precisando de algo, conte conosco!",
        delayDays: 30
      },
      month6: {
        enabled: true,
        message: "Olá {nome}! Já se passaram 6 meses desde o último serviço no seu {veiculo}. Que tal agendar uma revisão? Estamos à disposição!",
        delayDays: 180
      }
    }
  },
  scheduledMessages: [],
  services: [],
  products: [],
  suppliers: []
};
let db = { ...defaultDb };
function loadDatabase() {
  try {
    if (fs$1.existsSync(dbPath)) {
      const data = fs$1.readFileSync(dbPath, "utf-8");
      db = JSON.parse(data);
      console.log(`[Database] Loaded ${db.clients.length} clients, ${db.vehicles.length} vehicles`);
    } else {
      db = { ...defaultDb };
      saveDatabase();
      console.log("[Database] Created new database");
    }
  } catch (error) {
    console.error("[Database] Error loading:", error);
    db = { ...defaultDb };
  }
}
function saveDatabase() {
  try {
    const dir = path$1.dirname(dbPath);
    if (!fs$1.existsSync(dir)) {
      fs$1.mkdirSync(dir, { recursive: true });
    }
    fs$1.writeFileSync(dbPath, JSON.stringify(db, null, 2), "utf-8");
    console.log("[Database] Saved");
  } catch (error) {
    console.error("[Database] Error saving:", error);
  }
}
function resetDatabase() {
  db.clients = [];
  db.vehicles = [];
  db.workOrders = [];
  db.users = [];
  db.whatsappConfig = null;
  db.scheduledMessages = [];
  db.services = [];
  if (db.products) db.products = [];
  saveDatabase();
  console.log("[Database] Reset complete");
}
function generateId() {
  return crypto.randomUUID();
}
const clientsDb = {
  findAll() {
    return [...db.clients].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },
  findById(id) {
    return db.clients.find((c) => c.id === id);
  },
  search(query) {
    const q = query.toLowerCase();
    return db.clients.filter(
      (c) => {
        var _a, _b, _c, _d;
        return ((_a = c.name) == null ? void 0 : _a.toLowerCase().includes(q)) || ((_b = c.cpf) == null ? void 0 : _b.includes(query)) || ((_c = c.phone) == null ? void 0 : _c.includes(query)) || ((_d = c.email) == null ? void 0 : _d.toLowerCase().includes(q));
      }
    );
  },
  create(data) {
    if (data.cpf) {
      const cleanCpf = data.cpf.replace(/\D/g, "");
      const existingClient = db.clients.find(
        (c) => c.cpf && c.cpf.replace(/\D/g, "") === cleanCpf
      );
      if (existingClient) {
        throw new Error(`CPF já cadastrado para o cliente: ${existingClient.name}`);
      }
    }
    const client2 = {
      id: generateId(),
      name: data.name,
      cpf: data.cpf || null,
      phone: data.phone || null,
      email: data.email || null,
      // Complete address
      cep: data.cep || null,
      street: data.street || null,
      number: data.number || null,
      complement: data.complement || null,
      neighborhood: data.neighborhood || null,
      city: data.city || null,
      state: data.state || null,
      created_at: (/* @__PURE__ */ new Date()).toISOString(),
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.clients.push(client2);
    saveDatabase();
    return client2;
  },
  update(id, data) {
    const index = db.clients.findIndex((c) => c.id === id);
    if (index === -1) return void 0;
    db.clients[index] = {
      ...db.clients[index],
      ...data,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    saveDatabase();
    return db.clients[index];
  },
  delete(id) {
    const index = db.clients.findIndex((c) => c.id === id);
    if (index === -1) return false;
    db.clients.splice(index, 1);
    saveDatabase();
    return true;
  }
};
const vehiclesDb = {
  findAll() {
    return db.vehicles.map((v) => {
      var _a;
      return {
        ...v,
        owner_name: (_a = db.clients.find((c) => c.id === v.owner_id)) == null ? void 0 : _a.name
      };
    }).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },
  findById(id) {
    var _a;
    const vehicle = db.vehicles.find((v) => v.id === id);
    if (!vehicle) return void 0;
    return {
      ...vehicle,
      owner_name: (_a = db.clients.find((c) => c.id === vehicle.owner_id)) == null ? void 0 : _a.name
    };
  },
  findByOwner(ownerId) {
    return db.vehicles.filter((v) => v.owner_id === ownerId);
  },
  create(data) {
    var _a;
    const vehicle = {
      id: generateId(),
      plate: (_a = data.plate) == null ? void 0 : _a.toUpperCase(),
      model: data.model,
      brand: data.brand || null,
      year: data.year || null,
      color: data.color || null,
      km: data.km || null,
      photo: data.photo || null,
      owner_id: data.owner_id || data.client_id,
      // Accept both field names
      created_at: (/* @__PURE__ */ new Date()).toISOString(),
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.vehicles.push(vehicle);
    saveDatabase();
    return this.findById(vehicle.id);
  },
  update(id, data) {
    var _a;
    const index = db.vehicles.findIndex((v) => v.id === id);
    if (index === -1) return void 0;
    db.vehicles[index] = {
      ...db.vehicles[index],
      ...data,
      plate: ((_a = data.plate) == null ? void 0 : _a.toUpperCase()) || db.vehicles[index].plate,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    saveDatabase();
    return this.findById(id);
  },
  delete(id) {
    const index = db.vehicles.findIndex((v) => v.id === id);
    if (index === -1) return false;
    db.vehicles.splice(index, 1);
    saveDatabase();
    return true;
  }
};
const workOrdersDb = {
  findAll() {
    return db.workOrders.map((wo) => {
      var _a, _b, _c;
      return {
        ...wo,
        client_name: (_a = db.clients.find((c) => c.id === wo.client_id)) == null ? void 0 : _a.name,
        vehicle_plate: (_b = db.vehicles.find((v) => v.id === wo.vehicle_id)) == null ? void 0 : _b.plate,
        vehicle_model: (_c = db.vehicles.find((v) => v.id === wo.vehicle_id)) == null ? void 0 : _c.model
      };
    }).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },
  findById(id) {
    var _a, _b, _c;
    const wo = db.workOrders.find((w) => w.id === id);
    if (!wo) return void 0;
    return {
      ...wo,
      client_name: (_a = db.clients.find((c) => c.id === wo.client_id)) == null ? void 0 : _a.name,
      vehicle_plate: (_b = db.vehicles.find((v) => v.id === wo.vehicle_id)) == null ? void 0 : _b.plate,
      vehicle_model: (_c = db.vehicles.find((v) => v.id === wo.vehicle_id)) == null ? void 0 : _c.model
    };
  },
  findByStatus(status) {
    return this.findAll().filter((wo) => wo.status === status);
  },
  create(data) {
    const wo = {
      id: generateId(),
      client_id: data.client_id,
      vehicle_id: data.vehicle_id,
      status: "DRAFT",
      description: data.description || null,
      items: data.items || [],
      // New field for storing individual items
      total: data.total || 0,
      created_at: (/* @__PURE__ */ new Date()).toISOString(),
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.workOrders.push(wo);
    saveDatabase();
    return this.findById(wo.id);
  },
  updateStatus(id, status) {
    const index = db.workOrders.findIndex((w) => w.id === id);
    if (index === -1) return void 0;
    db.workOrders[index] = {
      ...db.workOrders[index],
      status,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    saveDatabase();
    return this.findById(id);
  },
  delete(id) {
    const index = db.workOrders.findIndex((w) => w.id === id);
    if (index === -1) return false;
    db.workOrders.splice(index, 1);
    saveDatabase();
    return true;
  }
};
const settingsDb = {
  get() {
    if (!db.settings) {
      db.settings = { ...defaultDb.settings };
      saveDatabase();
    }
    if (!db.settings.completionMessage) {
      db.settings.completionMessage = { ...defaultDb.settings.completionMessage };
      saveDatabase();
    }
    if (!db.settings.preferredSendTime) {
      db.settings.preferredSendTime = defaultDb.settings.preferredSendTime;
      saveDatabase();
    }
    if (db.settings.followUpMessages) {
      let updated = false;
      if (db.settings.followUpMessages.day7 && typeof db.settings.followUpMessages.day7.delayDays === "undefined") {
        db.settings.followUpMessages.day7.delayDays = 7;
        updated = true;
      }
      if (db.settings.followUpMessages.day30 && typeof db.settings.followUpMessages.day30.delayDays === "undefined") {
        db.settings.followUpMessages.day30.delayDays = 30;
        updated = true;
      }
      if (db.settings.followUpMessages.month6 && typeof db.settings.followUpMessages.month6.delayDays === "undefined") {
        db.settings.followUpMessages.month6.delayDays = 180;
        updated = true;
      }
      if (updated) saveDatabase();
    }
    if (!db.settings.workshopDetails) {
      db.settings.workshopDetails = {
        name: db.settings.workshopName || "",
        documentType: "CPF",
        document: "",
        email: "",
        phone: "",
        address: {
          cep: "",
          street: "",
          number: "",
          complement: "",
          neighborhood: "",
          city: "",
          state: ""
        }
      };
      saveDatabase();
    }
    return db.settings;
  },
  updateFollowUpMessages(messages) {
    if (!db.settings) {
      db.settings = { ...defaultDb.settings };
    }
    db.settings.followUpMessages = messages;
    saveDatabase();
    return db.settings;
  },
  updateCompletionMessage(message) {
    if (!db.settings) {
      db.settings = { ...defaultDb.settings };
    }
    db.settings.completionMessage = message;
    saveDatabase();
    return db.settings;
  },
  updatePreferredSendTime(time) {
    if (!db.settings) {
      db.settings = { ...defaultDb.settings };
    }
    db.settings.preferredSendTime = time;
    saveDatabase();
    return db.settings;
  },
  updateWorkshopName(name) {
    if (!db.settings) {
      db.settings = { ...defaultDb.settings };
    }
    db.settings.workshopName = name;
    saveDatabase();
    return db.settings;
  },
  updateWorkshopDetails(details) {
    if (!db.settings) {
      db.settings = { ...defaultDb.settings };
    }
    db.settings.workshopDetails = details;
    saveDatabase();
    return db.settings;
  }
};
const scheduledMessagesDb = {
  findAll() {
    if (!db.scheduledMessages) {
      db.scheduledMessages = [];
    }
    return [...db.scheduledMessages].sort(
      (a, b) => new Date(a.scheduled_for).getTime() - new Date(b.scheduled_for).getTime()
    );
  },
  findPending() {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    return this.findAll().filter(
      (m) => m.status === "PENDING" && m.scheduled_for <= now
    );
  },
  create(data) {
    const msg = {
      id: generateId(),
      ...data,
      status: "PENDING",
      sent_at: null,
      error: null,
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (!db.scheduledMessages) {
      db.scheduledMessages = [];
    }
    db.scheduledMessages.push(msg);
    saveDatabase();
    return msg;
  },
  markSent(id) {
    var _a;
    const index = (_a = db.scheduledMessages) == null ? void 0 : _a.findIndex((m) => m.id === id);
    if (index === -1 || index === void 0) return void 0;
    db.scheduledMessages[index] = {
      ...db.scheduledMessages[index],
      status: "SENT",
      sent_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    saveDatabase();
    return db.scheduledMessages[index];
  },
  markFailed(id, error) {
    var _a;
    const index = (_a = db.scheduledMessages) == null ? void 0 : _a.findIndex((m) => m.id === id);
    if (index === -1 || index === void 0) return void 0;
    db.scheduledMessages[index] = {
      ...db.scheduledMessages[index],
      status: "FAILED",
      error
    };
    saveDatabase();
    return db.scheduledMessages[index];
  },
  delete(id) {
    var _a;
    const index = (_a = db.scheduledMessages) == null ? void 0 : _a.findIndex((m) => m.id === id);
    if (index === -1 || index === void 0) return false;
    db.scheduledMessages.splice(index, 1);
    saveDatabase();
    return true;
  }
};
const servicesDb = {
  findAll() {
    if (!db.services) {
      db.services = [];
    }
    return [...db.services].sort((a, b) => a.name.localeCompare(b.name));
  },
  create(data) {
    const service = {
      id: generateId(),
      ...data,
      created_at: (/* @__PURE__ */ new Date()).toISOString(),
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (!db.services) {
      db.services = [];
    }
    db.services.push(service);
    saveDatabase();
    return service;
  },
  update(id, data) {
    var _a;
    const index = (_a = db.services) == null ? void 0 : _a.findIndex((s) => s.id === id);
    if (index === -1 || index === void 0) return void 0;
    db.services[index] = {
      ...db.services[index],
      ...data,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    saveDatabase();
    return db.services[index];
  },
  delete(id) {
    var _a;
    const index = (_a = db.services) == null ? void 0 : _a.findIndex((s) => s.id === id);
    if (index === -1 || index === void 0) return false;
    db.services.splice(index, 1);
    saveDatabase();
    return true;
  }
};
loadDatabase();
const productsDb = {
  findAll() {
    if (!db.products) {
      db.products = [];
    }
    return [...db.products].sort((a, b) => a.name.localeCompare(b.name));
  },
  create(data) {
    const product = {
      id: generateId(),
      ...data,
      created_at: (/* @__PURE__ */ new Date()).toISOString(),
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (!db.products) {
      db.products = [];
    }
    db.products.push(product);
    saveDatabase();
    return product;
  },
  update(id, data) {
    var _a;
    const index = (_a = db.products) == null ? void 0 : _a.findIndex((p) => p.id === id);
    if (index === -1 || index === void 0) return void 0;
    db.products[index] = {
      ...db.products[index],
      ...data,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    saveDatabase();
    return db.products[index];
  },
  delete(id) {
    var _a;
    const index = (_a = db.products) == null ? void 0 : _a.findIndex((p) => p.id === id);
    if (index === -1 || index === void 0) return false;
    db.products.splice(index, 1);
    saveDatabase();
    return true;
  }
};
const suppliersDb = {
  findAll() {
    if (!db.suppliers) {
      db.suppliers = [];
    }
    return [...db.suppliers].sort((a, b) => a.name.localeCompare(b.name));
  },
  findByCategory(category) {
    if (!db.suppliers) {
      db.suppliers = [];
    }
    return db.suppliers.filter(
      (s) => s.categories && s.categories.includes(category)
    ).sort((a, b) => a.name.localeCompare(b.name));
  },
  create(data) {
    const supplier = {
      id: generateId(),
      name: data.name,
      phone: data.phone,
      email: data.email || null,
      categories: data.categories || [],
      notes: data.notes || null,
      created_at: (/* @__PURE__ */ new Date()).toISOString(),
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (!db.suppliers) {
      db.suppliers = [];
    }
    db.suppliers.push(supplier);
    saveDatabase();
    return supplier;
  },
  update(id, data) {
    if (!db.suppliers) {
      db.suppliers = [];
    }
    const index = db.suppliers.findIndex((s) => s.id === id);
    if (index === -1) return void 0;
    db.suppliers[index] = {
      ...db.suppliers[index],
      name: data.name,
      phone: data.phone,
      email: data.email || null,
      categories: data.categories || [],
      notes: data.notes || null,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    saveDatabase();
    return db.suppliers[index];
  },
  delete(id) {
    if (!db.suppliers) {
      db.suppliers = [];
    }
    const index = db.suppliers.findIndex((s) => s.id === id);
    if (index === -1) return false;
    db.suppliers.splice(index, 1);
    saveDatabase();
    return true;
  }
};
let triggerPendingMessages = null;
function setMessageTrigger(trigger) {
  triggerPendingMessages = trigger;
}
let client = null;
let isConnected = false;
let qrCode = null;
let mainWindow = null;
const sessionPath = path$1.join(app.getPath("userData"), "whatsapp-session");
if (!fs$1.existsSync(sessionPath)) {
  fs$1.mkdirSync(sessionPath, { recursive: true });
}
function setMainWindow(window) {
  mainWindow = window;
}
function sendToRenderer(channel, data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data);
  }
}
function getWhatsAppStatus() {
  return {
    isConnected,
    qrCode
  };
}
async function tryRestoreSession() {
  const sessionDir = path$1.join(sessionPath, "oficina-manager");
  const tokenFile = path$1.join(sessionDir, "session.data.json");
  if (fs$1.existsSync(sessionDir) && fs$1.existsSync(tokenFile)) {
    console.log("[WhatsApp] Found existing session, attempting to restore...");
    try {
      const result = await initWhatsApp();
      if (result.success) {
        console.log("[WhatsApp] Session restored successfully");
        return true;
      }
    } catch (error) {
      console.log("[WhatsApp] Could not restore session:", error);
    }
  } else {
    console.log("[WhatsApp] No existing session found");
  }
  return false;
}
async function initWhatsApp() {
  if (client) {
    try {
      await client.close();
    } catch (e) {
    }
    client = null;
  }
  console.log("[WhatsApp] Initializing (single attempt)...");
  const lockFile = path$1.join(sessionPath, "oficina-manager", "SingletonLock");
  if (fs$1.existsSync(lockFile)) {
    try {
      fs$1.unlinkSync(lockFile);
      console.log("[WhatsApp] Removed stale lock file");
    } catch (e) {
      console.warn("[WhatsApp] Could not remove lock file:", e);
    }
  }
  try {
    const options = {
      session: "oficina-manager",
      folderNameToken: sessionPath,
      headless: true,
      useChrome: false,
      debug: false,
      logQR: false,
      // Auto close after 60 seconds if QR not scanned - no retry
      autoClose: 6e4,
      catchQR: (base64Qr, _asciiQR, attempts, _urlCode) => {
        console.log("[WhatsApp] QR Code received, attempt:", attempts);
        qrCode = base64Qr;
        isConnected = false;
        sendToRenderer("whatsapp:qr", { qrCode: base64Qr });
      },
      statusFind: (statusSession, _session) => {
        console.log("[WhatsApp] Status:", statusSession);
        if (statusSession === "isLogged" || statusSession === "inChat") {
          isConnected = true;
          qrCode = null;
          sendToRenderer("whatsapp:connected", { isConnected: true });
          if (triggerPendingMessages) {
            console.log("[WhatsApp] Triggering pending messages...");
            triggerPendingMessages();
          }
        } else if (statusSession === "notLogged" || statusSession === "browserClose") {
          isConnected = false;
          sendToRenderer("whatsapp:disconnected", { isConnected: false });
        } else if (statusSession === "autocloseCalled" || statusSession === "qrReadError" || statusSession === "qrReadFail") {
          isConnected = false;
          qrCode = null;
          client = null;
          console.log("[WhatsApp] Connection failed or timed out. User must manually reconnect.");
          sendToRenderer("whatsapp:connection-failed", {
            message: "Conexão com WhatsApp falhou ou expirou. Vá até a página do WhatsApp para conectar."
          });
        }
      }
    };
    client = await create(options);
    client.onStateChange((state) => {
      console.log("[WhatsApp] State changed:", state);
      if (state === "CONNECTED") {
        isConnected = true;
        qrCode = null;
        sendToRenderer("whatsapp:connected", { isConnected: true });
        if (triggerPendingMessages) {
          console.log("[WhatsApp] Triggering pending messages on state change...");
          triggerPendingMessages();
        }
      } else if (state === "CONFLICT") {
        isConnected = false;
        sendToRenderer("whatsapp:disconnected", { isConnected: false });
      }
    });
    console.log("[WhatsApp] Client created successfully");
    return { success: true };
  } catch (error) {
    const errorMsg = (error == null ? void 0 : error.message) || String(error) || "";
    const isAutoClose = errorMsg.includes("Auto Close") || errorMsg.includes("autocloseCalled") || errorMsg === "undefined" || !errorMsg;
    client = null;
    isConnected = false;
    qrCode = null;
    if (isAutoClose) {
      console.log("[WhatsApp] Connection timed out (QR not scanned). User can retry manually.");
      sendToRenderer("whatsapp:connection-failed", {
        message: "Tempo expirado. Escaneie o QR Code para conectar.",
        isTimeout: true
      });
      return { success: false, error: "__timeout__" };
    }
    console.error("[WhatsApp] Error initializing:", errorMsg);
    sendToRenderer("whatsapp:connection-failed", {
      message: "Não foi possível iniciar o WhatsApp. Vá até a página do WhatsApp para tentar novamente."
    });
    return { success: false, error: errorMsg };
  }
}
async function disconnectWhatsApp() {
  if (client) {
    try {
      await client.logout();
      await client.close();
      client = null;
      isConnected = false;
      qrCode = null;
      console.log("[WhatsApp] Disconnected");
      return { success: true };
    } catch (error) {
      console.error("[WhatsApp] Error disconnecting:", error);
    }
  }
  return { success: false };
}
async function sendMessage(phone, message) {
  if (!client || !isConnected) {
    return { success: false, error: "WhatsApp não está conectado" };
  }
  try {
    let formattedPhone = phone.replace(/\D/g, "");
    if (!formattedPhone.startsWith("55")) {
      formattedPhone = "55" + formattedPhone;
    }
    const chatId = formattedPhone + "@c.us";
    console.log(`[WhatsApp] Checking number: ${formattedPhone}`);
    try {
      const numberStatus = await client.checkNumberStatus(chatId);
      if (!numberStatus.numberExists) {
        return { success: false, error: `O número ${phone} não está cadastrado no WhatsApp` };
      }
    } catch (checkErr) {
      console.warn("[WhatsApp] Could not verify number:", checkErr.message);
    }
    console.log(`[WhatsApp] Sending message to: ${chatId}`);
    const result = await client.sendText(chatId, message);
    console.log("[WhatsApp] Message sent:", result.id);
    return { success: true, messageId: result.id };
  } catch (error) {
    console.error("[WhatsApp] Error sending message:", error);
    const errorMsg = error.message || String(error);
    if (errorMsg.includes("No LID for user") || errorMsg.includes("not found")) {
      return { success: false, error: "Número não encontrado no WhatsApp. Verifique se o número está correto e cadastrado." };
    }
    return { success: false, error: errorMsg };
  }
}
async function sendImage(phone, caption, imagePath) {
  if (!client || !isConnected) {
    return { success: false, error: "WhatsApp não está conectado" };
  }
  try {
    let formattedPhone = phone.replace(/\D/g, "");
    if (!formattedPhone.startsWith("55")) {
      formattedPhone = "55" + formattedPhone;
    }
    const chatId = formattedPhone + "@c.us";
    console.log(`[WhatsApp] Sending image to: ${chatId}`);
    if (!fs$1.existsSync(imagePath)) {
      return { success: false, error: "Arquivo de imagem não encontrado" };
    }
    const result = await client.sendFile(
      chatId,
      imagePath,
      "image.jpg",
      caption
    );
    console.log("[WhatsApp] Image sent:", result.id);
    return { success: true, messageId: result.id };
  } catch (error) {
    console.error("[WhatsApp] Error sending image:", error);
    return { success: false, error: error.message || String(error) };
  }
}
async function sendFile(phone, base64Data, filename, caption) {
  if (!client || !isConnected) {
    return { success: false, error: "WhatsApp não está conectado" };
  }
  try {
    let formattedPhone = phone.replace(/\D/g, "");
    if (!formattedPhone.startsWith("55")) {
      formattedPhone = "55" + formattedPhone;
    }
    const chatId = formattedPhone + "@c.us";
    console.log(`[WhatsApp] Sending file to: ${chatId}, filename: ${filename}`);
    try {
      const numberStatus = await client.checkNumberStatus(chatId);
      if (!numberStatus.numberExists) {
        return { success: false, error: `O número ${phone} não está cadastrado no WhatsApp` };
      }
    } catch (checkErr) {
      console.warn("[WhatsApp] Could not verify number:", checkErr.message);
    }
    const result = await client.sendFile(
      chatId,
      base64Data,
      filename,
      caption || ""
    );
    console.log("[WhatsApp] File sent:", result.id);
    return { success: true, messageId: result.id };
  } catch (error) {
    console.error("[WhatsApp] Error sending file:", error);
    return { success: false, error: error.message || String(error) };
  }
}
async function checkNumber(phone) {
  if (!client || !isConnected) {
    return { exists: false, error: "WhatsApp não está conectado" };
  }
  try {
    let formattedPhone = phone.replace(/\D/g, "");
    if (!formattedPhone.startsWith("55")) {
      formattedPhone = "55" + formattedPhone;
    }
    const result = await client.checkNumberStatus(formattedPhone + "@c.us");
    return { exists: result.numberExists };
  } catch (error) {
    return { exists: false, error: error.message };
  }
}
async function getProfilePic(phone) {
  if (!client || !isConnected) {
    return { error: "WhatsApp não está conectado" };
  }
  try {
    let formattedPhone = phone.replace(/\D/g, "");
    if (!formattedPhone.startsWith("55")) {
      formattedPhone = "55" + formattedPhone;
    }
    const result = await client.getProfilePicFromServer(formattedPhone + "@c.us");
    const url = typeof result === "string" ? result : (result == null ? void 0 : result.imgFull) || (result == null ? void 0 : result.img) || void 0;
    return { url };
  } catch (error) {
    return { error: error.message };
  }
}
async function cleanupWhatsApp() {
  if (client) {
    try {
      await client.close();
    } catch (error) {
      console.error("[WhatsApp] Error closing:", error);
    }
    client = null;
  }
}
let server;
const PORT = 3456;
const getLayout = (title, content, activeTab = "") => `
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
        <a href="/" class="nav-item ${activeTab === "home" ? "active" : ""}">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/></svg>
            Início
        </a>
        <a href="/clients" class="nav-item ${activeTab === "clients" ? "active" : ""}">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/></svg>
            Clientes
        </a>
        <a href="/os" class="nav-item ${activeTab === "os" ? "active" : ""}">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
            OS
        </a>
        <a href="/photo" class="nav-item ${activeTab === "photo" ? "active" : ""}">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
            Foto
        </a>
    </nav>
</body>
</html>
`;
const getHomePage = () => getLayout("Início", `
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
`, "home");
const getClientsListPage = (clients, success) => getLayout("Clientes", `
    <div class="header">
        <h1>👤 Clientes</h1>
        <p>${clients.length} cadastrados</p>
    </div>
    <div class="container">
        ${success ? `<div class="success-message">✅ ${success}</div>` : ""}
        ${clients.length === 0 ? `
            <div class="empty-state">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                <p>Nenhum cliente cadastrado</p>
            </div>
        ` : clients.map((c) => `
            <div class="list-item">
                <div class="list-avatar">${(c.name || "?")[0].toUpperCase()}</div>
                <div class="list-content">
                    <div class="list-title">${c.name}</div>
                    <div class="list-subtitle">${c.phone || "Sem telefone"}</div>
                </div>
            </div>
        `).join("")}
    </div>
    <a href="/clients/new" class="fab">+</a>
`, "clients");
const getNewClientPage = () => getLayout("Novo Cliente", `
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
`, "clients");
const getVehiclesListPage = (vehicles, clients, success) => getLayout("Veículos", `
    <div class="header">
        <h1>🚗 Veículos</h1>
        <p>${vehicles.length} cadastrados</p>
    </div>
    <div class="container">
        ${success ? `<div class="success-message">✅ ${success}</div>` : ""}
        ${vehicles.length === 0 ? `
            <div class="empty-state">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/></svg>
                <p>Nenhum veículo cadastrado</p>
            </div>
        ` : vehicles.map((v) => {
  const client2 = clients.find((c) => c.id === v.client_id);
  return `
            <div class="list-item">
                <div class="list-avatar" style="background:#fef3c7;color:#92400e;">🚗</div>
                <div class="list-content">
                    <div class="list-title">${v.brand} ${v.model}</div>
                    <div class="list-subtitle">${v.plate} • ${(client2 == null ? void 0 : client2.name) || "Sem dono"}</div>
                </div>
            </div>
        `;
}).join("")}
    </div>
    <a href="/vehicles/new" class="fab">+</a>
`, "vehicles");
const getNewVehiclePage = (clients) => getLayout("Novo Veículo", `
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
                        ${clients.map((c) => `<option value="${c.id}">${c.name}</option>`).join("")}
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
    <\/script>
`, "vehicles");
const getPhotoPage = () => getLayout("Foto", `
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
    <\/script>
`, "photo");
const getStatusLabel = (status) => {
  const labels = {
    pending: "🟡 Pendente",
    in_progress: "🔵 Em Andamento",
    completed: "✅ Concluída",
    cancelled: "🔴 Cancelada"
  };
  return labels[status] || status;
};
const getOSListPage = (orders, clients, vehicles, success) => getLayout("Ordens de Serviço", `
    <div class="header">
        <h1>📋 Ordens de Serviço</h1>
        <p>${orders.length} registradas</p>
    </div>
    <div class="container">
        ${success ? `<div class="success-message">✅ ${success}</div>` : ""}
        ${orders.length === 0 ? `
            <div class="empty-state">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                <p>Nenhuma OS cadastrada</p>
            </div>
        ` : orders.slice(0, 20).map((os) => {
  var _a, _b;
  const client2 = clients.find((c) => c.id === os.client_id);
  const vehicle = vehicles.find((v) => v.id === os.vehicle_id);
  return `
            <div class="list-item">
                <div class="list-avatar" style="background:#dbeafe;color:#1d4ed8;font-size:14px;">#${((_a = os.id) == null ? void 0 : _a.slice(-4)) || "?"}</div>
                <div class="list-content">
                    <div class="list-title">${(client2 == null ? void 0 : client2.name) || "Cliente"} - ${(vehicle == null ? void 0 : vehicle.plate) || "Veículo"}</div>
                    <div class="list-subtitle">${getStatusLabel(os.status)} • ${((_b = os.description) == null ? void 0 : _b.slice(0, 30)) || "Sem descrição"}...</div>
                </div>
            </div>
        `;
}).join("")}
    </div>
    <a href="/os/new" class="fab">+</a>
`, "os");
const getOSStep1Page = () => getLayout("Nova OS - Cliente", `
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
`, "os");
const getOSClientResultPage = (client2, query) => getLayout("Nova OS - Cliente", `
    <div class="header">
        <h1>📋 Nova OS (1/3)</h1>
        <p>Resultado da busca</p>
    </div>
    <div class="container">
        ${client2 ? `
            <div class="success-message">Cliente encontrado!</div>
            <div class="card">
                <div class="list-item" style="margin:0;box-shadow:none;">
                    <div class="list-avatar">${(client2.name || "?")[0].toUpperCase()}</div>
                    <div class="list-content">
                        <div class="list-title">${client2.name}</div>
                        <div class="list-subtitle">${client2.phone || client2.document || "Sem dados"}</div>
                    </div>
                </div>
            </div>
            <a href="/os/step2?client_id=${client2.id}" class="btn btn-primary" style="margin-top:16px;">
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
`, "os");
const getOSNewClientPage = (prefill) => getLayout("Nova OS - Novo Cliente", `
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
                    <input type="tel" name="phone" required placeholder="(00) 00000-0000" value="${prefill.match(/\d{10,11}/) ? prefill : ""}">
                </div>
                <div class="form-group">
                    <label>CPF/CNPJ</label>
                    <input type="text" name="document" placeholder="000.000.000-00" value="${prefill.match(/\d{11}/) ? prefill : ""}">
                </div>
            </div>
            <button type="submit" class="btn btn-primary">Cadastrar e Continuar</button>
        </form>
        <a href="/os/new" class="btn btn-secondary" style="margin-top:12px;">← Voltar</a>
    </div>
`, "os");
const getOSStep2Page = (client2, vehicles) => getLayout("Nova OS - Veículo", `
    <div class="header">
        <h1>🚗 Nova OS (2/3)</h1>
        <p>Selecionar veículo</p>
    </div>
    <div class="container">
        <div class="card" style="margin-bottom:16px;">
            <div style="font-size:0.75rem;color:#6b7280;margin-bottom:4px;">Cliente:</div>
            <div style="font-weight:600;">${client2.name}</div>
        </div>
        
        ${vehicles.length > 0 ? `
            <div class="card-title" style="margin-bottom:12px;">Veículos do cliente:</div>
            ${vehicles.map((v) => `
                <a href="/os/step3?client_id=${client2.id}&vehicle_id=${v.id}" class="list-item">
                    <div class="list-avatar" style="background:#fef3c7;color:#92400e;">🚗</div>
                    <div class="list-content">
                        <div class="list-title">${v.plate}</div>
                        <div class="list-subtitle">${v.brand || ""} ${v.model || ""}</div>
                    </div>
                    <div style="color:#2563eb;">→</div>
                </a>
            `).join("")}
        ` : `
            <div class="card" style="text-align:center;padding:24px;">
                <div style="font-size:48px;margin-bottom:16px;">🚗</div>
                <div class="card-title">Nenhum veículo</div>
                <div class="card-subtitle">Este cliente não tem veículos cadastrados</div>
            </div>
        `}
        
        <a href="/os/new-vehicle?client_id=${client2.id}" class="btn btn-secondary" style="margin-top:16px;">
            + Cadastrar Novo Veículo
        </a>
        <a href="/os/new" class="btn btn-secondary" style="margin-top:8px;">← Voltar ao início</a>
    </div>
`, "os");
const getOSNewVehiclePage = (client2) => getLayout("Nova OS - Novo Veículo", `
    <div class="header">
        <h1>🚗 Novo Veículo</h1>
        <p>Para: ${client2.name}</p>
    </div>
    <div class="container">
        <form action="/os/create-vehicle" method="POST" enctype="multipart/form-data">
            <input type="hidden" name="client_id" value="${client2.id}">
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
        <a href="/os/step2?client_id=${client2.id}" class="btn btn-secondary" style="margin-top:12px;">← Voltar</a>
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
    <\/script>
`, "os");
const getOSStep3Page = (client2, vehicle) => getLayout("Nova OS - Detalhes", `
    <div class="header">
        <h1>📋 Nova OS (3/3)</h1>
        <p>Detalhes do serviço</p>
    </div>
    <div class="container">
        <div class="card" style="margin-bottom:16px;">
            <div style="display:flex;gap:16px;">
                <div style="flex:1;">
                    <div style="font-size:0.75rem;color:#6b7280;">Cliente:</div>
                    <div style="font-weight:500;">${client2.name}</div>
                </div>
                <div style="flex:1;">
                    <div style="font-size:0.75rem;color:#6b7280;">Veículo:</div>
                    <div style="font-weight:500;">${vehicle.plate}</div>
                    <div style="font-size:0.75rem;color:#6b7280;">${vehicle.brand || ""} ${vehicle.model || ""}</div>
                </div>
            </div>
        </div>
        
        <form action="/api/os" method="POST">
            <input type="hidden" name="client_id" value="${client2.id}">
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
        <a href="/os/step2?client_id=${client2.id}" class="btn btn-secondary" style="margin-top:12px;">← Voltar</a>
    </div>
`, "os");
function startMobileServer(mainWindow2) {
  const expressApp = express();
  const uploadDir = path$2.join(app.getPath("userData"), "photos");
  expressApp.use(express.urlencoded({ extended: true }));
  expressApp.use(express.json());
  if (!fs$2.existsSync(uploadDir)) {
    fs$2.mkdirSync(uploadDir, { recursive: true });
  }
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, uniqueSuffix + path$2.extname(file.originalname));
    }
  });
  const upload = multer({ storage });
  expressApp.get("/", (_req, res) => res.send(getHomePage()));
  expressApp.get("/clients", (req, res) => {
    const clients = clientsDb.findAll();
    const success = req.query.success;
    res.send(getClientsListPage(clients, success));
  });
  expressApp.get("/clients/new", (_req, res) => res.send(getNewClientPage()));
  expressApp.get("/vehicles", (req, res) => {
    const vehicles = vehiclesDb.findAll();
    const clients = clientsDb.findAll();
    const success = req.query.success;
    res.send(getVehiclesListPage(vehicles, clients, success));
  });
  expressApp.get("/vehicles/new", (_req, res) => {
    const clients = clientsDb.findAll();
    res.send(getNewVehiclePage(clients));
  });
  expressApp.get("/photo", (_req, res) => res.send(getPhotoPage()));
  expressApp.get("/os", (req, res) => {
    const orders = workOrdersDb.findAll();
    const clients = clientsDb.findAll();
    const vehicles = vehiclesDb.findAll();
    const success = req.query.success;
    res.send(getOSListPage(orders, clients, vehicles, success));
  });
  expressApp.get("/os/new", (_req, res) => {
    res.send(getOSStep1Page());
  });
  expressApp.get("/os/search-client", (req, res) => {
    const query = (req.query.q || "").replace(/\D/g, "");
    const clients = clientsDb.findAll();
    const found = clients.find(
      (c) => {
        var _a, _b;
        return ((_a = c.phone) == null ? void 0 : _a.replace(/\D/g, "").includes(query)) || ((_b = c.cpf) == null ? void 0 : _b.replace(/\D/g, "").includes(query));
      }
    );
    res.send(getOSClientResultPage(found || null, req.query.q));
  });
  expressApp.get("/os/new-client", (req, res) => {
    res.send(getOSNewClientPage(req.query.q || ""));
  });
  expressApp.post("/os/create-client", (req, res) => {
    try {
      const { name, phone, document } = req.body;
      const newClient = clientsDb.create({ name, phone, document });
      mainWindow2.webContents.send("mobile:data-changed", { type: "client" });
      res.redirect(`/os/step2?client_id=${newClient.id}`);
    } catch (error) {
      console.error("[Mobile] Error creating client for OS:", error);
      res.status(500).send("Erro ao criar cliente");
    }
  });
  expressApp.get("/os/step2", (req, res) => {
    const clientId = req.query.client_id;
    const clients = clientsDb.findAll();
    const client2 = clients.find((c) => c.id === clientId);
    if (!client2) {
      res.redirect("/os/new");
      return;
    }
    const allVehicles = vehiclesDb.findAll();
    const clientVehicles = allVehicles.filter((v) => v.owner_id === clientId);
    res.send(getOSStep2Page(client2, clientVehicles));
  });
  expressApp.get("/os/new-vehicle", (req, res) => {
    const clientId = req.query.client_id;
    const clients = clientsDb.findAll();
    const client2 = clients.find((c) => c.id === clientId);
    if (!client2) {
      res.redirect("/os/new");
      return;
    }
    res.send(getOSNewVehiclePage(client2));
  });
  expressApp.post("/os/create-vehicle", upload.single("photo"), (req, res) => {
    try {
      const { client_id, plate, brand, model, year, color } = req.body;
      const photoPath = req.file ? req.file.path : null;
      const newVehicle = vehiclesDb.create({
        client_id,
        plate: plate.toUpperCase(),
        brand,
        model,
        year: year ? parseInt(year) : null,
        color,
        photo: photoPath
      });
      mainWindow2.webContents.send("mobile:data-changed", { type: "vehicle" });
      if (req.file) {
        mainWindow2.webContents.send("mobile:photo-received", {
          path: req.file.path,
          filename: req.file.filename,
          type: "vehicle"
        });
      }
      res.redirect(`/os/step3?client_id=${client_id}&vehicle_id=${newVehicle.id}`);
    } catch (error) {
      console.error("[Mobile] Error creating vehicle for OS:", error);
      res.status(500).send("Erro ao criar veículo");
    }
  });
  expressApp.get("/os/step3", (req, res) => {
    const { client_id, vehicle_id } = req.query;
    const clients = clientsDb.findAll();
    const vehicles = vehiclesDb.findAll();
    const client2 = clients.find((c) => c.id === client_id);
    const vehicle = vehicles.find((v) => v.id === vehicle_id);
    if (!client2 || !vehicle) {
      res.redirect("/os/new");
      return;
    }
    res.send(getOSStep3Page(client2, vehicle));
  });
  expressApp.post("/api/clients", (req, res) => {
    try {
      const { name, phone, document, email } = req.body;
      clientsDb.create({ name, phone, document, email });
      mainWindow2.webContents.send("mobile:data-changed", { type: "client" });
      res.redirect("/clients?success=Cliente cadastrado!");
    } catch (error) {
      console.error("[Mobile] Error creating client:", error);
      res.status(500).send("Erro ao criar cliente");
    }
  });
  expressApp.post("/api/vehicles", upload.single("photo"), (req, res) => {
    try {
      const { client_id, plate, brand, model, year, color } = req.body;
      const photoPath = req.file ? req.file.path : null;
      vehiclesDb.create({
        client_id,
        plate: plate.toUpperCase(),
        brand,
        model,
        year: year ? parseInt(year) : null,
        color,
        photo: photoPath
      });
      mainWindow2.webContents.send("mobile:data-changed", { type: "vehicle" });
      if (req.file) {
        mainWindow2.webContents.send("mobile:photo-received", {
          path: req.file.path,
          filename: req.file.filename,
          type: "vehicle"
        });
      }
      res.redirect("/vehicles?success=Veículo cadastrado!");
    } catch (error) {
      console.error("[Mobile] Error creating vehicle:", error);
      res.status(500).send("Erro ao criar veículo");
    }
  });
  expressApp.post("/api/os", (req, res) => {
    try {
      const { client_id, vehicle_id, description, mileage } = req.body;
      workOrdersDb.create({
        client_id,
        vehicle_id,
        description,
        mileage: mileage ? parseInt(mileage) : null,
        status: "pending",
        services: [],
        products: []
      });
      mainWindow2.webContents.send("mobile:data-changed", { type: "workorder" });
      res.redirect("/os?success=OS aberta com sucesso!");
    } catch (error) {
      console.error("[Mobile] Error creating OS:", error);
      res.status(500).send("Erro ao criar OS");
    }
  });
  expressApp.post("/upload", upload.single("photo"), (req, res) => {
    if (req.file) {
      console.log("[Mobile] Photo uploaded:", req.file.path);
      mainWindow2.webContents.send("mobile:photo-received", {
        path: req.file.path,
        filename: req.file.filename,
        url: `file://${req.file.path}`
      });
      res.send(getLayout("Sucesso", `
                <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:60vh;text-align:center;padding:20px;">
                    <div style="font-size:64px;margin-bottom:16px;">✅</div>
                    <h2 style="margin-bottom:8px;">Foto Enviada!</h2>
                    <p style="color:#6b7280;margin-bottom:24px;">A foto foi salva no sistema.</p>
                    <a href="/photo" class="btn btn-primary" style="max-width:200px;">Tirar Outra</a>
                </div>
            `, "photo"));
    } else {
      res.status(400).send("Erro ao enviar foto");
    }
  });
  try {
    if (server) {
      server.close();
      server = null;
    }
    server = expressApp.listen(PORT, "0.0.0.0", () => {
      console.log(`[Mobile] Server running on port ${PORT}`);
    });
    server.on("error", (e) => {
      if (e.code === "EADDRINUSE") {
        console.error(`[Mobile] Port ${PORT} is already in use. The mobile server may already be running.`);
      } else {
        console.error("[Mobile] Server error:", e);
      }
    });
  } catch (err) {
    console.error("[Mobile] Failed to start server:", err);
  }
}
function stopMobileServer() {
  if (server) {
    server.close(() => {
      console.log("[Mobile] Server stopped");
    });
    server = null;
  }
}
function getServerInfo() {
  try {
    const address = ip.address();
    console.log("[Mobile] Getting server info:", address, PORT);
    return {
      ip: address,
      port: PORT,
      url: `http://${address}:${PORT}`
    };
  } catch (error) {
    console.error("[Mobile] Error getting IP:", error);
    return {
      ip: "127.0.0.1",
      port: PORT,
      url: `http://127.0.0.1:${PORT}`
    };
  }
}
function setupIpcHandlers() {
  console.log("[IPC] Setting up handlers...");
  ipcMain.handle("reset-system", () => {
    console.log("[IPC] reset-system called");
    resetDatabase();
    return { success: true };
  });
  const authSessionPath = path$2.join(app.getPath("userData"), "auth-session.json");
  ipcMain.handle("auth:saveSession", (_, sessionData) => {
    try {
      fs$2.writeFileSync(authSessionPath, sessionData, "utf-8");
      console.log("[Auth] Session saved to file");
      return { success: true };
    } catch (error) {
      console.error("[Auth] Error saving session:", error);
      return { success: false, error: String(error) };
    }
  });
  ipcMain.handle("auth:getSession", () => {
    try {
      if (fs$2.existsSync(authSessionPath)) {
        const data = fs$2.readFileSync(authSessionPath, "utf-8");
        console.log("[Auth] Session loaded from file");
        return { success: true, data };
      }
      return { success: true, data: null };
    } catch (error) {
      console.error("[Auth] Error reading session:", error);
      return { success: false, error: String(error), data: null };
    }
  });
  ipcMain.handle("auth:clearSession", () => {
    try {
      if (fs$2.existsSync(authSessionPath)) {
        fs$2.unlinkSync(authSessionPath);
        console.log("[Auth] Session cleared");
      }
      return { success: true };
    } catch (error) {
      console.error("[Auth] Error clearing session:", error);
      return { success: false, error: String(error) };
    }
  });
  ipcMain.handle("clients:findAll", () => {
    console.log("[IPC] clients:findAll");
    return clientsDb.findAll();
  });
  ipcMain.handle("clients:findById", (_, id) => {
    return clientsDb.findById(id);
  });
  ipcMain.handle("clients:search", (_, query) => {
    return clientsDb.search(query);
  });
  ipcMain.handle("clients:create", (_, data) => {
    console.log("[IPC] clients:create", data);
    return clientsDb.create(data);
  });
  ipcMain.handle("clients:update", (_, { id, ...data }) => {
    return clientsDb.update(id, data);
  });
  ipcMain.handle("clients:delete", (_, id) => {
    return clientsDb.delete(id);
  });
  ipcMain.handle("vehicles:findAll", () => {
    return vehiclesDb.findAll();
  });
  ipcMain.handle("vehicles:findById", (_, id) => {
    return vehiclesDb.findById(id);
  });
  ipcMain.handle("vehicles:findByOwner", (_, ownerId) => {
    return vehiclesDb.findByOwner(ownerId);
  });
  ipcMain.handle("vehicles:create", (_, data) => {
    return vehiclesDb.create(data);
  });
  ipcMain.handle("vehicles:update", (_, { id, ...data }) => {
    return vehiclesDb.update(id, data);
  });
  ipcMain.handle("vehicles:delete", (_, id) => {
    return vehiclesDb.delete(id);
  });
  ipcMain.handle("workOrders:findAll", () => {
    return workOrdersDb.findAll();
  });
  ipcMain.handle("workOrders:findById", (_, id) => {
    return workOrdersDb.findById(id);
  });
  ipcMain.handle("workOrders:findByStatus", (_, status) => {
    return workOrdersDb.findByStatus(status);
  });
  ipcMain.handle("workOrders:create", (_, data) => {
    return workOrdersDb.create(data);
  });
  ipcMain.handle("workOrders:updateStatus", (_, { id, status }) => {
    return workOrdersDb.updateStatus(id, status);
  });
  ipcMain.handle("workOrders:delete", (_, id) => {
    return workOrdersDb.delete(id);
  });
  ipcMain.handle("database:save", () => {
    saveDatabase();
    return { success: true };
  });
  ipcMain.handle("whatsapp:init", async () => {
    console.log("[IPC] whatsapp:init");
    return await initWhatsApp();
  });
  ipcMain.handle("whatsapp:disconnect", async () => {
    console.log("[IPC] whatsapp:disconnect");
    return await disconnectWhatsApp();
  });
  ipcMain.handle("whatsapp:status", () => {
    return getWhatsAppStatus();
  });
  ipcMain.handle("whatsapp:send", async (_, { phone, message }) => {
    console.log("[IPC] whatsapp:send", phone);
    return await sendMessage(phone, message);
  });
  ipcMain.handle("whatsapp:sendImage", async (_, { phone, caption, imagePath }) => {
    console.log("[IPC] whatsapp:sendImage", phone);
    return await sendImage(phone, caption, imagePath);
  });
  ipcMain.handle("whatsapp:checkNumber", async (_, phone) => {
    return await checkNumber(phone);
  });
  ipcMain.handle("whatsapp:getProfilePic", async (_, phone) => {
    return await getProfilePic(phone);
  });
  ipcMain.handle("whatsapp:sendFile", async (_, { phone, base64Data, filename, caption }) => {
    console.log("[IPC] whatsapp:sendFile", phone, filename);
    return await sendFile(phone, base64Data, filename, caption);
  });
  ipcMain.handle("settings:get", () => {
    return settingsDb.get();
  });
  ipcMain.handle("settings:updateFollowUpMessages", (_, messages) => {
    return settingsDb.updateFollowUpMessages(messages);
  });
  ipcMain.handle("settings:updateCompletionMessage", (_, message) => {
    return settingsDb.updateCompletionMessage(message);
  });
  ipcMain.handle("settings:updatePreferredSendTime", (_, time) => {
    return settingsDb.updatePreferredSendTime(time);
  });
  ipcMain.handle("settings:updateWorkshopName", (_, name) => {
    return settingsDb.updateWorkshopName(name);
  });
  ipcMain.handle("settings:updateWorkshopDetails", (_, details) => {
    return settingsDb.updateWorkshopDetails(details);
  });
  ipcMain.handle("system:backup", async () => {
    const dbPath2 = path$2.join(app.getPath("userData"), "database.json");
    const { filePath } = await dialog.showSaveDialog({
      title: "Salvar Backup",
      defaultPath: `backup-oficina-${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}.json`,
      filters: [{ name: "JSON", extensions: ["json"] }]
    });
    if (filePath) {
      try {
        fs$2.copyFileSync(dbPath2, filePath);
        return { success: true, path: filePath };
      } catch (error) {
        console.error("Backup error:", error);
        return { success: false, error: "Erro ao salvar arquivo" };
      }
    }
    return { success: false, error: "Cancelado pelo usuário" };
  });
  ipcMain.handle("system:restore", async () => {
    const dbPath2 = path$2.join(app.getPath("userData"), "database.json");
    const { filePaths } = await dialog.showOpenDialog({
      title: "Restaurar Backup",
      filters: [{ name: "JSON", extensions: ["json"] }],
      properties: ["openFile"]
    });
    if (filePaths && filePaths.length > 0) {
      try {
        const backupPath = filePaths[0];
        const content = fs$2.readFileSync(backupPath, "utf-8");
        JSON.parse(content);
        fs$2.copyFileSync(backupPath, dbPath2);
        loadDatabase();
        return { success: true };
      } catch (error) {
        console.error("Restore error:", error);
        return { success: false, error: "Arquivo inválido ou corrompido" };
      }
    }
    return { success: false, error: "Cancelado pelo usuário" };
  });
  ipcMain.handle("scheduledMessages:findAll", () => {
    return scheduledMessagesDb.findAll();
  });
  ipcMain.handle("scheduledMessages:create", (_, data) => {
    return scheduledMessagesDb.create(data);
  });
  ipcMain.handle("scheduledMessages:markSent", (_, id) => {
    return scheduledMessagesDb.markSent(id);
  });
  ipcMain.handle("scheduledMessages:delete", (_, id) => {
    return scheduledMessagesDb.delete(id);
  });
  ipcMain.handle("services:findAll", () => {
    return servicesDb.findAll();
  });
  ipcMain.handle("services:create", (_, data) => {
    return servicesDb.create(data);
  });
  ipcMain.handle("services:update", (_, { id, ...data }) => {
    return servicesDb.update(id, data);
  });
  ipcMain.handle("services:delete", (_, id) => {
    return servicesDb.delete(id);
  });
  ipcMain.handle("products:findAll", () => {
    return productsDb.findAll();
  });
  ipcMain.handle("products:create", (_, data) => {
    return productsDb.create(data);
  });
  ipcMain.handle("products:update", (_, { id, ...data }) => {
    return productsDb.update(id, data);
  });
  ipcMain.handle("products:delete", (_, id) => {
    return productsDb.delete(id);
  });
  ipcMain.handle("suppliers:findAll", () => {
    return suppliersDb.findAll();
  });
  ipcMain.handle("suppliers:findByCategory", (_, category) => {
    return suppliersDb.findByCategory(category);
  });
  ipcMain.handle("suppliers:create", (_, data) => {
    return suppliersDb.create(data);
  });
  ipcMain.handle("suppliers:update", (_, { id, ...data }) => {
    return suppliersDb.update(id, data);
  });
  ipcMain.handle("suppliers:delete", (_, id) => {
    return suppliersDb.delete(id);
  });
  ipcMain.handle("mobile:getServerInfo", () => {
    return getServerInfo();
  });
  ipcMain.handle("photo:saveVehicle", async (_, { plate, base64Data }) => {
    try {
      const photosDir = path$2.join(app.getPath("userData"), "photos");
      if (!fs$2.existsSync(photosDir)) {
        fs$2.mkdirSync(photosDir, { recursive: true });
      }
      const base64 = base64Data.replace(/^data:image\/\w+;base64,/, "");
      const buffer = Buffer.from(base64, "base64");
      const filename = `vehicle_${plate.replace(/[^a-zA-Z0-9]/g, "")}_${Date.now()}.jpg`;
      const filePath = path$2.join(photosDir, filename);
      fs$2.writeFileSync(filePath, buffer);
      console.log("[Photo] Saved vehicle photo:", filePath);
      return filePath;
    } catch (error) {
      console.error("[Photo] Error saving vehicle photo:", error);
      throw error;
    }
  });
  ipcMain.handle("photo:loadAsBase64", async (_, filePath) => {
    try {
      if (!filePath || !fs$2.existsSync(filePath)) {
        return null;
      }
      const buffer = fs$2.readFileSync(filePath);
      const base64 = buffer.toString("base64");
      const ext = path$2.extname(filePath).toLowerCase();
      const mimeType = ext === ".png" ? "image/png" : "image/jpeg";
      return `data:${mimeType};base64,${base64}`;
    } catch (error) {
      console.error("[Photo] Error loading photo:", error);
      return null;
    }
  });
  ipcMain.handle("marketing:saveImage", async (_, { base64Data }) => {
    try {
      const marketingDir = path$2.join(app.getPath("userData"), "marketing");
      if (!fs$2.existsSync(marketingDir)) {
        fs$2.mkdirSync(marketingDir, { recursive: true });
      }
      const base64 = base64Data.replace(/^data:image\/\w+;base64,/, "");
      const buffer = Buffer.from(base64, "base64");
      const filename = `marketing_${Date.now()}.jpg`;
      const filePath = path$2.join(marketingDir, filename);
      fs$2.writeFileSync(filePath, buffer);
      console.log("[Marketing] Saved image:", filePath);
      return filePath;
    } catch (error) {
      console.error("[Marketing] Error saving image:", error);
      throw error;
    }
  });
  console.log("[IPC] Handlers ready");
}
let checkInterval = null;
function startScheduledMessageChecker() {
  if (checkInterval) {
    console.log("[Scheduler] Already running");
    return;
  }
  console.log("[Scheduler] Starting scheduled message checker");
  checkInterval = setInterval(async () => {
    await checkAndSendPendingMessages();
  }, 5 * 60 * 1e3);
  checkAndSendPendingMessages();
}
function stopScheduledMessageChecker() {
  if (checkInterval) {
    clearInterval(checkInterval);
    checkInterval = null;
    console.log("[Scheduler] Stopped");
  }
}
async function checkAndSendPendingMessages() {
  try {
    const status = getWhatsAppStatus();
    if (!status.isConnected) {
      console.log("[Scheduler] WhatsApp not connected, skipping check");
      return;
    }
    const pendingMessages = scheduledMessagesDb.findPending();
    if (pendingMessages.length === 0) {
      console.log("[Scheduler] No pending messages");
      return;
    }
    console.log(`[Scheduler] Found ${pendingMessages.length} pending message(s)`);
    for (const msg of pendingMessages) {
      try {
        console.log(`[Scheduler] Sending ${msg.type} message to ${msg.phone}`);
        const result = await sendMessage(msg.phone, msg.message);
        if (result.success) {
          scheduledMessagesDb.markSent(msg.id);
          console.log(`[Scheduler] Message ${msg.id} sent successfully`);
        } else {
          scheduledMessagesDb.markFailed(msg.id, result.error || "Unknown error");
          console.error(`[Scheduler] Message ${msg.id} failed:`, result.error);
        }
      } catch (error) {
        scheduledMessagesDb.markFailed(msg.id, error.message);
        console.error(`[Scheduler] Error sending message ${msg.id}:`, error);
      }
      await new Promise((resolve) => setTimeout(resolve, 2e3));
    }
  } catch (error) {
    console.error("[Scheduler] Error checking pending messages:", error);
  }
}
const fs = fs$2;
const path = path$2;
function log(message) {
  console.log(`[dotenv][DEBUG] ${message}`);
}
const NEWLINE = "\n";
const RE_INI_KEY_VAL = /^\s*([\w.-]+)\s*=\s*(.*)?\s*$/;
const RE_NEWLINES = /\\n/g;
const NEWLINES_MATCH = /\r\n|\n|\r/;
function parse(src, options) {
  const debug = Boolean(options && options.debug);
  const obj = {};
  src.toString().split(NEWLINES_MATCH).forEach(function(line, idx) {
    const keyValueArr = line.match(RE_INI_KEY_VAL);
    if (keyValueArr != null) {
      const key = keyValueArr[1];
      let val = keyValueArr[2] || "";
      const end = val.length - 1;
      const isDoubleQuoted = val[0] === '"' && val[end] === '"';
      const isSingleQuoted = val[0] === "'" && val[end] === "'";
      if (isSingleQuoted || isDoubleQuoted) {
        val = val.substring(1, end);
        if (isDoubleQuoted) {
          val = val.replace(RE_NEWLINES, NEWLINE);
        }
      } else {
        val = val.trim();
      }
      obj[key] = val;
    } else if (debug) {
      log(`did not match key and value when parsing line ${idx + 1}: ${line}`);
    }
  });
  return obj;
}
function config(options) {
  let dotenvPath = path.resolve(process.cwd(), ".env");
  let encoding = "utf8";
  let debug = false;
  if (options) {
    if (options.path != null) {
      dotenvPath = options.path;
    }
    if (options.encoding != null) {
      encoding = options.encoding;
    }
    if (options.debug != null) {
      debug = true;
    }
  }
  try {
    const parsed = parse(fs.readFileSync(dotenvPath, { encoding }), { debug });
    Object.keys(parsed).forEach(function(key) {
      if (!Object.prototype.hasOwnProperty.call(process.env, key)) {
        process.env[key] = parsed[key];
      } else if (debug) {
        log(`"${key}" is already defined in \`process.env\` and will not be overwritten`);
      }
    });
    return { parsed };
  } catch (e) {
    return { error: e };
  }
}
var config_1 = config;
const envPath = app.isPackaged ? path$2.join(process.resourcesPath, ".env") : path$2.join(process.cwd(), ".env");
config_1({ path: envPath });
let stripeClient = null;
function getStripe() {
  if (!stripeClient) {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      console.warn("[Stripe] STRIPE_SECRET_KEY not configured");
      throw new Error("Stripe not configured");
    }
    stripeClient = new Stripe(secretKey, {
      apiVersion: "2025-12-15.clover"
    });
  }
  return stripeClient;
}
function setupStripeHandlers() {
  ipcMain.handle("stripe:create-checkout", async (_event, params) => {
    try {
      const stripe = getStripe();
      const { priceId, userId, email, planType } = params;
      const isSubscription = planType !== "lifetime";
      const sessionParams = {
        payment_method_types: ["card"],
        line_items: [
          {
            price: priceId,
            quantity: 1
          }
        ],
        mode: isSubscription ? "subscription" : "payment",
        success_url: "https://mechanic-manager.com/payment-success?session_id={CHECKOUT_SESSION_ID}",
        cancel_url: "https://mechanic-manager.com/payment-cancelled",
        customer_email: email,
        metadata: {
          userId: userId || "",
          planType
        },
        allow_promotion_codes: true
      };
      if (isSubscription) {
        sessionParams.subscription_data = {
          metadata: {
            userId: userId || "",
            planType
          }
        };
      }
      const session2 = await stripe.checkout.sessions.create(sessionParams);
      if (session2.url) {
        shell.openExternal(session2.url);
      }
      return { success: true, url: session2.url, sessionId: session2.id };
    } catch (error) {
      console.error("[Stripe] Error creating checkout session:", error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle("stripe:create-portal", async (_event, params) => {
    try {
      const stripe = getStripe();
      const { customerId } = params;
      const session2 = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: "https://mechanic-manager.com/settings"
      });
      if (session2.url) {
        shell.openExternal(session2.url);
      }
      return { success: true, url: session2.url };
    } catch (error) {
      console.error("[Stripe] Error creating portal session:", error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle("stripe:get-subscription", async (_event, params) => {
    try {
      const stripe = getStripe();
      const { subscriptionId } = params;
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      return {
        success: true,
        subscription: {
          id: subscription.id,
          status: subscription.status,
          currentPeriodEnd: new Date(subscription.current_period_end * 1e3).toISOString(),
          cancelAtPeriodEnd: subscription.cancel_at_period_end
        }
      };
    } catch (error) {
      console.error("[Stripe] Error getting subscription:", error);
      return { success: false, error: error.message };
    }
  });
  console.log("[Stripe] IPC handlers ready");
}
setMessageTrigger(checkAndSendPendingMessages);
function setupCSP() {
  const isDev = !!process.env["VITE_DEV_SERVER_URL"];
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const scriptSrc = isDev ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " : "script-src 'self'; ";
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        "Content-Security-Policy": [
          "default-src 'self'; " + scriptSrc + "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' data: blob: https://viacep.com.br https://*.supabase.co wss://*.supabase.co; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
        ]
      }
    });
  });
}
const __dirname$1 = path$1.dirname(fileURLToPath(import.meta.url));
process.env.APP_ROOT = path$1.join(__dirname$1, "..");
const VITE_DEV_SERVER_URL = process.env["VITE_DEV_SERVER_URL"];
const MAIN_DIST = path$1.join(process.env.APP_ROOT, "dist-electron");
const RENDERER_DIST = path$1.join(process.env.APP_ROOT, "dist");
process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path$1.join(process.env.APP_ROOT, "public") : RENDERER_DIST;
let win;
function createWindow() {
  console.log("[App] Creating window...");
  setupIpcHandlers();
  setupStripeHandlers();
  win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    icon: path$1.join(process.env.VITE_PUBLIC, "electron-vite.svg"),
    webPreferences: {
      preload: path$1.join(__dirname$1, "preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false
    },
    titleBarStyle: "hiddenInset",
    show: false
  });
  setMainWindow(win);
  win.once("ready-to-show", () => {
    win == null ? void 0 : win.show();
  });
  win.webContents.on("did-finish-load", () => {
    win == null ? void 0 : win.webContents.send("main-process-message", (/* @__PURE__ */ new Date()).toLocaleString());
    tryRestoreSession().then((restored) => {
      if (restored) {
        console.log("[App] WhatsApp session restored on startup");
      }
    });
  });
  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path$1.join(RENDERER_DIST, "index.html"));
  }
  if (VITE_DEV_SERVER_URL) {
    win.webContents.openDevTools();
  }
  startScheduledMessageChecker();
  startMobileServer(win);
}
app.on("before-quit", async () => {
  stopScheduledMessageChecker();
  stopMobileServer();
  await cleanupWhatsApp();
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
    win = null;
  }
});
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
app.whenReady().then(() => {
  setupCSP();
  createWindow();
});
export {
  MAIN_DIST,
  RENDERER_DIST,
  VITE_DEV_SERVER_URL
};
