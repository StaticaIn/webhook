const logger = require('../utils/logger');
const config = require('../config');
const whatsappClient = require('../services/whatsappClient');

/**
 * Handle WhatsApp webhook verification (GET request)
 * Meta sends a GET request to verify the webhook endpoint
 */
const handleVerification = (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  logger.info('Webhook verification attempt', {
    mode,
    tokenProvided: !!token,
    hasChallenge: !!challenge,
  });

  // Check mode and token
  if (mode === 'subscribe' && token === config.whatsapp.verifyToken) {
    logger.info('Webhook verified successfully');
    return res.status(200).send(challenge);
  } else {
    logger.warn('Webhook verification failed', {
      mode,
      expectedToken: config.whatsapp.verifyToken ? 'SET' : 'NOT_SET',
      tokenMatch: token === config.whatsapp.verifyToken,
    });
    return res.status(403).json({ error: 'Verification failed' });
  }
};

/**
 * Handle incoming webhook events (POST request)
 * Processes messages, status updates, and other events
 */
const handleWebhookEvent = async (req, res) => {
  // Immediately respond to prevent timeout
  res.status(200).send('EVENT_RECEIVED');
  
  const body = req.body;
  
  logger.info('Webhook event received', {
    object: body.object,
    entryCount: body.entry?.length || 0,
  });

  // Process entries asynchronously
  if (body.object === 'whatsapp_business_account' && body.entry) {
    body.entry.forEach(async (entry) => {
      try {
        await processEntry(entry);
      } catch (error) {
        logger.error('Error processing entry', {
          error: error.message,
          entryId: entry.id,
        });
      }
    });
  }
};

/**
 * Process a single webhook entry
 */
const processEntry = async (entry) => {
  const changes = entry.changes || [];
  
  for (const change of changes) {
    try {
      await processChange(change, entry.id);
    } catch (error) {
      logger.error('Error processing change', {
        error: error.message,
        changeValue: change.value,
      });
    }
  }
};

/**
 * Process a single change from webhook
 */
const processChange = async (change, entryId) => {
  const value = change.value;
  
  logger.debug('Processing change', {
    field: change.field,
    metadata: {
      phoneNumberId: value.metadata?.phone_number_id,
      displayPhoneNumber: value.metadata?.display_phone_number,
    },
  });

  // Process messages
  if (value.messages && value.messages.length > 0) {
    await processMessages(value.messages, value.metadata, entryId);
  }
  
  // Process status updates
  if (value.statuses && value.statuses.length > 0) {
    await processStatuses(value.statuses, value.metadata, entryId);
  }
  
  // Process other event types (echo, template updates, etc.)
  if (value.contacts || value.errors) {
    logger.info('Other events received', {
      contactsCount: value.contacts?.length || 0,
      errorsCount: value.errors?.length || 0,
    });
  }
};

/**
 * Process incoming messages
 */
const processMessages = async (messages, metadata, entryId) => {
  for (const message of messages) {
    try {
      await processSingleMessage(message, metadata, entryId);
    } catch (error) {
      logger.error('Error processing message', {
        error: error.message,
        messageId: message.id,
      });
    }
  }
};

/**
 * Process a single message
 */
const processSingleMessage = async (message, metadata, entryId) => {
  const messageId = message.id;
  const from = message.from;
  const timestamp = message.timestamp;
  const messageType = message.type;
  
  // Log received message (with PII redaction)
  logger.info('Message received', {
    messageId,
    from: logger.redactPII(from),
    timestamp: new Date(timestamp * 1000).toISOString(),
    type: messageType,
    metadata: {
      phoneNumberId: metadata.phone_number_id,
      displayPhoneNumber: metadata.display_phone_number,
    },
    entryId,
  });

  // TODO: Implement idempotency check here
  // Use messageId as idempotency key to prevent duplicate processing
  // Example: check if messageId already processed in your database
  
  // Process based on message type
  switch (messageType) {
    case 'text':
      await handleTextMessage(message, from, metadata);
      break;
      
    case 'image':
      await handleImageMessage(message, from, metadata);
      break;
      
    case 'button':
      await handleButtonMessage(message, from, metadata);
      break;
      
    case 'interactive':
      await handleInteractiveMessage(message, from, metadata);
      break;
      
    case 'audio':
    case 'document':
    case 'sticker':
    case 'video':
      logger.info(`Received ${messageType} message`, {
        messageId,
        from: logger.redactPII(from),
        mimeType: message[messageType]?.mime_type,
      });
      // TODO: Handle other media types
      break;
      
    default:
      logger.warn(`Unhandled message type: ${messageType}`, { messageId });
  }
};

/**
 * Handle text messages
 */
const handleTextMessage = async (message, from, metadata) => {
  const text = message.text.body;
  
  logger.info('Text message content', {
    from: logger.redactPII(from),
    textLength: text.length,
    preview: text.substring(0, 50) + (text.length > 50 ? '...' : ''),
  });
  
  // TODO: Add your business logic here
  // Example: Process commands, trigger workflows, etc.
  
  // Example: Send auto-reply (commented out for safety)
  if (config.features.enableMessageReplies) {
    // await whatsappClient.sendTextMessage(from, 'Thank you for your message!');
  }
};

/**
 * Handle image messages
 */
const handleImageMessage = async (message, from, metadata) => {
  const image = message.image;
  
  logger.info('Image message received', {
    from: logger.redactPII(from),
    imageId: image.id,
    mimeType: image.mime_type,
    sha256: image.sha256,
    caption: image.caption,
  });
  
  // TODO: Download and process image if needed
  // Note: You need to use WhatsApp Media API to download the actual image
};

/**
 * Handle button messages
 */
const handleButtonMessage = async (message, from, metadata) => {
  const button = message.button;
  
  logger.info('Button message received', {
    from: logger.redactPII(from),
    buttonText: button.text,
    payload: button.payload,
  });
  
  // TODO: Handle button interactions
};

/**
 * Handle interactive messages
 */
const handleInteractiveMessage = async (message, from, metadata) => {
  const interactive = message.interactive;
  
  logger.info('Interactive message received', {
    from: logger.redactPII(from),
    type: interactive.type,
  });
  
  // TODO: Handle different interactive types (list_reply, button_reply, etc.)
};

/**
 * Process status updates
 */
const processStatuses = async (statuses, metadata, entryId) => {
  for (const status of statuses) {
    try {
      await processSingleStatus(status, metadata, entryId);
    } catch (error) {
      logger.error('Error processing status', {
        error: error.message,
        statusId: status.id,
      });
    }
  }
};

/**
 * Process a single status update
 */
const processSingleStatus = async (status, metadata, entryId) => {
  const messageId = status.id;
  const recipientId = status.recipient_id;
  const statusType = status.status;
  const timestamp = status.timestamp;
  
  logger.info('Message status update', {
    messageId,
    recipientId: logger.redactPII(recipientId),
    status: statusType,
    timestamp: new Date(timestamp * 1000).toISOString(),
    conversation: status.conversation,
    pricing: status.pricing,
    metadata: {
      phoneNumberId: metadata.phone_number_id,
    },
    entryId,
  });
  
  // TODO: Update message status in your database
  // This is useful for tracking delivery, read receipts, etc.
  
  // Example status types: sent, delivered, read, failed
  if (statusType === 'failed') {
    logger.error('Message delivery failed', {
      messageId,
      error: status.errors,
    });
  }
};

module.exports = {
  handleVerification,
  handleWebhookEvent,
};