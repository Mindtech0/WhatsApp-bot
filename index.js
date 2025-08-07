const fs = require('fs');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const qrcode = require('qrcode');
const { Client, LocalAuth } = require('whatsapp-web.js');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

const sessions = {};

function generateCode() {
  return Math.random().toString(36).substring(2, 10).toUpperCase(); // 8-char code
}

app.get('/new-session', (req, res) => {
  const code = generateCode();

  const client = new Client({
    authStrategy: new LocalAuth({ clientId: code, dataPath: './sessions' }),
    puppeteer: { headless: true, args: ['--no-sandbox'] }
  });

  client.on('qr', async (qr) => {
    const qrImageUrl = await qrcode.toDataURL(qr);
    io.to(code).emit('qr', { qr: qrImageUrl, code });
  });

  client.on('ready', () => {
    console.log(`[READY] ${code}`);
    io.to(code).emit('ready');
    client.sendMessage(client.info.wid._serialized, `🟢 Your bot key: ${code}`);
  });

  client.initialize();
  sessions[code] = client;

  res.json({ code });
});

io.on('connection', (socket) => {
  console.log('[SOCKET] Client connected');

  socket.on('join-code', (code) => {
    socket.join(code);
    console.log(`[SOCKET] Joined room for code ${code}`);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
