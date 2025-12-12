const axios = require('axios');
const logger = require('../utils/logger');
const config = require('../config');

/**
 * WhatsApp Cloud API Client
 * Wrapper for sending messages via WhatsApp Business API
 */
class WhatsAppClient {
  constructor() {
    this.accessToken = config.whatsapp.accessToken;
    this.phoneNumberId = config.whatsapp.phoneNumberId;
    this.apiVersion = config.whatsapp.apiVersion;
    this.baseUrl = config.whatsapp.baseUrl;
    
    if (!this.accessToken || !this.phoneNumberId) {
      logger.warn('WhatsApp client not fully configured. Message sending will be disabled.');
    }
    
    // Create axios instance with default config
    this.axiosInstance = axios.create({
      baseURL: `${this.baseUrl}/${this.apiVersion}`,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.accessToken}`,
      },
    });
    
    // Add response interceptor for logging
    this.axiosInstance.interceptors.response.use(
      (response) => {
        logger.debug('WhatsApp API response', {
          status: response.status,
          url: response.config.url,
          requestId: response.headers['x-business-use-case-usage-id'],
        });
        return response;
      },
      (error) => {
        logger.error('WhatsApp API error', {
          error: error.message,
          url: error.config?.url,
          status: error.response?.status,
          data: error.response?.data,
        });
        return Promise.reject(error);
      }
    );
  }

  /**
   * Send a text message
   * @param {string} to - Recipient phone number (with country code)
   * @param {string} text - Message text
   * @param {Object} options - Additional options
   * @returns {Promise<Object>} API response
   */
  async sendTextMessage(to, text, options = {}) {
    if (!this.accessToken || !this.phoneNumberId) {
      throw new Error('WhatsApp client not configured');
    }
    
    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: to,
      type: 'text',
      text: {
        body: text,
        preview_url: options.previewUrl || false,
      },
    };
    
    try {
      const response = await this.axiosInstance.post(
        `${this.phoneNumberId}/messages`,
        payload
      );
      
      logger.info('Text message sent successfully', {
        to: logger.redactPII(to),
        messageId: response.data.messages?.[0]?.id,
      });
      
      return response.data;
    } catch (error) {
      logger.error('Failed to send text message', {
        to: logger.redactPII(to),
        error: error.response?.data || error.message,
      });
      throw error;
    }
  }

  /**
   * Send a template message
   * @param {string} to - Recipient phone number
   * @param {string} templateName - Template name
   * @param {string} languageCode - Language code (e.g., 'en_US')
   * @param {Array} components - Template components
   * @returns {Promise<Object>} API response
   */
  async sendTemplateMessage(to, templateName, languageCode = 'en_US', components = []) {
    if (!this.accessToken || !this.phoneNumberId) {
      throw new Error('WhatsApp client not configured');
    }
    
    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: to,
      type: 'template',
      template: {
        name: templateName,
        language: {
          code: languageCode,
        },
        components: components,
      },
    };
    
    try {
      const response = await this.axiosInstance.post(
        `${this.phoneNumberId}/messages`,
        payload
      );
      
      logger.info('Template message sent', {
        to: logger.redactPII(to),
        templateName,
        messageId: response.data.messages?.[0]?.id,
      });
      
      return response.data;
    } catch (error) {
      logger.error('Failed to send template message', {
        to: logger.redactPII(to),
        templateName,
        error: error.response?.data || error.message,
      });
      throw error;
    }
  }

  /**
   * Mark a message as read
   * @param {string} messageId - Message ID to mark as read
   * @returns {Promise<Object>} API response
   */
  async markMessageAsRead(messageId) {
    if (!this.accessToken || !this.phoneNumberId) {
      throw new Error('WhatsApp client not configured');
    }
    
    const payload = {
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: messageId,
    };
    
    try {
      const response = await this.axiosInstance.post(
        `${this.phoneNumberId}/messages`,
        payload
      );
      
      logger.debug('Message marked as read', { messageId });
      return response.data;
    } catch (error) {
      logger.error('Failed to mark message as read', {
        messageId,
        error: error.response?.data || error.message,
      });
      throw error;
    }
  }

  /**
   * Validate webhook URL with Meta
   * @param {string} webhookUrl - Your webhook URL
   * @param {string} verifyToken - Verification token
   * @returns {Promise<boolean>} Success status
   */
  async validateWebhook(webhookUrl, verifyToken) {
    // Note: This is a conceptual example
    // In practice, you configure webhooks in Meta Developer Console
    logger.info('Webhook validation required in Meta Developer Console');
    return true;
  }
}

// Create singleton instance
const whatsappClient = new WhatsAppClient();

// Export singleton and class
module.exports = whatsappClient;