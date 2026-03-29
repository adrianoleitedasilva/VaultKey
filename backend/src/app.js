require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const authRoutes = require('./routes/authRoutes');
const credentialRoutes = require('./routes/credentialRoutes');
const { initDb } = require('./models/db');

const app = express();
const PORT = process.env.PORT || 3000;

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['chrome-extension://*'];

app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true); // permite requests sem origin (ex: curl, Postman)
    if (process.env.NODE_ENV !== 'production') return cb(null, true);
    const allowed = allowedOrigins.some((o) => origin.startsWith(o.replace('*', '')));
    cb(allowed ? null : new Error('Not allowed by CORS'), allowed);
  },
}));

app.use(morgan('dev'));
app.use(express.json({ limit: '16kb' }));

// Rate limit geral
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, try again later' },
}));

// Rate limit específico para auth (anti brute-force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many login attempts, try again in 15 minutes' },
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/credentials', credentialRoutes);

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// Handler de erros genérico
app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

initDb();

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`VaultKey backend running on port ${PORT}`);
  });
}

module.exports = app;
