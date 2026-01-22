/**
 * Activity: Classify Repository Type
 *
 * Classifies the repository as library, application, documentation, or unknown
 * based on directory structure and file patterns.
 *
 * WHY THIS IS AN ACTIVITY:
 * - Allows for future integration with ML models
 * - Rule-based logic could be replaced with external classification service
 * - Independent retry logic
 * - Fast execution, but isolated for extensibility
 */

import { log } from '@temporalio/activity';
import type { RepoType, ClassifyRepoTypeInput } from '../types';
import { getMockRepoType } from '../shared/mockData';

/**
 * Helper function to simulate processing time
 */
async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Activity: Classify repository type
 *
 * Uses rule-based logic to determine if the repository is a library,
 * application, documentation, or unknown.
 *
 * @param input - Metadata and code structure
 * @returns Repository type classification
 */
export async function classifyRepoType(input: ClassifyRepoTypeInput): Promise<RepoType> {
  const { metadata, codeStructure } = input;

  log.info('classifyRepoType activity started', {
    repo: `${metadata.owner}/${metadata.name}`,
  });

  // Simulate processing time (0.5 seconds)
  // Fast operation since it's rule-based
  log.info('Classifying repository type...', { delay: '500ms' });
  await sleep(500);

  // For now, use mock data classification
  // In a real scenario, this would analyze the code structure
  const repoType = getMockRepoType(metadata.owner, metadata.name);

  log.info('Successfully classified repository type', {
    repo: `${metadata.owner}/${metadata.name}`,
    type: repoType,
  });

  return repoType;
}
