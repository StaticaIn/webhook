const crypto = require('crypto');
const logger = require('../utils/logger');
const config = require('../config');

/**
 * Verify X-Hub-Signature-256 header from WhatsApp/Meta
 * Implements timing-safe comparison to prevent timing attacks
 */
const verifySignature = (req, res, next) => {
  // Skip verification in development if no app secret
  if (!config.whatsapp.appSecret && config.nodeEnv === 'development') {
    logger.warn('APP_SECRET not set, skipping signature verification (development mode)');
    return next();
  }
  
  if (!config.security.requireSignature) {
    return next();
  }
  
  const signature = req.headers['x-hub-signature-256'];
  
  if (!signature) {
    logger.warn('Missing X-Hub-Signature-256 header');
    return res.status(401).json({ error: 'Missing signature header' });
  }
  
  if (!req.rawBody) {
    logger.error('Raw body not available for signature verification');
    return res.status(500).json({ error: 'Internal server error' });
  }
  
  // Compute expected signature
  const expectedSignature = 'sha256=' + 
    crypto
      .createHmac('sha256', config.whatsapp.appSecret)
      .update(req.rawBody)
      .digest('hex');
  
  // Use timingSafeEqual to prevent timing attacks
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);
  
  if (signatureBuffer.length !== expectedBuffer.length) {
    logger.warn('Signature length mismatch');
    return res.status(403).json({ error: 'Invalid signature' });
  }
  
  if (!crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
    logger.warn('Invalid signature received');
    return res.status(403).json({ error: 'Invalid signature' });
  }
  
  logger.debug('Signature verified successfully');
  next();
};

module.exports = verifySignature;