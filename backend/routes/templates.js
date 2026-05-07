const express = require('express');
const router = express.Router();
const { getDb } = require('../db/database');

router.get('/', (req, res) => {
  const db = getDb();
  const { category } = req.query;
  let query = 'SELECT * FROM templates WHERE 1=1';
  const params = [];
  if (category) { query += ' AND category = ?'; params.push(category); }
  query += ' ORDER BY name ASC';
  res.json(db.prepare(query).all(...params));
});

router.post('/', (req, res) => {
  const db = getDb();
  const { name, content, category } = req.body;
  if (!name || !content) return res.status(400).json({ error: 'Nombre y contenido son requeridos' });
  const result = db.prepare('INSERT INTO templates (name, content, category) VALUES (?, ?, ?)').run(name, content, category || 'general');
  res.status(201).json(db.prepare('SELECT * FROM templates WHERE id = ?').get(result.lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const db = getDb();
  const { name, content, category } = req.body;
  db.prepare('UPDATE templates SET name = ?, content = ?, category = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(name, content, category || 'general', req.params.id);
  res.json(db.prepare('SELECT * FROM templates WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM templates WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
