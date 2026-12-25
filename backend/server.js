const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
require('dotenv').config();

const app = express();

// CORS - restrict to your frontend domain in production
const corsOptions = {
  origin: function (origin, callback) {
    // Allow Render URLs and localhost
    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:5173',
      process.env.FRONTEND_URL,
    ];
    
    // Allow all Render URLs (they end in .onrender.com)
    if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.onrender.com')) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
};
app.use(cors(corsOptions));
app.use(express.json());

// Environment variables
const CONSUMER_KEY = process.env.MPESA_CONSUMER_KEY;
const CONSUMER_SECRET = process.env.MPESA_CONSUMER_SECRET;
const SHORTCODE = process.env.MPESA_SHORTCODE || '174379';
const PASSKEY = process.env.MPESA_PASSKEY;
const CALLBACK_URL = process.env.MPESA_CALLBACK_URL;
const SANDBOX_BASE = 'https://sandbox.safaricom.co.ke';
const PRODUCTION_BASE = 'https://api.safaricom.co.ke';

// Use sandbox or production based on environment
const BASE_URL = process.env.NODE_ENV === 'production' ? PRODUCTION_BASE : SANDBOX_BASE;

// Validate required environment variables
if (!CONSUMER_KEY || !CONSUMER_SECRET || !PASSKEY) {
  console.error('ERROR: Missing required M-Pesa credentials in .env file');
  process.exit(1);
}

// Get OAuth token
async function getToken() {
  try {
    const auth = Buffer.from(`${CONSUMER_KEY}:${CONSUMER_SECRET}`).toString('base64');
    
    const response = await fetch(
      `${BASE_URL}/oauth/v1/generate?grant_type=client_credentials`,
      {
        headers: {
          Authorization: `Basic ${auth}`,
        },
      }
    );

    if (!response.ok) {
      throw new Error(`OAuth failed: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    
    if (!data.access_token) {
      throw new Error('No access token received from M-Pesa');
    }

    return data.access_token;
  } catch (error) {
    console.error('OAuth error:', error.message);
    throw error;
  }
}

// Format phone number to 254XXXXXXXXX
function formatPhone(phone) {
  let cleaned = phone.replace(/\s+/g, '').replace(/\+/g, '');
  
  if (cleaned.startsWith('0')) {
    cleaned = '254' + cleaned.slice(1);
  } else if (cleaned.startsWith('7') || cleaned.startsWith('1')) {
    cleaned = '254' + cleaned;
  } else if (!cleaned.startsWith('254')) {
    cleaned = '254' + cleaned;
  }
  
  return cleaned;
}

// STK Push endpoint
app.post('/api/mpesa/stkpush', async (req, res) => {
  try {
    const { phone, amount, accountReference } = req.body;

    // Validation
    if (!phone || !amount || !accountReference) {
      return res.status(400).json({ 
        error: 'Missing required fields: phone, amount, accountReference' 
      });
    }

    if (amount < 1) {
      return res.status(400).json({ error: 'Amount must be at least KES 1' });
    }

    console.log(`[${new Date().toISOString()}] STK Push: ${accountReference} - KES ${amount}`);

    const token = await getToken();
    
    const timestamp = new Date()
      .toISOString()
      .replace(/[-T:.Z]/g, '')
      .slice(0, 14);

    const password = Buffer.from(`${SHORTCODE}${PASSKEY}${timestamp}`).toString('base64');
    const formattedPhone = formatPhone(phone);

    const body = {
      BusinessShortCode: SHORTCODE,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: Math.round(amount),
      PartyA: formattedPhone,
      PartyB: SHORTCODE,
      PhoneNumber: formattedPhone,
      CallBackURL: CALLBACK_URL,
      AccountReference: accountReference,
      TransactionDesc: `Tuten Order ${accountReference}`,
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const response = await fetch(`${BASE_URL}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const responseText = await response.text();
    
    let data;
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      throw new Error(`Invalid M-Pesa response: ${responseText}`);
    }

    if (data.ResponseCode === '0') {
      console.log(`[${new Date().toISOString()}] STK Push successful: ${data.CheckoutRequestID}`);
    } else {
      console.warn(`[${new Date().toISOString()}] STK Push failed:`, data);
    }

    res.json(data);
    
  } catch (error) {
    console.error(`[${new Date().toISOString()}] STK Push error:`, error.message);
    
    if (error.name === 'AbortError') {
      return res.status(504).json({ 
        error: 'M-Pesa request timeout. Please try again.',
        code: 'TIMEOUT'
      });
    }
    
    res.status(500).json({ 
      error: 'Payment processing failed. Please try again.',
      code: 'PAYMENT_ERROR'
    });
  }
});

// M-Pesa callback endpoint
app.post('/api/mpesa/callback', (req, res) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] M-Pesa Callback received`);
  console.log(JSON.stringify(req.body, null, 2));
  
  // TODO: Process callback
  // - Verify transaction
  // - Update database
  // - Send confirmation email
  // - Trigger order fulfillment
  
  res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'tuten-mpesa-backend',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] Unhandled error:`, err);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Tuten M-Pesa Backend`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});