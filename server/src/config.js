import dotenv from 'dotenv';

dotenv.config({ quiet: true });

export const config = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/scan_and_go',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'admin123',
  jwtSecret: process.env.JWT_SECRET || 'change-this-to-a-long-random-string',

  storeName: process.env.STORE_NAME || 'FreshMart',
  merchantUpiId: process.env.MERCHANT_UPI_ID || 'merchant@upi',

  // Real SMS OTP providers (Twilio or Fast2SMS)
  twilioSid: process.env.TWILIO_ACCOUNT_SID || '',
  twilioToken: process.env.TWILIO_AUTH_TOKEN || '',
  twilioFrom: process.env.TWILIO_FROM || '',
  fast2smsKey: process.env.FAST2SMS_API_KEY || '',

  // Real Razorpay payment gateway (optional)
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',

  showSamples: process.env.SHOW_SAMPLE_BARCODES === 'true',
  isProduction: process.env.NODE_ENV === 'production',
};

if (config.isProduction) {
  if (config.jwtSecret.startsWith('change-this') || config.adminPassword === 'admin123') {
    console.warn('⚠️  Set JWT_SECRET and ADMIN_PASSWORD in .env before going live.');
  }
}
