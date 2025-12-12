# WhatsApp Webhook Server

A production-ready Node.js + Express server for handling WhatsApp Business API webhooks with mTLS support, signature verification, and comprehensive security features.

## Features

- ✅ **WhatsApp Cloud API Webhook Handling** - Complete implementation for Meta's WhatsApp Business API
- ✅ **Signature Verification** - HMAC SHA256 verification with timing-safe comparison
- ✅ **mTLS Support** - Mutual TLS with client certificate verification
- ✅ **Production Security** - Helmet.js, rate limiting, CORS, PII redaction
- ✅ **Comprehensive Logging** - Winston with JSON format and PII redaction
- ✅ **Docker Support** - Production-ready Dockerfile with health checks
- ✅ **HTTPS Support** - Automatic HTTP/HTSSL switching based on certificate presence
- ✅ **Testing Suite** - Jest tests with signature verification examples
- ✅ **CI/CD Ready** - GitHub Actions workflow included
- ✅ **Health Checks** - /healthz and /ready endpoints
- ✅ **Modular Architecture** - Clean separation of concerns

## Quick Start

### 1. Clone and Install

```bash
git clone <your-repo>
cd whatsapp-webhook
npm install