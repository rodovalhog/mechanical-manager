"use strict";
const electron = require("electron");
const dbApi = {
  // Clients
  clients: {
    findAll: () => electron.ipcRenderer.invoke("clients:findAll"),
    findById: (id) => electron.ipcRenderer.invoke("clients:findById", id),
    search: (query) => electron.ipcRenderer.invoke("clients:search", query),
    create: (data) => electron.ipcRenderer.invoke("clients:create", data),
    update: (id, data) => electron.ipcRenderer.invoke("clients:update", { id, ...data }),
    delete: (id) => electron.ipcRenderer.invoke("clients:delete", id)
  },
  // Vehicles
  vehicles: {
    findAll: () => electron.ipcRenderer.invoke("vehicles:findAll"),
    findById: (id) => electron.ipcRenderer.invoke("vehicles:findById", id),
    findByOwner: (ownerId) => electron.ipcRenderer.invoke("vehicles:findByOwner", ownerId),
    create: (data) => electron.ipcRenderer.invoke("vehicles:create", data),
    update: (id, data) => electron.ipcRenderer.invoke("vehicles:update", { id, ...data }),
    delete: (id) => electron.ipcRenderer.invoke("vehicles:delete", id)
  },
  // Work Orders
  workOrders: {
    findAll: () => electron.ipcRenderer.invoke("workOrders:findAll"),
    findById: (id) => electron.ipcRenderer.invoke("workOrders:findById", id),
    findByStatus: (status) => electron.ipcRenderer.invoke("workOrders:findByStatus", status),
    create: (data) => electron.ipcRenderer.invoke("workOrders:create", data),
    updateStatus: (id, status) => electron.ipcRenderer.invoke("workOrders:updateStatus", { id, status }),
    delete: (id) => electron.ipcRenderer.invoke("workOrders:delete", id)
  },
  // Database utilities
  database: {
    backup: () => electron.ipcRenderer.invoke("database:backup")
  },
  // WhatsApp
  whatsapp: {
    init: () => electron.ipcRenderer.invoke("whatsapp:init"),
    disconnect: () => electron.ipcRenderer.invoke("whatsapp:disconnect"),
    status: () => electron.ipcRenderer.invoke("whatsapp:status"),
    send: (phone, message) => electron.ipcRenderer.invoke("whatsapp:send", { phone, message }),
    checkNumber: (phone) => electron.ipcRenderer.invoke("whatsapp:checkNumber", phone),
    getProfilePic: (phone) => electron.ipcRenderer.invoke("whatsapp:getProfilePic", phone),
    sendImage: (phone, caption, imagePath) => electron.ipcRenderer.invoke("whatsapp:sendImage", { phone, caption, imagePath }),
    sendFile: (phone, base64Data, filename, caption) => electron.ipcRenderer.invoke("whatsapp:sendFile", { phone, base64Data, filename, caption })
  },
  // Auth Session (Electron file-based persistence)
  auth: {
    saveSession: (sessionData) => electron.ipcRenderer.invoke("auth:saveSession", sessionData),
    getSession: () => electron.ipcRenderer.invoke("auth:getSession"),
    clearSession: () => electron.ipcRenderer.invoke("auth:clearSession")
  },
  // Settings
  settings: {
    get: () => electron.ipcRenderer.invoke("settings:get"),
    updateFollowUpMessages: (messages) => electron.ipcRenderer.invoke("settings:updateFollowUpMessages", messages),
    updateCompletionMessage: (message) => electron.ipcRenderer.invoke("settings:updateCompletionMessage", message),
    updatePreferredSendTime: (time) => electron.ipcRenderer.invoke("settings:updatePreferredSendTime", time),
    updateWorkshopName: (name) => electron.ipcRenderer.invoke("settings:updateWorkshopName", name),
    updateWorkshopDetails: (details) => electron.ipcRenderer.invoke("settings:updateWorkshopDetails", details)
  },
  // System
  system: {
    backup: () => electron.ipcRenderer.invoke("system:backup"),
    restore: () => electron.ipcRenderer.invoke("system:restore"),
    reset: () => electron.ipcRenderer.invoke("reset-system")
  },
  // Scheduled Messages
  scheduledMessages: {
    findAll: () => electron.ipcRenderer.invoke("scheduledMessages:findAll"),
    create: (data) => electron.ipcRenderer.invoke("scheduledMessages:create", data),
    markSent: (id) => electron.ipcRenderer.invoke("scheduledMessages:markSent", id),
    delete: (id) => electron.ipcRenderer.invoke("scheduledMessages:delete", id)
  },
  // Services
  services: {
    findAll: () => electron.ipcRenderer.invoke("services:findAll"),
    create: (data) => electron.ipcRenderer.invoke("services:create", data),
    update: (data) => electron.ipcRenderer.invoke("services:update", data),
    delete: (id) => electron.ipcRenderer.invoke("services:delete", id)
  },
  // Products
  products: {
    findAll: () => electron.ipcRenderer.invoke("products:findAll"),
    create: (data) => electron.ipcRenderer.invoke("products:create", data),
    update: (data) => electron.ipcRenderer.invoke("products:update", data),
    delete: (id) => electron.ipcRenderer.invoke("products:delete", id)
  },
  // Suppliers
  suppliers: {
    findAll: () => electron.ipcRenderer.invoke("suppliers:findAll"),
    findByCategory: (category) => electron.ipcRenderer.invoke("suppliers:findByCategory", category),
    create: (data) => electron.ipcRenderer.invoke("suppliers:create", data),
    update: (data) => electron.ipcRenderer.invoke("suppliers:update", data),
    delete: (id) => electron.ipcRenderer.invoke("suppliers:delete", id)
  },
  // Photo utilities
  saveVehiclePhoto: (plate, base64Data) => electron.ipcRenderer.invoke("photo:saveVehicle", { plate, base64Data }),
  loadPhotoAsBase64: (filePath) => electron.ipcRenderer.invoke("photo:loadAsBase64", filePath),
  // Mobile
  mobile: {
    getServerInfo: () => electron.ipcRenderer.invoke("mobile:getServerInfo")
  },
  // Marketing
  marketing: {
    saveImage: (base64Data) => electron.ipcRenderer.invoke("marketing:saveImage", { base64Data })
  },
  // Stripe payments
  stripe: {
    createCheckout: (params) => electron.ipcRenderer.invoke("stripe:create-checkout", params),
    createPortal: (params) => electron.ipcRenderer.invoke("stripe:create-portal", params),
    getSubscription: (params) => electron.ipcRenderer.invoke("stripe:get-subscription", params)
  }
};
electron.contextBridge.exposeInMainWorld("db", dbApi);
electron.contextBridge.exposeInMainWorld("ipcRenderer", {
  on: (channel, callback) => {
    electron.ipcRenderer.on(channel, (_event, ...args) => callback(...args));
  },
  removeAllListeners: (channel) => {
    electron.ipcRenderer.removeAllListeners(channel);
  }
});
