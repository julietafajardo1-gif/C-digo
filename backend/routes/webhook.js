const express = require('express');
const router = express.Router();
const { getDb } = require('../db/database');

// Verificación del webhook (Meta requiere esto al configurar)
router.get('/', (req, res) => {
  const VERIFY_TOKEN = process.env.WEBHOOK_VERIFY_TOKEN || 'mi_token_secreto';
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('Webhook verificado correctamente');
    return res.status(200).send(challenge);
  }
  res.sendStatus(403);
});

// Recibir mensajes entrantes
router.post('/', (req, res) => {
  const body = req.body;
  if (body.object !== 'whatsapp_business_account') return res.sendStatus(404);

  try {
    const db = getDb();
    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        if (change.field !== 'messages') continue;
        const value = change.value;

        // Procesar mensajes entrantes
        for (const msg of value.messages || []) {
          const phone = msg.from;
          const profileName = value.contacts?.find(c => c.wa_id === phone)?.profile?.name || null;

          // Upsert contacto
          let contact = db.prepare('SELECT * FROM contacts WHERE phone = ?').get(phone);
          if (!contact) {
            const result = db.prepare(
              'INSERT INTO contacts (phone, profile_name) VALUES (?, ?)'
            ).run(phone, profileName);
            contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(result.lastInsertRowid);
          } else if (profileName && !contact.profile_name) {
            db.prepare('UPDATE contacts SET profile_name = ? WHERE id = ?').run(profileName, contact.id);
          }

          // Upsert conversación
          let conv = db.prepare('SELECT * FROM conversations WHERE contact_id = ?').get(contact.id);
          if (!conv) {
            const result = db.prepare(
              'INSERT INTO conversations (contact_id, unread_count, last_message_at) VALUES (?, 1, CURRENT_TIMESTAMP)'
            ).run(contact.id);
            conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(result.lastInsertRowid);
          } else {
            db.prepare(
              'UPDATE conversations SET unread_count = unread_count + 1, last_message_at = CURRENT_TIMESTAMP WHERE id = ?'
            ).run(conv.id);
          }

          // Extraer contenido según tipo
          let content = null;
          let mediaUrl = null;
          const type = msg.type;

          if (type === 'text') content = msg.text?.body;
          else if (type === 'image') { content = msg.image?.caption; mediaUrl = msg.image?.id; }
          else if (type === 'document') { content = msg.document?.filename; mediaUrl = msg.document?.id; }
          else if (type === 'audio') { mediaUrl = msg.audio?.id; }
          else if (type === 'video') { content = msg.video?.caption; mediaUrl = msg.video?.id; }

          // Guardar mensaje
          db.prepare(`
            INSERT OR IGNORE INTO messages (wa_message_id, conversation_id, contact_id, direction, type, content, media_url)
            VALUES (?, ?, ?, 'inbound', ?, ?, ?)
          `).run(msg.id, conv.id, contact.id, type, content, mediaUrl);
        }

        // Actualizar estado de mensajes salientes
        for (const status of value.statuses || []) {
          db.prepare('UPDATE messages SET status = ? WHERE wa_message_id = ?')
            .run(status.status, status.id);
        }
      }
    }
  } catch (err) {
    console.error('Error procesando webhook:', err);
  }

  res.sendStatus(200);
});

module.exports = router;
