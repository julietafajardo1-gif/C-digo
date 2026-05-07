const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const { getDb } = require('./db/database');

let qrImageBase64 = null;
let connectionStatus = 'disconnected'; // disconnected | qr_ready | connected
let waClient = null;
let syncProgress = { running: false, total: 0, done: 0, errors: 0 };

function createClient() {
  const client = new Client({
    authStrategy: new LocalAuth({ dataPath: './.wwebjs_auth' }),
    puppeteer: {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
    }
  });

  client.on('qr', async (qr) => {
    connectionStatus = 'qr_ready';
    qrImageBase64 = await qrcode.toDataURL(qr);
    console.log('QR generado. Abrí http://localhost:3001/qr para escanearlo.');
  });

  client.on('ready', async () => {
    connectionStatus = 'connected';
    qrImageBase64 = null;
    console.log('✅ WhatsApp conectado. Iniciando sincronización de historial...');
    // Sincronizar historial automáticamente al conectar
    syncChats(client).catch(err => console.error('Error en sync inicial:', err));
  });

  client.on('disconnected', (reason) => {
    connectionStatus = 'disconnected';
    console.log('WhatsApp desconectado:', reason);
  });

  client.on('auth_failure', () => {
    connectionStatus = 'disconnected';
    console.log('Error de autenticación.');
  });

  client.on('message', async (msg) => {
    if (msg.fromMe) return;
    try { await saveMessage(msg, 'inbound'); } catch (err) { console.error('Error guardando mensaje:', err); }
  });

  client.on('message_create', async (msg) => {
    if (!msg.fromMe) return;
    try { await saveMessage(msg, 'outbound'); } catch {}
  });

  client.on('message_ack', (msg, ack) => {
    const statusMap = { 1: 'sent', 2: 'delivered', 3: 'read', 4: 'played' };
    try {
      getDb().prepare('UPDATE messages SET status = ? WHERE wa_message_id = ?')
        .run(statusMap[ack] || 'sent', msg.id._serialized);
    } catch {}
  });

  client.initialize();
  waClient = client;
  return client;
}

// Sincronizar todos los chats existentes
async function syncChats(client, limit = 50) {
  if (syncProgress.running) return { message: 'Sincronización ya en progreso' };

  syncProgress = { running: true, total: 0, done: 0, errors: 0 };
  console.log('📥 Descargando chats de WhatsApp...');

  try {
    const chats = await client.getChats();
    // Filtrar solo chats individuales (no grupos)
    const individualChats = chats.filter(c => !c.isGroup);
    syncProgress.total = individualChats.length;
    console.log(`📋 ${individualChats.length} chats individuales encontrados.`);

    for (const chat of individualChats) {
      try {
        const phone = chat.id.user;
        const contact = await chat.getContact();

        const db = getDb();

        // Upsert contacto
        let dbContact = db.prepare('SELECT * FROM contacts WHERE phone = ?').get(phone);
        if (!dbContact) {
          const r = db.prepare(
            'INSERT INTO contacts (phone, profile_name, name) VALUES (?, ?, ?)'
          ).run(phone, contact.pushname || null, contact.name || null);
          dbContact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(r.lastInsertRowid);
        } else {
          // Actualizar nombre si tenemos más info
          if (!dbContact.profile_name && contact.pushname) {
            db.prepare('UPDATE contacts SET profile_name = ? WHERE id = ?').run(contact.pushname, dbContact.id);
          }
          if (!dbContact.name && contact.name) {
            db.prepare('UPDATE contacts SET name = ? WHERE id = ?').run(contact.name, dbContact.id);
          }
        }

        // Upsert conversación
        let conv = db.prepare('SELECT * FROM conversations WHERE contact_id = ?').get(dbContact.id);
        if (!conv) {
          const r = db.prepare(
            'INSERT INTO conversations (contact_id, unread_count, last_message_at) VALUES (?, ?, CURRENT_TIMESTAMP)'
          ).run(dbContact.id, chat.unreadCount || 0);
          conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(r.lastInsertRowid);
        }

        // Descargar mensajes del chat (últimos `limit`)
        const messages = await chat.fetchMessages({ limit });
        let latestTs = null;

        for (const msg of messages) {
          const waId = msg.id._serialized;
          const exists = db.prepare('SELECT id FROM messages WHERE wa_message_id = ?').get(waId);
          if (exists) continue;

          const direction = msg.fromMe ? 'outbound' : 'inbound';
          const type = msg.type || 'text';
          const content = msg.body || null;
          const ts = new Date(msg.timestamp * 1000).toISOString();
          if (!latestTs || ts > latestTs) latestTs = ts;

          db.prepare(`
            INSERT OR IGNORE INTO messages (wa_message_id, conversation_id, contact_id, direction, type, content, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).run(waId, conv.id, dbContact.id, direction, type, content, msg.ack >= 3 ? 'read' : 'sent', ts);
        }

        if (latestTs) {
          db.prepare('UPDATE conversations SET last_message_at = ? WHERE id = ?').run(latestTs, conv.id);
        }

        syncProgress.done++;
      } catch (chatErr) {
        syncProgress.errors++;
        // Continuar con el siguiente chat
      }
    }

    console.log(`✅ Sincronización completa: ${syncProgress.done} chats importados, ${syncProgress.errors} errores.`);
  } finally {
    syncProgress.running = false;
  }

  return { done: syncProgress.done, errors: syncProgress.errors };
}

async function saveMessage(msg, direction) {
  const phone = msg.from.replace('@c.us', '');
  if (msg.from.includes('@g.us')) return; // ignorar grupos

  const db = getDb();
  let contact = db.prepare('SELECT * FROM contacts WHERE phone = ?').get(phone);
  if (!contact) {
    let profileName = null;
    try { profileName = (await msg.getContact()).pushname; } catch {}
    const r = db.prepare('INSERT INTO contacts (phone, profile_name) VALUES (?, ?)').run(phone, profileName);
    contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(r.lastInsertRowid);
  }

  let conv = db.prepare('SELECT * FROM conversations WHERE contact_id = ?').get(contact.id);
  if (!conv) {
    const r = db.prepare('INSERT INTO conversations (contact_id, unread_count, last_message_at) VALUES (?, 1, CURRENT_TIMESTAMP)').run(contact.id);
    conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(r.lastInsertRowid);
  } else if (direction === 'inbound') {
    db.prepare('UPDATE conversations SET unread_count = unread_count + 1, last_message_at = CURRENT_TIMESTAMP WHERE id = ?').run(conv.id);
  } else {
    db.prepare('UPDATE conversations SET last_message_at = CURRENT_TIMESTAMP WHERE id = ?').run(conv.id);
  }

  db.prepare(`
    INSERT OR IGNORE INTO messages (wa_message_id, conversation_id, contact_id, direction, type, content)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(msg.id._serialized, conv.id, contact.id, direction, msg.type || 'text', msg.body || null);
}

async function sendMessage(phone, message) {
  if (!waClient || connectionStatus !== 'connected') {
    throw new Error('WhatsApp no está conectado. Escaneá el QR primero en http://localhost:3001/qr');
  }
  const chatId = phone.replace('+', '').replace(/\s/g, '') + '@c.us';
  const result = await waClient.sendMessage(chatId, message);
  return result.id._serialized;
}

async function triggerSync(limit = 50) {
  if (!waClient || connectionStatus !== 'connected') {
    throw new Error('WhatsApp no está conectado.');
  }
  return syncChats(waClient, limit);
}

function getStatus() { return connectionStatus; }
function getQR() { return qrImageBase64; }
function getSyncProgress() { return syncProgress; }

module.exports = { createClient, sendMessage, triggerSync, getStatus, getQR, getSyncProgress };
