import mongoose from 'mongoose';
import { createApp } from '../../server/app.js';
import { mongoRepository } from '../../server/models.js';

// Express owns JSON parsing and writes the HTTP response.
export const config = { api: { bodyParser: false, externalResolver: true } };
const api = createApp({ repository: mongoRepository });
let pending;

async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return;
  // Share one pool per warm instance and one in-flight connection per cold start.
  pending ??= mongoose.connect(process.env.MONGODB_URI, {
    dbName: 'kuberzo_sip',
    serverSelectionTimeoutMS: 10000,
  }).finally(() => { pending = undefined; });
  await pending;
}

export default async function handler(req, res) {
  if (req.query.path?.[0] === 'history') {
    res.setHeader('Cache-Control', 'no-store');
    if (!process.env.MONGODB_URI) {
      return res.status(503).json({ error: 'Cloud history is not configured' });
    }
    try {
      await connectDatabase();
    } catch {
      return res.status(503).json({ error: 'Cloud history is temporarily unavailable' });
    }
  }
  return api(req, res);
}
