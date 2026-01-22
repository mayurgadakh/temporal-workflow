/**
 * Workflow: Analyze Repository
 *
 * Orchestrates the repository analysis process by coordinating multiple activities.
 * This workflow is DETERMINISTIC and contains NO side effects.
 *
 * ====================================================================================
 * DETERMINISM CONSTRAINTS (Critical for Temporal):
 * ====================================================================================
 *
 * ✅ SAFE in workflows:
 * - Calling activities (side effects isolated)
 * - Pure logic and conditionals
 * - Iterating over deterministic data
 * - Math operations on workflow inputs
 *
 * ❌ UNSAFE in workflows (would break replay):
 * - Date.now() or new Date() → Non-deterministic timestamps
 * - Math.random() → Different values on replay
 * - Direct API calls or file I/O → Side effects
 * - Generating UUIDs → Different IDs on replay
 * - setTimeout/setInterval → Use Temporal sleep instead
 *
 * WHY THIS MATTERS:
 * Temporal replays workflows from history during recovery. Any non-deterministic
 * operation would produce different results on replay, breaking the system.
 * All side effects MUST be in activities.
 * ====================================================================================
 */

import { proxyActivities } from '@temporalio/workflow';
import type * as activities from '../activities';
import type {
  RepoMetadata,
  CodeStructure,
  Insights,
  RepoType,
  VulnerabilityReport,
} from '../types';

/**
 * Configure activity execution options
 *
 * Each activity has specific timeout and retry settings based on its nature:
 * - External API calls (fetchRepoMetadata, analyzeCodeStructure): 3 retries, 2x backoff
 * - LLM processing (generateInsights): 2 retries, 1.5x backoff
 * - Fast operations (classifyRepoType, detectVulnerabilities): 1-2 retries
 */
const {
  fetchRepoMetadata,
  analyzeCodeStructure,
  generateInsights,
  classifyRepoType,
  detectVulnerabilities,
} = proxyActivities<typeof activities>({
  // Default settings applied to all activities
  // Individual activities can override these
  startToCloseTimeout: '60s',
  retry: {
    initialInterval: '1s',
    backoffCoefficient: 2.0,
    maximumAttempts: 3,
  },
});

/**
 * Repository Analysis Workflow
 *
 * Orchestrates 5 activities to perform comprehensive repository analysis:
 * 1. fetchRepoMetadata - Get basic repository info
 * 2. analyzeCodeStructure - Analyze file structure and detect frameworks
 * 3. generateInsights - Generate AI-powered insights (mock LLM)
 * 4. classifyRepoType - Classify as library/application/docs
 * 5. detectVulnerabilities - Scan for security issues (optional)
 *
 * @param repoUrl - GitHub repository URL
 * @returns Structured analysis result
 */
export async function analyzeRepositoryWorkflow(repoUrl: string): Promise<{
  metadata: RepoMetadata;
  codeStructure: CodeStructure;
  insights: Insights;
  repoType: RepoType;
  vulnerabilities?: VulnerabilityReport;
}> {
  // =============================================================================
  // ACTIVITY 1: Fetch Repository Metadata
  // =============================================================================
  // Timeout: 30s (GitHub API call)
  // Retries: 3 with 2x exponential backoff (1s → 2s → 4s)
  // Rationale: External API may have rate limits or network issues
  const metadata = await fetchRepoMetadata(repoUrl, {
    startToCloseTimeout: '30s',
    retry: {
      initialInterval: '1s',
      backoffCoefficient: 2.0,
      maximumAttempts: 3,
      // Exponential backoff: 1s → 2s → 4s
    },
  });

  // ✅ SAFE: Using activity result (deterministic data)
  // ❌ UNSAFE: Calling GitHub API directly from here

  // =============================================================================
  // ACTIVITY 2: Analyze Code Structure
  // =============================================================================
  // Timeout: 60s (Tree API call + file analysis)
  // Retries: 2 with 2x backoff
  // Rationale: Large repos take time to traverse, but should be stable
  const codeStructure = await analyzeCodeStructure(
    {
      owner: metadata.owner,
      repo: metadata.name,
    },
    {
      startToCloseTimeout: '60s',
      retry: {
        initialInterval: '1s',
        backoffCoefficient: 2.0,
        maximumAttempts: 2,
      },
    }
  );

  // ✅ SAFE: Pure logic on activity results
  // This is deterministic because it operates on workflow inputs/activity results
  const shouldIncludeVulnerabilities = codeStructure.totalFiles > 100;

  // =============================================================================
  // ACTIVITY 3: Generate Insights (Mock LLM)
  // =============================================================================
  // Timeout: 45s (LLM processing time)
  // Retries: 2 with 1.5x backoff
  // Rationale: Mostly deterministic mock logic, but simulates LLM variability
  const insights = await generateInsights(
    {
      metadata,
      codeStructure,
    },
    {
      startToCloseTimeout: '45s',
      retry: {
        initialInterval: '1s',
        backoffCoefficient: 1.5,
        maximumAttempts: 2,
      },
    }
  );

  // =============================================================================
  // ACTIVITY 4: Classify Repository Type
  // =============================================================================
  // Timeout: 10s (Fast rule-based classification)
  // Retries: 1 (Fail fast if logic fails)
  // Rationale: Simple logic, should succeed quickly or fail permanently
  const repoType = await classifyRepoType(
    {
      metadata,
      codeStructure,
    },
    {
      startToCloseTimeout: '10s',
      retry: {
        initialInterval: '1s',
        maximumAttempts: 1,
      },
    }
  );

  // =============================================================================
  // ACTIVITY 5 (Optional): Detect Vulnerabilities
  // =============================================================================
  // Timeout: 20s (Security scan)
  // Retries: 2 with 2x backoff
  // Rationale: Demonstrates extensibility; optional based on repo size
  // Only run for larger repositories
  let vulnerabilities: VulnerabilityReport | undefined;

  // ✅ SAFE: Conditional logic based on deterministic data
  if (shouldIncludeVulnerabilities) {
    vulnerabilities = await detectVulnerabilities(
      {
        metadata,
        codeStructure,
      },
      {
        startToCloseTimeout: '20s',
        retry: {
          initialInterval: '1s',
          backoffCoefficient: 2.0,
          maximumAttempts: 2,
        },
      }
    );
  }

  // =============================================================================
  // Return Aggregated Results
  // =============================================================================
  // ✅ SAFE: Returning deterministic data (activity results)
  // All timestamps, random values, etc. are generated inside activities
  return {
    metadata,
    codeStructure,
    insights,
    repoType,
    vulnerabilities,
  };

  // ❌ UNSAFE EXAMPLES (for educational purposes - DO NOT DO THIS):
  // const timestamp = Date.now(); // Would break replay!
  // const randomId = Math.random(); // Would differ on replay!
  // await fetch('https://api.github.com/...'); // Side effect!
  // console.log('Workflow running'); // Side effect!
}
