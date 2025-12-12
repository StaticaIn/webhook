const express = require('express');
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
require('dotenv').config();

const config = require('./config');
const logger = require('./utils/logger');
const webhookController = require('./controllers/webhookController');
const verifySignature = require('./middlewares/verifySignature');
const requestLogger = require('./middlewares/requestLogger');

const app = express();

// ========== SECURITY MIDDLEWARES ==========
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      scriptSrc: ["'self'"],
    },
  },
}));

// CORS - configure based on your needs
app.use(cors({
  origin: process.env.NODE_ENV === 'development' ? '*' : process.env.ALLOWED_ORIGINS?.split(',') || [],
  methods: ['GET', 'POST'],
  maxAge: 86400 // 24 hours
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 200,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/webhook', limiter);

// ========== REQUEST PARSING ==========
app.use(express.json({
  verify: (req, res, buf) => {
    // Store raw body for signature verification
    req.rawBody = buf;
  },
  limit: '10mb'
}));

// ========== LOGGING ==========
// Morgan HTTP logging piped to Winston
app.use(morgan('combined', { 
  stream: { 
    write: (message) => logger.http(message.trim()) 
  } 
}));

// Custom request logger
app.use(requestLogger);

// ========== ROUTES ==========
// Health endpoints (no auth required)
app.get('/healthz', (req, res) => {
  res.status(200).json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

app.get('/ready', (req, res) => {
  // Add your readiness checks here (database, cache, etc.)
  res.status(200).json({ status: 'ready' });
});

// Webhook routes
app.get('/webhook', webhookController.handleVerification);
app.post('/webhook', verifySignature, webhookController.handleWebhookEvent);

// ========== ERROR HANDLING ==========
// 404 handler
app.use((req, res) => {
  logger.warn(`Route not found: ${req.method} ${req.path}`);
  res.status(404).json({ error: 'Not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });
  
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// ========== SERVER INITIALIZATION ==========
const PORT = process.env.PORT || 3000;

const startServer = () => {
  let server;
  
  // Check for SSL configuration
  const sslCertPath = process.env.SSL_CERT_PATH;
  const sslKeyPath = process.env.SSL_KEY_PATH;
  const mTLSCACertPath = process.env.MTLS_CA_CERT_PATH;
  
  if (sslCertPath && sslKeyPath && fs.existsSync(sslCertPath) && fs.existsSync(sslKeyPath)) {
    logger.info('SSL certificates found, starting HTTPS server');
    
    const sslOptions = {
      key: fs.readFileSync(sslKeyPath),
      cert: fs.readFileSync(sslCertPath),
    };
    
    // Add mTLS configuration if CA cert provided
    if (mTLSCACertPath && fs.existsSync(mTLSCACertPath)) {
      logger.info('mTLS enabled with client certificate verification');
      sslOptions.ca = fs.readFileSync(mTLSCACertPath);
      sslOptions.requestCert = true;
      sslOptions.rejectUnauthorized = true;
    }
    
    server = https.createServer(sslOptions, app);
  } else {
    logger.warn('SSL certificates not found or not configured, starting HTTP server (not suitable for production)');
    server = http.createServer(app);
  }
  
  server.listen(PORT, () => {
    logger.info(`Server started on port ${PORT}`, {
      port: PORT,
      env: process.env.NODE_ENV,
      ssl: !!sslCertPath,
      mtls: !!mTLSCACertPath,
      pid: process.pid
    });
  });
  
  // Graceful shutdown
  const shutdown = (signal) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    server.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });
    
    // Force shutdown after 10 seconds
    setTimeout(() => {
      logger.error('Could not close connections in time, forcefully shutting down');
      process.exit(1);
    }, 10000);
  };
  
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  
  return server;
};

// Only start server if this file is run directly (not in tests)
if (require.main === module) {
  startServer();
}

module.exports = app; // Export for testing