/**
 * POST /api/analyze
 *
 * Starts a new repository analysis workflow in Temporal.
 *
 * Request Body:
 * {
 *   "repositoryUrl": "https://github.com/vercel/next.js"
 * }
 *
 * Response:
 * {
 *   "workflowId": "repo-analysis-1769097089575",
 *   "status": "running",
 *   "message": "Workflow started successfully"
 * }
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getTemporalClient } from '@/temporal/client';
import { analyzeRepositoryWorkflow } from '@/temporal/workflows';

/**
 * Input validation schema
 *
 * Validates that:
 * - repositoryUrl is a valid URL
 * - repositoryUrl is a GitHub URL
 */
const AnalyzeRequestSchema = z.object({
  repositoryUrl: z
    .string()
    .url('Invalid URL format')
    .refine(
      (url) => {
        try {
          const parsed = new URL(url);
          return parsed.hostname === 'github.com' || parsed.hostname === 'www.github.com';
        } catch {
          return false;
        }
      },
      { message: 'URL must be a GitHub repository URL' }
    ),
});

type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

/**
 * POST handler
 *
 * 1. Validates request body
 * 2. Connects to Temporal
 * 3. Starts workflow
 * 4. Returns workflowId
 */
export async function POST(request: NextRequest) {
  try {
    // Parse and validate request body
    const body = await request.json();

    const validationResult = AnalyzeRequestSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          details: validationResult.error.errors.map((err) => ({
            field: err.path.join('.'),
            message: err.message,
          })),
        },
        { status: 400 }
      );
    }

    const { repositoryUrl } = validationResult.data;

    console.log('📥 Received analyze request:', { repositoryUrl });

    // Get Temporal client
    const client = await getTemporalClient();

    // Generate unique workflow ID
    const workflowId = `repo-analysis-${Date.now()}`;

    console.log('🚀 Starting workflow:', { workflowId, repositoryUrl });

    // Start workflow (don't wait for result)
    const handle = await client.workflow.start(analyzeRepositoryWorkflow, {
      workflowId,
      taskQueue: 'repository-analysis',
      args: [repositoryUrl],
    });

    console.log('✅ Workflow started successfully:', { workflowId });

    return NextResponse.json(
      {
        workflowId,
        status: 'running',
        message: 'Workflow started successfully',
        webUiUrl: `http://localhost:8233/namespaces/default/workflows/${workflowId}`,
      },
      { status: 202 } // 202 Accepted
    );
  } catch (error) {
    console.error('❌ Error starting workflow:', error);

    // Handle specific error types
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        {
          error: 'Invalid JSON',
          message: 'Request body must be valid JSON',
        },
        { status: 400 }
      );
    }

    // Handle Temporal connection errors
    if (error instanceof Error && error.message.includes('connect')) {
      return NextResponse.json(
        {
          error: 'Service unavailable',
          message: 'Could not connect to Temporal server. Is the server running?',
        },
        { status: 503 }
      );
    }

    // Generic error response
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error occurred',
      },
      { status: 500 }
    );
  }
}
