const express = require('express');
const router = express.Router();
const { sendMessage } = require('../whatsapp');
const { getDb } = require('../db/database');

// Listar conversaciones
router.get('/conversations', (req, res) => {
  const db = getDb();
  const { status, search, label } = req.query;

  let query = `
    SELECT
      conv.id, conv.unread_count, conv.status, conv.last_message_at,
      c.id AS contact_id, c.phone, c.name, c.profile_name,
      m.content AS last_message, m.direction AS last_direction, m.type AS last_type,
      GROUP_CONCAT(DISTINCT l.name) AS labels,
      GROUP_CONCAT(DISTINCT l.color) AS label_colors
    FROM conversations conv
    JOIN contacts c ON c.id = conv.contact_id
    LEFT JOIN messages m ON m.id = (
      SELECT id FROM messages WHERE conversation_id = conv.id ORDER BY created_at DESC LIMIT 1
    )
    LEFT JOIN contact_labels cl ON cl.contact_id = c.id
    LEFT JOIN labels l ON l.id = cl.label_id
    WHERE 1=1
  `;
  const params = [];

  if (status) { query += ' AND conv.status = ?'; params.push(status); }
  if (search) {
    query += ' AND (c.phone LIKE ? OR c.name LIKE ? OR c.profile_name LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (label) { query += ' AND l.name = ?'; params.push(label); }

  query += ' GROUP BY conv.id ORDER BY conv.last_message_at DESC';
  res.json(db.prepare(query).all(...params));
});

// Mensajes de una conversación
router.get('/conversations/:id/messages', (req, res) => {
  const db = getDb();
  db.prepare('UPDATE conversations SET unread_count = 0 WHERE id = ?').run(req.params.id);
  const messages = db.prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC').all(req.params.id);
  res.json(messages);
});

// Enviar mensaje
router.post('/send', async (req, res) => {
  const { phone, message, conversationId } = req.body;
  if (!phone || !message) return res.status(400).json({ error: 'phone y message son requeridos' });

  try {
    const waMessageId = await sendMessage(phone, message);

    const db = getDb();
    let contact = db.prepare('SELECT * FROM contacts WHERE phone = ?').get(phone.replace('+', ''));
    if (!contact) {
      const r = db.prepare('INSERT INTO contacts (phone) VALUES (?)').run(phone.replace('+', ''));
      contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(r.lastInsertRowid);
    }

    let convId = conversationId;
    if (!convId) {
      let conv = db.prepare('SELECT * FROM conversations WHERE contact_id = ?').get(contact.id);
      if (!conv) {
        const r = db.prepare('INSERT INTO conversations (contact_id) VALUES (?)').run(contact.id);
        convId = r.lastInsertRowid;
      } else {
        convId = conv.id;
      }
    }

    db.prepare('UPDATE conversations SET last_message_at = CURRENT_TIMESTAMP WHERE id = ?').run(convId);

    const msgResult = db.prepare(`
      INSERT INTO messages (wa_message_id, conversation_id, contact_id, direction, type, content, status)
      VALUES (?, ?, ?, 'outbound', 'text', ?, 'sent')
    `).run(waMessageId, convId, contact.id, message);

    res.json({ success: true, messageId: msgResult.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Cambiar estado de conversación
router.patch('/conversations/:id/status', (req, res) => {
  const db = getDb();
  db.prepare('UPDATE conversations SET status = ? WHERE id = ?').run(req.body.status, req.params.id);
  res.json({ success: true });
});

module.exports = router;
