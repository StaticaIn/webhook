const winston = require('winston');
const config = require('../config');

// PII patterns to redact
const PII_PATTERNS = {
  phoneNumber: /\b\d{10,15}\b/g,
  email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
  whatsappId: /\d{10,15}@[c.us|g.us]+\b/g,
};

// Custom format to redact PII
const redactPII = winston.format((info) => {
  if (!config.logging.redactPii) return info;
  
  const redactString = (str) => {
    if (typeof str !== 'string') return str;
    
    let redacted = str;
    Object.values(PII_PATTERNS).forEach(pattern => {
      redacted = redacted.replace(pattern, '[REDACTED]');
    });
    return redacted;
  };
  
  // Redact in message
  if (info.message) {
    info.message = redactString(info.message);
  }
  
  // Redact in meta fields
  if (info.meta) {
    if (typeof info.meta === 'string') {
      info.meta = redactString(info.meta);
    } else if (info.meta && typeof info.meta === 'object') {
      info.meta = JSON.parse(redactString(JSON.stringify(info.meta)));
    }
  }
  
  return info;
});

// Create logger instance
const logger = winston.createLogger({
  level: config.logging.level,
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    redactPII(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { 
    service: 'whatsapp-webhook',
    env: config.nodeEnv,
    pid: process.pid 
  },
  transports: [
    // Console transport (for development)
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
          return `${timestamp} ${level}: ${message} ${metaStr}`;
        })
      ),
    }),
    // File transport for production (optional)
    // new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    // new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
});

// Add stream for Morgan HTTP logging
logger.httpStream = {
  write: (message) => logger.http(message.trim())
};

// Helper functions
logger.redactPII = (data) => {
  if (typeof data === 'string') {
    let redacted = data;
    Object.values(PII_PATTERNS).forEach(pattern => {
      redacted = redacted.replace(pattern, '[REDACTED]');
    });
    return redacted;
  }
  return data;
};

// Export logger and redaction utility
module.exports = logger;