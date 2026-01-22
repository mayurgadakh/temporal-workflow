/**
 * Activity: Analyze Code Structure
 *
 * Analyzes repository file structure, counts files by extension,
 * detects frameworks, and estimates complexity.
 *
 * WHY THIS IS AN ACTIVITY:
 * - Makes external API calls (mock GitHub tree API)
 * - Has side effects (network I/O)
 * - Processing time varies based on repository size
 * - Needs independent retry logic
 */

import { log, ApplicationFailure } from '@temporalio/activity';
import type { CodeStructure, AnalyzeCodeStructureInput } from '../types';
import { getMockCodeStructureOrFallback } from '../shared/mockData';

/**
 * Helper function to simulate network latency
 * In production, this would be replaced with actual GitHub tree API call time
 */
async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Activity: Analyze repository code structure
 *
 * Fetches repository tree from GitHub API (mocked), analyzes file structure,
 * counts files by extension, detects frameworks, and estimates complexity.
 *
 * @param input - Owner and repo name
 * @returns Code structure analysis
 * @throws ApplicationFailure - If repository data cannot be retrieved (retriable)
 */
export async function analyzeCodeStructure(
  input: AnalyzeCodeStructureInput
): Promise<CodeStructure> {
  const { owner, repo } = input;

  log.info('analyzeCodeStructure activity started', { owner, repo });

  // Simulate network latency (2 seconds)
  // In production, this would be the actual GitHub tree API call time
  // Large repositories take longer to traverse
  log.info('Simulating GitHub tree API call and file analysis...', { delay: '2000ms' });
  await sleep(2000);

  // Fetch mock code structure (with fallback for unknown repos)
  const codeStructure = getMockCodeStructureOrFallback(owner, repo);

  log.info('Successfully analyzed code structure', {
    owner,
    repo,
    totalFiles: codeStructure.totalFiles,
    complexity: codeStructure.estimatedComplexity,
    frameworks: codeStructure.detectedFrameworks,
    fileTypes: Object.keys(codeStructure.filesByType).length,
  });

  return codeStructure;
}
