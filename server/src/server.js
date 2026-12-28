import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

async function start() {
  try {
    await connectDB();
    console.log('Connected to MongoDB');

    const app = createApp();
    app.listen(env.PORT, () => {
      console.log(`SpendPilot server running on port ${env.PORT}`);
      console.log(`MCP endpoint available at ${env.PUBLIC_BASE_URL}/mcp`);
    });
  } catch (err) {
    console.error('Failed to start SpendPilot server:', err?.message || err);
    process.exit(1);
  }
}

start();
