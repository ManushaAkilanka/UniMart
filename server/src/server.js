import { createServer } from 'http';
import mongoose from 'mongoose';
import app from './app.js';
import { ENV } from './config/env.js';
import { connectDB } from './config/db.js';
import { initSocket } from './services/socket.service.js';
import { expirePendingOrders } from './services/order.service.js';

const startServer = async () => {
  // Fail loudly at startup if Cloudinary credentials are missing in production
  if (ENV.NODE_ENV === 'production') {
    if (!ENV.CLOUDINARY_CLOUD_NAME || !ENV.CLOUDINARY_API_KEY || !ENV.CLOUDINARY_API_SECRET) {
      console.error('[FATAL] Missing required Cloudinary credentials in production.');
      process.exit(1);
    }
  }

  await connectDB();
  const orderExpiryTimer =
    mongoose.connection.readyState === 1
      ? setInterval(() => {
          expirePendingOrders().catch((err) => {
            console.error('[Orders] Could not release expired payment reservations:', err.message);
          });
        }, 60 * 1000)
      : null;
  orderExpiryTimer?.unref();

  // Wrap Express in a plain HTTP server so Socket.IO can share the port
  const httpServer = createServer(app);
  //this is a comment i use it to enhcnce my code readability and to make sure that i understand the code better
  // Boot Socket.IO (auth middleware runs DB queries, so must come after connectDB)
  initSocket(httpServer);

  httpServer.listen(ENV.PORT, () => {
    console.log(`[UniMart Server] Running on http://localhost:${ENV.PORT} in ${ENV.NODE_ENV} mode`);
    console.log(`[UniMart Server] Health check available at http://localhost:${ENV.PORT}/api/health`);
    console.log(`[UniMart Server] Socket.IO enabled on ws://localhost:${ENV.PORT}`);
  });

  const handleShutdown = (signal) => {
    console.log(`\n[UniMart Server] Received ${signal}. Shutting down gracefully...`);
    if (orderExpiryTimer) clearInterval(orderExpiryTimer);
    httpServer.close(() => {
      console.log('[UniMart Server] Closed HTTP server.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => handleShutdown('SIGINT'));
  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
};

startServer().catch((err) => {
  console.error('[UniMart Server] Fatal startup error:', err);
  process.exit(1);
});
