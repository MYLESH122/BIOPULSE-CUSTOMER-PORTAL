const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { env, validateEnv } = require('./config/env');
const apiRoutes = require('./routes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

validateEnv();

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = new Set(
  [
    ...env.corsOrigin.split(',').map(o => o.trim()),
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : '',
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '',
  ].filter(Boolean)
);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      if (allowedOrigins.has('*') || allowedOrigins.has(origin)) {
        return cb(null, true);
      }
      return cb(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

// REST API routes
app.use('/api', apiRoutes);
app.use('/api/{*splat}', notFoundHandler);

// Serve frontend static files
const frontendDir = path.resolve(__dirname, '..', 'frontend');

// Dedicated Super Admin Portal route
app.get(['/admin', '/admin/', '/admin/{*splat}'], (_req, res) => {
  res.sendFile(path.join(frontendDir, 'admin.html'));
});

app.use(express.static(frontendDir, { index: 'index.html' }));

// SPA-safe fallback for non-API GET requests
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.use(errorHandler);

if (require.main === module) {
  app.listen(env.port, () => {
    console.log(`BioPulse server running at http://localhost:${env.port}`);
    console.log(`Super Admin Portal at http://localhost:${env.port}/admin`);
    console.log(`Supabase URL configured: ${env.supabaseUrl}`);
  });
}

module.exports = app;
