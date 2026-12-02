import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.use(express.json());

// In-memory storage
const users = new Map(); // username -> { username, passwordHash, salt, createdAt }
const sessions = new Map(); // token -> username
const messages = []; // { id, username, text, timestamp }

// Helper functions
function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
}

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

// API Routes

// Register
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Имя пользователя и пароль обязательны' });
  }

  if (username.length < 3) {
    return res.status(400).json({ error: 'Имя пользователя должно быть не менее 3 символов' });
  }

  if (password.length < 4) {
    return res.status(400).json({ error: 'Пароль должен быть не менее 4 символов' });
  }

  if (users.has(username)) {
    return res.status(409).json({ error: 'Пользователь с таким именем уже существует' });
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);

  users.set(username, {
    username,
    passwordHash,
    salt,
    createdAt: Date.now()
  });

  const token = generateToken();
  sessions.set(token, username);

  res.json({ token, username });
});

// Login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Имя пользователя и пароль обязательны' });
  }

  const user = users.get(username);
  if (!user) {
    return res.status(401).json({ error: 'Неверное имя пользователя или пароль' });
  }

  const passwordHash = hashPassword(password, user.salt);
  if (passwordHash !== user.passwordHash) {
    return res.status(401).json({ error: 'Неверное имя пользователя или пароль' });
  }

  const token = generateToken();
  sessions.set(token, username);

  res.json({ token, username });
});

// Get current user
app.get('/api/me', (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token || !sessions.has(token)) {
    return res.status(401).json({ error: 'Не авторизован' });
  }
  const username = sessions.get(token);
  res.json({ username });
});

// Get message history (last 100 messages)
app.get('/api/messages', (req, res) => {
  const last100 = messages.slice(-100);
  res.json(last100);
});

// Socket.IO for real-time chat
io.on('connection', (socket) => {
  let currentUser = null;

  socket.on('authenticate', (token) => {
    const username = sessions.get(token);
    if (username) {
      currentUser = username;
      socket.join('chat');
      io.to('chat').emit('user_joined', { username, timestamp: Date.now() });
    }
  });

  socket.on('send_message', (data) => {
    if (!currentUser) return;

    const message = {
      id: crypto.randomBytes(8).toString('hex'),
      username: currentUser,
      text: data.text.substring(0, 2000),
      timestamp: Date.now()
    };

    messages.push(message);

    // Keep only last 500 messages in memory
    if (messages.length > 500) {
      messages.splice(0, messages.length - 500);
    }

    io.to('chat').emit('new_message', message);
  });

  socket.on('disconnect', () => {
    if (currentUser) {
      io.to('chat').emit('user_left', { username: currentUser, timestamp: Date.now() });
    }
  });
});

// Serve static files in production
const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));

// SPA fallback — all routes serve index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 WebSocket ready`);
  console.log(`🌍 Accessible at http://0.0.0.0:${PORT}`);
});
