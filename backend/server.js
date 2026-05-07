require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { createClient, getStatus, getQR, triggerSync, getSyncProgress } = require('./whatsapp');

const messagesRouter = require('./routes/messages');
const contactsRouter = require('./routes/contacts');
const labelsRouter = require('./routes/labels');
const templatesRouter = require('./routes/templates');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000' }));
app.use(express.json());

// ---- Página QR (abrir en el navegador para conectar WhatsApp) ----
app.get('/qr', (req, res) => {
  const status = getStatus();
  const qr = getQR();

  if (status === 'connected') {
    return res.send(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>WhatsApp Panel</title>
      <style>body{font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#f0f2f5;}
      .box{background:white;padding:40px;border-radius:16px;text-align:center;box-shadow:0 4px 20px rgba(0,0,0,.1);}
      h2{color:#25D366;}a{color:#128C7E;font-size:16px;}</style></head>
      <body><div class="box"><h2>✅ WhatsApp Conectado</h2>
      <p style="color:#555;margin:12px 0">Tu WhatsApp Business está conectado al panel.</p>
      <a href="http://localhost:3000">Ir al panel →</a></div></body></html>`);
  }

  if (status === 'qr_ready' && qr) {
    return res.send(`<!DOCTYPE html><html><head><meta charset="utf-8">
      <title>Escanear QR - WhatsApp Panel</title>
      <meta http-equiv="refresh" content="30">
      <style>body{font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#f0f2f5;}
      .box{background:white;padding:40px;border-radius:16px;text-align:center;box-shadow:0 4px 20px rgba(0,0,0,.1);max-width:380px;}
      h2{color:#128C7E;}p{color:#555;font-size:14px;line-height:1.5;}img{margin:20px 0;border-radius:8px;border:4px solid #f0f2f5;}
      .steps{text-align:left;background:#f8f9fa;border-radius:8px;padding:16px;margin-top:16px;font-size:13px;color:#333;}
      .steps li{margin:6px 0;}</style></head>
      <body><div class="box">
        <h2>📱 Escaneá este QR con tu WhatsApp Business</h2>
        <img src="${qr}" width="260" height="260" />
        <div class="steps"><ol>
          <li>Abrí <strong>WhatsApp Business</strong> en tu celu</li>
          <li>Tocá el menú ⋮ → <strong>Dispositivos vinculados</strong></li>
          <li>Tocá <strong>Vincular dispositivo</strong></li>
          <li>Apuntá la cámara a este QR</li>
        </ol></div>
        <p style="color:#aaa;font-size:11px;margin-top:12px">Esta página se recarga automáticamente</p>
      </div></body></html>`);
  }

  return res.send(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Conectando...</title>
    <meta http-equiv="refresh" content="3">
    <style>body{font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#f0f2f5;}
    .box{background:white;padding:40px;border-radius:16px;text-align:center;box-shadow:0 4px 20px rgba(0,0,0,.1);}
    h2{color:#555;}</style></head>
    <body><div class="box"><h2>⏳ Iniciando WhatsApp...</h2>
    <p style="color:#888">Esperá unos segundos, esta página se recarga sola.</p></div></body></html>`);
});

// ---- Estado y sincronización ----
app.get('/api/status', (req, res) => {
  res.json({ status: getStatus(), sync: getSyncProgress() });
});

app.post('/api/sync', async (req, res) => {
  const { limit = 100 } = req.body;
  try {
    // Arrancar sync en background y devolver respuesta inmediata
    triggerSync(limit).catch(err => console.error('Error en sync manual:', err));
    res.json({ message: 'Sincronización iniciada', progress: getSyncProgress() });
  } catch (err) {
    res.status(503).json({ error: err.message });
  }
});

app.get('/api/sync/progress', (req, res) => {
  res.json(getSyncProgress());
});

app.use('/api/messages', messagesRouter);
app.use('/api/contacts', contactsRouter);
app.use('/api/labels', labelsRouter);
app.use('/api/templates', templatesRouter);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(PORT, () => {
  console.log(`\n🟢 Servidor en http://localhost:${PORT}`);
  console.log(`📱 Para conectar WhatsApp: http://localhost:${PORT}/qr\n`);
});

createClient();
