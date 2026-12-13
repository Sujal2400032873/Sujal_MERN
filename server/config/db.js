import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let embeddedServer = null;

/**
 * Connects to MongoDB via MONGO_URI. If no local/remote MongoDB instance is
 * reachable, automatically boots a persistent embedded MongoDB instance stored
 * in server/.mongo-data so the app works out-of-the-box with zero manual setup.
 */
const connectDB = async () => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/cloudpulse';

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2000,
    });
    console.log(
      `[CloudPulse DB] Connected to MongoDB: ${conn.connection.host}/${conn.connection.name}`
    );
    return conn;
  } catch (primaryErr) {
    console.warn(
      `[CloudPulse DB] External MongoDB unavailable (${primaryErr.message}). Starting embedded MongoDB...`
    );
  }

  try {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const dbPath = path.resolve(__dirname, '../.mongo-data');
    fs.mkdirSync(dbPath, { recursive: true });

    try {
      embeddedServer = await MongoMemoryServer.create({
        instance: {
          dbPath,
          storageEngine: 'wiredTiger',
          dbName: 'cloudpulse',
        },
      });
    } catch (wiredTigerErr) {
      console.warn(
        `[CloudPulse DB] Persistent wiredTiger startup fallback (${wiredTigerErr.message}); starting clean in-memory store.`
      );
      embeddedServer = await MongoMemoryServer.create({
        instance: { dbName: 'cloudpulse' },
      });
    }

    const embeddedUri = embeddedServer.getUri('cloudpulse');
    const conn = await mongoose.connect(embeddedUri);
    console.log(`[CloudPulse DB] Embedded MongoDB active at ${embeddedUri}`);
    return conn;
  } catch (err) {
    console.error(`[CloudPulse DB] Fatal connection error: ${err.message}`);
    process.exit(1);
  }
};

/**
 * Gracefully closes Mongoose and stops any embedded MongoDB instance.
 */
const disconnectDB = async () => {
  await mongoose.connection.close();
  if (embeddedServer) {
    await embeddedServer.stop();
    embeddedServer = null;
  }
};

export default connectDB;
export { disconnectDB };
