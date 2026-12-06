import mongoose from 'mongoose';
import { config } from './config.js';

let cachedPromise = null;

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!cachedPromise) {
    mongoose.set('strictQuery', true);
    cachedPromise = mongoose
      .connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 })
      .then((m) => {
        console.log(`✅ MongoDB connected: ${m.connection.host}/${m.connection.name}`);
        return m.connection;
      })
      .catch((err) => {
        cachedPromise = null;
        console.error('❌ Could not connect to MongoDB:', err.message);
        console.error('   Is MongoDB running? Check MONGO_URI in server/.env');
        if (!process.env.VERCEL) {
          process.exit(1);
        }
        throw err;
      });
  }

  return cachedPromise;
}
