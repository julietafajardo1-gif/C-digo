const express = require('express');
const router = express.Router();
const { getDb } = require('../db/database');

router.get('/', (req, res) => {
  const db = getDb();
  const labels = db.prepare(`
    SELECT l.*, COUNT(cl.contact_id) AS contact_count
    FROM labels l
    LEFT JOIN contact_labels cl ON cl.label_id = l.id
    GROUP BY l.id
    ORDER BY l.name
  `).all();
  res.json(labels);
});

router.post('/', (req, res) => {
  const db = getDb();
  const { name, color } = req.body;
  if (!name) return res.status(400).json({ error: 'El nombre es requerido' });
  try {
    const result = db.prepare('INSERT INTO labels (name, color) VALUES (?, ?)').run(name, color || '#25D366');
    res.status(201).json(db.prepare('SELECT * FROM labels WHERE id = ?').get(result.lastInsertRowid));
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Esta etiqueta ya existe' });
    throw err;
  }
});

router.put('/:id', (req, res) => {
  const db = getDb();
  const { name, color } = req.body;
  db.prepare('UPDATE labels SET name = ?, color = ? WHERE id = ?').run(name, color, req.params.id);
  res.json(db.prepare('SELECT * FROM labels WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM labels WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
