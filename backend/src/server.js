'use strict';

const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const liquidaciones = require('./data');

// ---------------------------------------------------------------------------
// Configuracion: todo viene por variables de entorno. No hay valores por
// defecto para secretos a proposito: si falta uno, el servicio no arranca.
// ---------------------------------------------------------------------------
const REQUIRED = ['JWT_SECRET', 'ADMIN_USER', 'ADMIN_PASSWORD'];
const missing = REQUIRED.filter((k) => !process.env[k]);
if (missing.length > 0) {
  console.error(`[logixpay-api] faltan variables de entorno: ${missing.join(', ')}`);
  process.exit(1);
}

const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.JWT_SECRET;
const ADMIN_USER = process.env.ADMIN_USER;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const TOKEN_TTL = process.env.TOKEN_TTL || '15m';
const APP_AZ = process.env.APP_AZ || 'local';
const APP_INSTANCE_ID = process.env.APP_INSTANCE_ID || require('os').hostname();
const VERSION = process.env.APP_VERSION || '1.0.0';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true); // detras del ALB
app.use(express.json({ limit: '10kb' }));

// Cabeceras de seguridad basicas
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'DENY');
  res.set('Cache-Control', 'no-store');
  next();
});

// ---------------------------------------------------------------------------
// Limite de intentos de login por IP (mitiga fuerza bruta, NIST AC-7)
// ---------------------------------------------------------------------------
const attempts = new Map();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 60 * 1000;

function loginLimiter(req, res, next) {
  const now = Date.now();
  const entry = attempts.get(req.ip) || { count: 0, reset: now + WINDOW_MS };
  if (now > entry.reset) {
    entry.count = 0;
    entry.reset = now + WINDOW_MS;
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return res.status(429).json({ error: 'Demasiados intentos. Reintente en un minuto.' });
  }
  entry.count += 1;
  attempts.set(req.ip, entry);
  next();
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Token requerido' });
  }
  try {
    req.user = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Token invalido o expirado' });
  }
}

// ---------------------------------------------------------------------------
// Rutas
// ---------------------------------------------------------------------------
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'logixpay-api',
    version: VERSION,
    az: APP_AZ,
    instance: APP_INSTANCE_ID,
    uptime_s: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/v1/auth/login', loginLimiter, (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'username y password son obligatorios' });
  }
  const userOk = safeEqual(username, ADMIN_USER);
  const passOk = safeEqual(password, ADMIN_PASSWORD);
  if (!userOk || !passOk) {
    console.warn(`[auth] login fallido user=${username} ip=${req.ip}`);
    return res.status(401).json({ error: 'Credenciales invalidas' });
  }
  const token = jwt.sign({ sub: username, role: 'operador' }, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: TOKEN_TTL,
    issuer: 'logixpay-api',
  });
  console.info(`[auth] login ok user=${username} ip=${req.ip}`);
  res.json({ token, expires_in: TOKEN_TTL, token_type: 'Bearer' });
});

app.get('/api/v1/liquidaciones', requireAuth, (req, res) => {
  const estado = req.query.estado;
  const data = estado ? liquidaciones.filter((l) => l.estado === estado) : liquidaciones;
  res.json({ total: data.length, usuario: req.user.sub, served_by: APP_INSTANCE_ID, data });
});

app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON invalido' });
  }
  console.error('[error]', err.message);
  res.status(500).json({ error: 'Error interno' });
});

const server = app.listen(PORT, () => {
  console.info(`[logixpay-api] escuchando en :${PORT} az=${APP_AZ} instance=${APP_INSTANCE_ID}`);
});

// Apagado limpio cuando el ALB/ASG retira la instancia
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    console.info(`[logixpay-api] ${sig} recibido, cerrando`);
    server.close(() => process.exit(0));
  });
}
