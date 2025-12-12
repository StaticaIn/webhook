const logger = require('../utils/logger');

/**
 * Custom request logging middleware
 * Logs request details with PII redaction
 */
const requestLogger = (req, res, next) => {
  const startTime = Date.now();
  
  // Capture response finish
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    
    const logData = {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      userAgent: req.get('user-agent'),
      ip: req.ip,
      contentLength: req.get('content-length') || 0,
    };
    
    // Add client certificate info if available (for mTLS)
    if (req.headers['x-client-cert']) {
      logData.mtls = {
        clientCert: 'present',
        verified: req.headers['x-client-verify'],
      };
    }
    
    // Log at appropriate level based on status code
    if (res.statusCode >= 500) {
      logger.error('Request error', logData);
    } else if (res.statusCode >= 400) {
      logger.warn('Request warning', logData);
    } else {
      logger.info('Request completed', logData);
    }
  });
  
  next();
};

module.exports = requestLogger;