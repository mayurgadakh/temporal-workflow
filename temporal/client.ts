/**
 * Temporal Client
 *
 * Used by Next.js API routes to:
 * - Start workflows
 * - Query workflow status
 * - Retrieve workflow results
 *
 * The client connects to the Temporal server and sends commands,
 * while the worker executes the actual workflow and activity code.
 */

import { Client, Connection } from '@temporalio/client';

let client: Client | null = null;

/**
 * Get or create Temporal client instance
 *
 * Singleton pattern to reuse the same connection across API requests.
 * Creates a new connection only if one doesn't exist.
 *
 * @returns Temporal client instance
 */
export async function getTemporalClient(): Promise<Client> {
  if (client) {
    return client;
  }

  try {
    // Create connection to Temporal server
    const connection = await Connection.connect({
      address: process.env.TEMPORAL_ADDRESS || 'localhost:7233',
    });

    // Create client instance
    client = new Client({
      connection,
      namespace: 'default', // Default namespace
    });

    console.log('✅ Temporal client connected to server');

    return client;
  } catch (error) {
    console.error('❌ Failed to connect to Temporal server:', error);
    throw new Error('Failed to connect to Temporal server. Is the server running?');
  }
}

/**
 * Close Temporal client connection
 *
 * Should be called during application shutdown.
 * In Next.js API routes, connections are typically kept alive.
 */
export async function closeTemporalClient(): Promise<void> {
  if (client) {
    await client.connection.close();
    client = null;
    console.log('👋 Temporal client connection closed');
  }
}
