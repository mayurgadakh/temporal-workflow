/**
 * Activity: Generate Insights
 *
 * Generates AI-powered insights about the repository using mock LLM logic.
 * In production, this would call OpenAI/Anthropic APIs.
 *
 * WHY THIS IS AN ACTIVITY:
 * - Simulates non-deterministic LLM behavior
 * - In production, would make external API calls
 * - Processing time varies (token generation)
 * - Needs independent retry logic
 * - Allows swapping mock → real implementation without changing workflow
 */

import { log } from '@temporalio/activity';
import type { Insights, GenerateInsightsInput } from '../types';

/**
 * Helper function to simulate network latency and LLM processing time
 * In production, this would be replaced with actual LLM API call time
 */
async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Assess repository maintainability based on last update date
 *
 * @param lastUpdated - ISO date string of last commit
 * @returns Maintainability rating
 */
function assessMaintainability(lastUpdated: string): 'good' | 'moderate' | 'needs-improvement' {
  const lastUpdateDate = new Date(lastUpdated);
  const now = new Date();
  const daysSinceUpdate = Math.floor(
    (now.getTime() - lastUpdateDate.getTime()) / (1000 * 60 * 60 * 24)
  );

  log.info('Assessing maintainability', {
    lastUpdated,
    daysSinceUpdate,
  });

  // Maintainability thresholds
  if (daysSinceUpdate > 365) {
    // > 1 year: needs improvement
    return 'needs-improvement';
  } else if (daysSinceUpdate > 180) {
    // > 6 months: moderate
    return 'moderate';
  } else {
    // < 6 months: good
    return 'good';
  }
}

/**
 * Generate key features based on detected frameworks and complexity
 *
 * @param frameworks - List of detected frameworks
 * @param complexity - Estimated complexity level
 * @param totalFiles - Total number of files
 * @returns List of key features
 */
function generateKeyFeatures(
  frameworks: string[],
  complexity: 'low' | 'medium' | 'high',
  totalFiles: number
): string[] {
  const features: string[] = [];

  // Framework-based features
  if (frameworks.length > 0) {
    features.push(`Built with ${frameworks.join(', ')}`);
  }

  // Complexity-based features
  if (complexity === 'high') {
    features.push('Large-scale codebase with extensive functionality');
  } else if (complexity === 'medium') {
    features.push('Well-structured medium-sized project');
  } else {
    features.push('Lightweight and focused implementation');
  }

  // File count-based features
  if (totalFiles > 3000) {
    features.push('Enterprise-grade architecture');
  } else if (totalFiles > 1000) {
    features.push('Production-ready with comprehensive features');
  } else {
    features.push('Simple and maintainable structure');
  }

  return features.slice(0, 4); // Limit to 4 key features
}

/**
 * Generate suggested use case based on repository characteristics
 *
 * @param description - Repository description
 * @param frameworks - Detected frameworks
 * @param complexity - Estimated complexity
 * @returns Suggested use case
 */
function generateSuggestedUseCase(
  description: string,
  frameworks: string[],
  complexity: 'low' | 'medium' | 'high'
): string {
  // Extract key terms from description
  const lowerDesc = description.toLowerCase();

  if (lowerDesc.includes('framework')) {
    return 'Building production applications with a robust framework';
  } else if (lowerDesc.includes('library')) {
    return 'Adding functionality to existing projects as a dependency';
  } else if (lowerDesc.includes('demo') || lowerDesc.includes('example')) {
    return 'Learning and experimentation';
  } else if (complexity === 'high') {
    return 'Enterprise-level applications requiring extensive features';
  } else if (frameworks.includes('React') || frameworks.includes('Next.js')) {
    return 'Modern web application development';
  } else {
    return 'General-purpose software development';
  }
}

/**
 * Activity: Generate insights about the repository
 *
 * Uses mock LLM logic to generate summary, key features, suggested use case,
 * and maintainability assessment.
 *
 * @param input - Metadata and code structure
 * @returns Generated insights
 */
export async function generateInsights(input: GenerateInsightsInput): Promise<Insights> {
  const { metadata, codeStructure } = input;

  log.info('generateInsights activity started', {
    repo: `${metadata.owner}/${metadata.name}`,
    language: metadata.primaryLanguage,
  });

  // Simulate LLM processing time (1.8 seconds)
  // In production, this would be the actual LLM API call time
  log.info('Simulating LLM API call for insight generation...', { delay: '1800ms' });
  await sleep(1800);

  // Generate summary (mock LLM logic)
  const summary = `${metadata.name} is a ${metadata.primaryLanguage} project ${
    metadata.description
      ? `focused on ${metadata.description.slice(0, 100)}${metadata.description.length > 100 ? '...' : ''}`
      : 'with various features and functionality'
  }. The repository has ${metadata.stars.toLocaleString()} stars and demonstrates ${
    codeStructure.estimatedComplexity
  } complexity.`;

  // Generate key features
  const keyFeatures = generateKeyFeatures(
    codeStructure.detectedFrameworks,
    codeStructure.estimatedComplexity,
    codeStructure.totalFiles
  );

  // Generate suggested use case
  const suggestedUseCase = generateSuggestedUseCase(
    metadata.description,
    codeStructure.detectedFrameworks,
    codeStructure.estimatedComplexity
  );

  // Assess maintainability
  const maintainability = assessMaintainability(metadata.lastUpdated);

  const insights: Insights = {
    summary,
    keyFeatures,
    suggestedUseCase,
    maintainability,
  };

  log.info('Successfully generated insights', {
    repo: `${metadata.owner}/${metadata.name}`,
    maintainability,
    featureCount: keyFeatures.length,
  });

  return insights;
}
