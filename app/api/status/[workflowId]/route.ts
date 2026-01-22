/**
 * GET /api/status/[workflowId]
 *
 * Queries the status of a running or completed workflow.
 *
 * Response (Running):
 * {
 *   "workflowId": "repo-analysis-1769097089575",
 *   "status": "running"
 * }
 *
 * Response (Completed):
 * {
 *   "workflowId": "repo-analysis-1769097089575",
 *   "status": "completed",
 *   "result": { ... analysis results ... }
 * }
 *
 * Response (Failed):
 * {
 *   "workflowId": "repo-analysis-1769097089575",
 *   "status": "failed",
 *   "error": "Error message"
 * }
 */

import { NextRequest, NextResponse } from 'next/server';
import { getTemporalClient } from '@/temporal/client';
import { WorkflowNotFoundError } from '@temporalio/client';

/**
 * GET handler
 *
 * 1. Extracts workflowId from URL params
 * 2. Connects to Temporal
 * 3. Queries workflow status
 * 4. Returns status and result (if completed)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workflowId: string }> }
) {
  try {
    const { workflowId } = await params;

    if (!workflowId) {
      return NextResponse.json(
        {
          error: 'Invalid request',
          message: 'workflowId is required',
        },
        { status: 400 }
      );
    }

    console.log('🔍 Querying workflow status:', { workflowId });

    // Get Temporal client
    const client = await getTemporalClient();

    // Get workflow handle
    const handle = client.workflow.getHandle(workflowId);

    // Describe workflow to get current status
    const description = await handle.describe();

    console.log('📊 Workflow description:', {
      workflowId,
      status: description.status.name,
    });

    // Check if workflow is still running
    if (description.status.name === 'RUNNING') {
      return NextResponse.json({
        workflowId,
        status: 'running',
        message: 'Workflow is still executing',
      });
    }

    // Check if workflow completed successfully
    if (description.status.name === 'COMPLETED') {
      try {
        // Fetch the workflow result
        const result = await handle.result();

        console.log('✅ Workflow completed successfully:', { workflowId });

        return NextResponse.json({
          workflowId,
          status: 'completed',
          result,
        });
      } catch (error) {
        // Handle case where result fetch fails
        console.error('❌ Error fetching workflow result:', error);

        return NextResponse.json(
          {
            error: 'Failed to fetch result',
            message: error instanceof Error ? error.message : 'Unknown error',
          },
          { status: 500 }
        );
      }
    }

    // Check if workflow failed
    if (description.status.name === 'FAILED') {
      console.error('❌ Workflow failed:', { workflowId });

      try {
        // Try to get the failure details
        await handle.result();
      } catch (error) {
        return NextResponse.json({
          workflowId,
          status: 'failed',
          error: error instanceof Error ? error.message : 'Workflow failed',
        });
      }
    }

    // Check if workflow was cancelled
    if (description.status.name === 'CANCELLED') {
      return NextResponse.json({
        workflowId,
        status: 'cancelled',
        message: 'Workflow was cancelled',
      });
    }

    // Check if workflow was terminated
    if (description.status.name === 'TERMINATED') {
      return NextResponse.json({
        workflowId,
        status: 'terminated',
        message: 'Workflow was terminated',
      });
    }

    // Handle any other status
    return NextResponse.json({
      workflowId,
      status: description.status.name.toLowerCase(),
      message: `Workflow is in ${description.status.name} state`,
    });
  } catch (error) {
    console.error('❌ Error querying workflow:', error);

    // Handle workflow not found error
    if (error instanceof WorkflowNotFoundError) {
      const resolvedParams = await params;
      return NextResponse.json(
        {
          error: 'Workflow not found',
          message: `No workflow found with ID: ${resolvedParams.workflowId}`,
        },
        { status: 404 }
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
