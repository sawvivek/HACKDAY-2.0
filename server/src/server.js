import dotenv from 'dotenv';
import app from './app.js';
import { connectDB } from './config/db.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;
const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/netragraph';

async function startServer() {
  try {
    await connectDB(MONGO_URI);
    console.log(`[MongoDB] Connected successfully to ${MONGO_URI}`);

    app.listen(PORT, () => {
      console.log(`[NetraGraph] Server listening on http://localhost:${PORT}`);
      console.log(
        `[NetraGraph] Health endpoint: http://localhost:${PORT}/api/health`
      );
    });
  } catch (err) {
    console.error('[Startup Error] Failed to initialize NetraGraph server:', err.message);
    process.exit(1);
  }
}

startServer();
