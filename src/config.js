/**
 * Application configuration
 * Centralized configuration management
 */

const config = {
  // Server
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  
  // WhatsApp API
  whatsapp: {
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN,
    appSecret: process.env.WHATSAPP_APP_SECRET,
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
    phoneNumberId: process.env.WHATSAPP_BUSINESS_PHONE_NUMBER_ID,
    apiVersion: 'v19.0', // Update based on Meta's latest version
    baseUrl: 'https://graph.facebook.com',
  },
  
  // Security
  security: {
    requireSignature: process.env.NODE_ENV !== 'development' || !!process.env.WHATSAPP_APP_SECRET,
    sslCertPath: process.env.SSL_CERT_PATH,
    sslKeyPath: process.env.SSL_KEY_PATH,
    mtlsCACertPath: process.env.MTLS_CA_CERT_PATH,
  },
  
  // Rate limiting
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 200,
  },
  
  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    redactPii: process.env.REDACT_PII !== 'false', // Default true
  },
  
  // Feature flags
  features: {
    enableWebhookProcessing: true,
    enableMessageReplies: !!process.env.WHATSAPP_ACCESS_TOKEN,
    enableStatusUpdates: true,
  },
};

// Validation
if (!config.whatsapp.verifyToken && config.nodeEnv === 'production') {
  console.warn('WARNING: WHATSAPP_VERIFY_TOKEN is not set in production environment');
}

if (!config.whatsapp.appSecret && config.nodeEnv === 'production') {
  console.warn('WARNING: WHATSAPP_APP_SECRET is not set. Signature verification will be disabled.');
}

module.exports = config;