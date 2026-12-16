import dotenv from 'dotenv';

dotenv.config();

export const ENV = {
  PORT: process.env.PORT || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  API_URL: process.env.API_URL || `http://localhost:${process.env.PORT || 5000}`,
  ALLOWED_ORIGINS: (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  MONGO_URI: process.env.MONGO_URI || 'mongodb://localhost:27017/unimart',
  JWT_SECRET: process.env.JWT_SECRET || 'dev_secret_jwt_key_unimart',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',

  // Email / SMTP
  SMTP_HOST: process.env.SMTP_HOST || null,
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_USER: process.env.SMTP_USER || null,
  SMTP_PASS: process.env.SMTP_PASS || null,
  EMAIL_FROM: process.env.EMAIL_FROM || 'UniMart <noreply@unimart.lk>',

  // Auth
  VERIFICATION_CODE_EXPIRY_MINUTES: Number(process.env.VERIFICATION_CODE_EXPIRY_MINUTES) || 15,
  LOGIN_RATE_LIMIT_WINDOW_MINUTES: Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MINUTES) || 15,
  LOGIN_RATE_LIMIT_MAX: Number(process.env.LOGIN_RATE_LIMIT_MAX) || 10,

  // Google OAuth
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || 'mock-google-client-id',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || 'mock-google-client-secret',
  GOOGLE_CALLBACK_URL:
    process.env.GOOGLE_CALLBACK_URL ||
    `${process.env.API_URL || 'http://localhost:5000'}/api/auth/google/callback`,

  // Admin seed
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || 'admin@cmb.ac.lk',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'Admin@UniMart2024!',
  ADMIN_FULL_NAME: process.env.ADMIN_FULL_NAME || 'UniMart Admin',

  // Cloudinary
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || null,
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || null,
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || null,

  // PayHere hosted checkout. Sandbox is enabled unless explicitly disabled.
  PAYHERE_MERCHANT_ID: process.env.PAYHERE_MERCHANT_ID || null,
  PAYHERE_MERCHANT_SECRET: process.env.PAYHERE_MERCHANT_SECRET || null,
  PAYHERE_SANDBOX: process.env.PAYHERE_SANDBOX !== 'false',

  // Listing moderation setting (default: active)
  DEFAULT_LISTING_STATUS:
    (process.env.DEFAULT_LISTING_STATUS ??
      process.env.ADMIN_SETTING_DEFAULT_STATUS ??
      process.env.ADMIN_SETTING_LISTING_STATUS) === 'pending' ||
    (process.env.DEFAULT_LISTING_STATUS === undefined &&
      process.env.ADMIN_SETTING_DEFAULT_STATUS === undefined &&
      process.env.ADMIN_SETTING_LISTING_STATUS === undefined &&
      (process.env.ADMIN_SETTING_REQUIRE_APPROVAL === 'true' ||
        process.env.REQUIRE_LISTING_APPROVAL === 'true'))
      ? 'pending'
      : 'active',

  // Notification email digest — set to 'false' to disable emails for listing_sold / report_resolved
  NOTIFICATIONS_EMAIL_ENABLED: process.env.NOTIFICATIONS_EMAIL_ENABLED !== 'false',
};
