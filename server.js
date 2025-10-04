'use strict';

require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { createAuthService } = require('./services/auth-service');
const { createAuthRouter } = require('./routes/auth-router');

const requiredEnvVars = ['CLEVER_CLIENT_ID', 'CLEVER_CLIENT_SECRET', 'CLEVER_REDIRECT_URI'];
const missingVars = requiredEnvVars.filter((varName) => !process.env[varName]);
if (missingVars.length > 0) {
  console.error('Missing required environment variables:', missingVars);
  process.exit(1);
}

const appConfig = {
  port: Number(process.env.PORT) || 3000,
  clever: {
    clientId: process.env.CLEVER_CLIENT_ID,
    clientSecret: process.env.CLEVER_CLIENT_SECRET,
    redirectUri: process.env.CLEVER_REDIRECT_URI,
    baseUrl: 'https://clever.com',
    apiUrl: 'https://api.clever.com/v3.0',
  },
  scope: process.env.CLEVER_SCOPE,
};

const app = express();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many authentication attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        scriptSrcAttr: ["'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"],
      },
    },
  }),
);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.originalUrl}`);
  next();
});

app.use(express.static(path.join(__dirname, 'public')));

const authService = createAuthService({
  config: appConfig,
  logger: console,
});

const authRouter = createAuthRouter({ authService });

app.use('/auth', authLimiter, authRouter);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', {
    message: err.message,
    stack: err.stack,
    status: err.status,
  });

  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err.status || 500;
  const payload = err.expose
    ? { error: err.message }
    : { error: 'Internal Server Error' };

  res.status(statusCode).json(payload);
});

app.listen(appConfig.port, () => {
  console.log(`Server running on http://localhost:${appConfig.port}`);
  console.log('Environment:', process.env.NODE_ENV || 'development');
});