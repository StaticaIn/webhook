const request = require('supertest');
const crypto = require('crypto');
const app = require('../src/index');

describe('WhatsApp Webhook Server', () => {
  const VERIFY_TOKEN = 'test_verify_token_123';
  const APP_SECRET = 'test_app_secret_456';
  
  beforeAll(() => {
    // Set test environment variables
    process.env.WHATSAPP_VERIFY_TOKEN = VERIFY_TOKEN;
    process.env.WHATSAPP_APP_SECRET = APP_SECRET;
    process.env.NODE_ENV = 'test';
  });
  
  afterAll(() => {
    // Clean up
    delete process.env.WHATSAPP_VERIFY_TOKEN;
    delete process.env.WHATSAPP_APP_SECRET;
  });
  
  describe('GET /healthz', () => {
    it('should return healthy status', async () => {
      const response = await request(app)
        .get('/healthz')
        .expect('Content-Type', /json/)
        .expect(200);
      
      expect(response.body.status).toBe('healthy');
      expect(response.body.timestamp).toBeDefined();
    });
  });
  
  describe('GET /webhook (verification)', () => {
    it('should verify successfully with correct token', async () => {
      const challenge = 'test_challenge_123';
      
      const response = await request(app)
        .get('/webhook')
        .query({
          'hub.mode': 'subscribe',
          'hub.verify_token': VERIFY_TOKEN,
          'hub.challenge': challenge,
        })
        .expect(200);
      
      expect(response.text).toBe(challenge);
    });
    
    it('should fail with incorrect token', async () => {
      const response = await request(app)
        .get('/webhook')
        .query({
          'hub.mode': 'subscribe',
          'hub.verify_token': 'wrong_token',
          'hub.challenge': 'test',
        })
        .expect(403);
      
      expect(response.body.error).toBeDefined();
    });
  });
  
  describe('POST /webhook (events)', () => {
    const sampleEvent = {
      object: 'whatsapp_business_account',
      entry: [{
        id: 'test-entry-id',
        changes: [{
          value: {
            messaging_product: 'whatsapp',
            metadata: {
              display_phone_number: '15551234567',
              phone_number_id: 'test_phone_id',
            },
            messages: [{
              from: '15557654321',
              id: 'test-message-id',
              timestamp: '1234567890',
              type: 'text',
              text: { body: 'Hello, world!' },
            }],
          },
          field: 'messages',
        }],
      }],
    };
    
    const generateSignature = (payload, secret) => {
      const hmac = crypto.createHmac('sha256', secret);
      hmac.update(JSON.stringify(payload));
      return `sha256=${hmac.digest('hex')}`;
    };
    
    it('should accept valid signature', async () => {
      const signature = generateSignature(sampleEvent, APP_SECRET);
      
      const response = await request(app)
        .post('/webhook')
        .set('Content-Type', 'application/json')
        .set('X-Hub-Signature-256', signature)
        .send(sampleEvent)
        .expect(200);
      
      expect(response.text).toBe('EVENT_RECEIVED');
    });
    
    it('should reject invalid signature', async () => {
      const invalidSignature = generateSignature(sampleEvent, 'wrong_secret');
      
      const response = await request(app)
        .post('/webhook')
        .set('Content-Type', 'application/json')
        .set('X-Hub-Signature-256', invalidSignature)
        .send(sampleEvent)
        .expect(403);
      
      expect(response.body.error).toBeDefined();
    });
    
    it('should accept request without signature in test mode', async () => {
      // Temporarily disable signature requirement
      const originalAppSecret = process.env.WHATSAPP_APP_SECRET;
      delete process.env.WHATSAPP_APP_SECRET;
      
      const response = await request(app)
        .post('/webhook')
        .set('Content-Type', 'application/json')
        .send(sampleEvent)
        .expect(200);
      
      expect(response.text).toBe('EVENT_RECEIVED');
      
      // Restore
      process.env.WHATSAPP_APP_SECRET = originalAppSecret;
    });
  });
  
  describe('POST /webhook (status updates)', () => {
    it('should process status updates', async () => {
      const statusEvent = {
        object: 'whatsapp_business_account',
        entry: [{
          id: 'test-entry-id',
          changes: [{
            value: {
              messaging_product: 'whatsapp',
              metadata: {
                display_phone_number: '15551234567',
                phone_number_id: 'test_phone_id',
              },
              statuses: [{
                id: 'test-status-id',
                status: 'delivered',
                timestamp: '1234567890',
                recipient_id: '15557654321',
              }],
            },
            field: 'messages',
          }],
        }],
      };
      
      const signature = generateSignature(statusEvent, APP_SECRET);
      
      const response = await request(app)
        .post('/webhook')
        .set('Content-Type', 'application/json')
        .set('X-Hub-Signature-256', signature)
        .send(statusEvent)
        .expect(200);
      
      expect(response.text).toBe('EVENT_RECEIVED');
    });
    
    function generateSignature(payload, secret) {
      const hmac = crypto.createHmac('sha256', secret);
      hmac.update(JSON.stringify(payload));
      return `sha256=${hmac.digest('hex')}`;
    }
  });
});