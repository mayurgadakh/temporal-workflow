/**
 * Temporal Worker
 *
 * The worker polls the Temporal server for tasks and executes workflows and activities.
 * This process should run continuously in the background.
 *
 * Architecture:
 * - Workflows: Loaded from bundled code (deterministic)
 * - Activities: Imported as regular Node.js modules (side-effectful)
 * - Task Queue: "repository-analysis" (must match client configuration)
 */

import { Worker, NativeConnection } from '@temporalio/worker';
import * as activities from './activities';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Main worker function
 *
 * Creates and runs a Temporal worker with:
 * - Workflow bundle path
 * - Activity implementations
 * - Task queue configuration
 * - Error handling and graceful shutdown
 */
async function run() {
  try {
    console.log('🔄 Connecting to Temporal server...');

    // Create connection to Temporal server
    // Default: localhost:7233 (matches docker-compose configuration)
    const connection = await NativeConnection.connect({
      address: process.env.TEMPORAL_ADDRESS || 'localhost:7233',
    });

    console.log('✅ Connected to Temporal server');

    console.log('🏗️  Creating Temporal worker...');

    // Create worker instance
    const worker = await Worker.create({
      connection,
      namespace: 'default', // Default namespace
      taskQueue: 'repository-analysis', // Must match client configuration

      // Workflow code is bundled for determinism and isolation
      // workflowsPath points to the compiled workflows directory
      workflowsPath: join(__dirname, 'workflows'),

      // Activities are imported as regular Node.js modules
      // These can have side effects (API calls, I/O, etc.)
      activities,

      // Worker configuration
      maxConcurrentActivityTaskExecutions: 10,
      maxConcurrentWorkflowTaskExecutions: 10,
    });

    console.log('✅ Worker created successfully');
    console.log('📋 Configuration:');
    console.log('   - Task Queue: repository-analysis');
    console.log('   - Namespace: default');
    console.log('   - Temporal Server: localhost:7233');
    console.log('   - Workflows: temporal/workflows');
    console.log('   - Activities: 5 registered');
    console.log('');
    console.log('🚀 Worker starting...');
    console.log('   Waiting for workflow tasks from Temporal server...');
    console.log('   Press Ctrl+C to stop');
    console.log('');

    // Run the worker until interrupted
    await worker.run();

    console.log('');
    console.log('👋 Worker stopped gracefully');
  } catch (error) {
    console.error('');
    console.error('❌ Fatal error in worker:');
    console.error(error);
    process.exit(1);
  }
}

/**
 * Graceful shutdown handling
 * Ensures worker shuts down cleanly when process is terminated
 */
process.on('SIGINT', () => {
  console.log('');
  console.log('⚠️  Received SIGINT, shutting down gracefully...');
  // Worker.run() will return when interrupted
});

process.on('SIGTERM', () => {
  console.log('');
  console.log('⚠️  Received SIGTERM, shutting down gracefully...');
  // Worker.run() will return when terminated
});

// Start the worker
run().catch((err) => {
  console.error('');
  console.error('❌ Unhandled error:');
  console.error(err);
  process.exit(1);
});
