/**
 * Activity: Fetch Repository Metadata
 *
 * Fetches basic repository information from GitHub API (mocked).
 * This activity is side-effectful and handles external data fetching.
 *
 * WHY THIS IS AN ACTIVITY:
 * - Makes external API calls (mock GitHub API)
 * - Has side effects (network I/O)
 * - Non-deterministic (could fail due to network, rate limits, etc.)
 * - Needs independent retry logic
 */

import { log, ApplicationFailure } from '@temporalio/activity';
import type { RepoMetadata } from '../types';
import { getMockRepoMetadataOrFallback, repositoryExists } from '../shared/mockData';

/**
 * Helper function to simulate network latency
 * In production, this would be replaced with actual API call time
 */
async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parse GitHub URL to extract owner and repo name
 *
 * Supported formats:
 * - https://github.com/owner/repo
 * - http://github.com/owner/repo
 * - github.com/owner/repo
 * - owner/repo
 */
export function parseGitHubUrl(repoUrl: string): { owner: string; repo: string } {
  log.info('Parsing GitHub URL', { repoUrl });

  // Remove protocol and domain if present
  let path = repoUrl
    .replace(/^https?:\/\//, '')
    .replace(/^github\.com\//, '')
    .replace(/\.git$/, '') // Remove .git suffix if present
    .trim();

  // Split by / to get owner and repo
  const parts = path.split('/').filter(Boolean);

  if (parts.length < 2) {
    log.error('Invalid GitHub URL format - missing owner or repo', { repoUrl, parts });
    throw new ApplicationFailure(
      `Invalid GitHub URL format: ${repoUrl}. Expected format: owner/repo or https://github.com/owner/repo`,
      'InvalidGitHubUrlError',
      false // non-retriable - user input error
    );
  }

  const [owner, repo] = parts;

  log.info('Successfully parsed GitHub URL', { owner, repo });

  return { owner, repo };
}

/**
 * Activity: Fetch repository metadata
 *
 * @param repoUrl - GitHub repository URL
 * @returns Repository metadata
 * @throws InvalidGitHubUrlError - If URL format is invalid (non-retriable)
 * @throws RepositoryNotFoundError - If repository doesn't exist (non-retriable)
 */
export async function fetchRepoMetadata(repoUrl: string): Promise<RepoMetadata> {
  log.info('fetchRepoMetadata activity started', { repoUrl });

  // Parse the GitHub URL
  const { owner, repo } = parseGitHubUrl(repoUrl);

  // Simulate network latency (1.5 seconds)
  // In production, this would be the actual GitHub API call time
  log.info('Simulating GitHub API call...', { delay: '1500ms' });
  await sleep(1500);

  // Check if repository exists in mock data
  const isKnownRepo = repositoryExists(owner, repo);

  if (!isKnownRepo) {
    log.warn('Repository not found in predefined mock data, using fallback data', { owner, repo });
  }

  // Fetch mock metadata (with fallback for unknown repos)
  const metadata = getMockRepoMetadataOrFallback(owner, repo);

  log.info('Successfully fetched repository metadata', {
    owner,
    repo,
    stars: metadata.stars,
    language: metadata.primaryLanguage,
    usedFallback: !isKnownRepo,
  });

  return metadata;
}
