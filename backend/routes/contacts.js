const express = require('express');
const router = express.Router();
const { getDb } = require('../db/database');

// Listar contactos
router.get('/', (req, res) => {
  const db = getDb();
  const { search, label } = req.query;

  let query = `
    SELECT
      c.*,
      GROUP_CONCAT(DISTINCT l.name) AS labels,
      GROUP_CONCAT(DISTINCT l.color) AS label_colors,
      GROUP_CONCAT(DISTINCT l.id) AS label_ids,
      COUNT(DISTINCT m.id) AS message_count
    FROM contacts c
    LEFT JOIN contact_labels cl ON cl.contact_id = c.id
    LEFT JOIN labels l ON l.id = cl.label_id
    LEFT JOIN messages m ON m.contact_id = c.id
    WHERE 1=1
  `;
  const params = [];

  if (search) {
    query += ' AND (c.phone LIKE ? OR c.name LIKE ? OR c.profile_name LIKE ? OR c.email LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (label) {
    query += ' AND l.name = ?';
    params.push(label);
  }

  query += ' GROUP BY c.id ORDER BY c.created_at DESC';
  res.json(db.prepare(query).all(...params));
});

// Obtener un contacto
router.get('/:id', (req, res) => {
  const db = getDb();
  const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(req.params.id);
  if (!contact) return res.status(404).json({ error: 'Contacto no encontrado' });

  const labels = db.prepare(`
    SELECT l.* FROM labels l
    JOIN contact_labels cl ON cl.label_id = l.id
    WHERE cl.contact_id = ?
  `).all(req.params.id);

  res.json({ ...contact, labels });
});

// Crear contacto
router.post('/', (req, res) => {
  const db = getDb();
  const { phone, name, email, notes } = req.body;
  if (!phone) return res.status(400).json({ error: 'El teléfono es requerido' });

  try {
    const result = db.prepare(
      'INSERT INTO contacts (phone, name, email, notes) VALUES (?, ?, ?, ?)'
    ).run(phone, name || null, email || null, notes || null);
    const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(contact);
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Este teléfono ya existe' });
    throw err;
  }
});

// Actualizar contacto
router.put('/:id', (req, res) => {
  const db = getDb();
  const { name, email, notes } = req.body;
  db.prepare(
    'UPDATE contacts SET name = ?, email = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).run(name || null, email || null, notes || null, req.params.id);
  res.json(db.prepare('SELECT * FROM contacts WHERE id = ?').get(req.params.id));
});

// Asignar etiqueta a contacto
router.post('/:id/labels', (req, res) => {
  const db = getDb();
  const { labelId } = req.body;
  try {
    db.prepare('INSERT OR IGNORE INTO contact_labels (contact_id, label_id) VALUES (?, ?)').run(req.params.id, labelId);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Quitar etiqueta de contacto
router.delete('/:id/labels/:labelId', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM contact_labels WHERE contact_id = ? AND label_id = ?').run(req.params.id, req.params.labelId);
  res.json({ success: true });
});

// Exportar contactos a CSV
router.get('/export/csv', (req, res) => {
  const db = getDb();
  const { label } = req.query;

  let query = `
    SELECT c.phone, c.name, c.profile_name, c.email, c.notes, c.created_at,
           GROUP_CONCAT(DISTINCT l.name) AS labels
    FROM contacts c
    LEFT JOIN contact_labels cl ON cl.contact_id = c.id
    LEFT JOIN labels l ON l.id = cl.label_id
    WHERE 1=1
  `;
  const params = [];
  if (label) { query += ' AND l.name = ?'; params.push(label); }
  query += ' GROUP BY c.id ORDER BY c.created_at DESC';

  const contacts = db.prepare(query).all(...params);

  const header = 'Teléfono,Nombre,Nombre WhatsApp,Email,Notas,Etiquetas,Fecha\n';
  const rows = contacts.map(c =>
    [c.phone, c.name || '', c.profile_name || '', c.email || '', (c.notes || '').replace(/,/g, ';'), c.labels || '', c.created_at]
      .map(v => `"${v}"`).join(',')
  ).join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="contactos-whatsapp.csv"');
  res.send('﻿' + header + rows); // BOM para Excel
});

module.exports = router;
