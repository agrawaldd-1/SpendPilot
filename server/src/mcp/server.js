import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { env } from '../config/env.js';
import { registerMcpTools } from './registerTools.js';

export function createMcpServerForActor(actor) {
  const server = new McpServer({
    name: env.MCP_SERVER_NAME,
    version: env.MCP_SERVER_VERSION,
  });

  registerMcpTools(server, actor);
  return server;
}
