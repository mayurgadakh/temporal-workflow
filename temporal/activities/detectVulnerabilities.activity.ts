/**
 * Activity: Detect Vulnerabilities
 *
 * Performs security scanning to detect vulnerabilities in dependencies.
 * This is the 5th OPTIONAL activity that demonstrates extensibility.
 *
 * WHY THIS IS AN ACTIVITY:
 * - Would integrate with security scanning services (Snyk, GitHub Security, etc.)
 * - Has side effects (external API calls)
 * - Processing time varies based on dependency count
 * - Demonstrates how to add new capabilities to the workflow
 */

import { log } from '@temporalio/activity';
import type { VulnerabilityReport, DetectVulnerabilitiesInput } from '../types';

/**
 * Helper function to simulate security scanning time
 */
async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Generate mock vulnerability report based on repository age
 *
 * Older repositories are more likely to have vulnerabilities
 * (simplified heuristic for demonstration)
 *
 * @param lastUpdated - ISO date string of last commit
 * @param totalFiles - Total number of files
 * @returns Mock vulnerability counts
 */
function generateMockVulnerabilities(
  lastUpdated: string,
  totalFiles: number
): Pick<VulnerabilityReport, 'totalVulnerabilities' | 'criticalCount' | 'highCount' | 'mediumCount' | 'lowCount' | 'riskLevel'> {
  const lastUpdateDate = new Date(lastUpdated);
  const now = new Date();
  const daysSinceUpdate = Math.floor(
    (now.getTime() - lastUpdateDate.getTime()) / (1000 * 60 * 60 * 24)
  );

  // Heuristic: older repos have more vulnerabilities
  let criticalCount = 0;
  let highCount = 0;
  let mediumCount = 0;
  let lowCount = 0;

  if (daysSinceUpdate > 365) {
    // Very old repos might have critical vulnerabilities
    criticalCount = Math.floor(Math.random() * 2); // 0-1
    highCount = Math.floor(Math.random() * 4); // 0-3
    mediumCount = Math.floor(Math.random() * 8); // 0-7
    lowCount = Math.floor(Math.random() * 12); // 0-11
  } else if (daysSinceUpdate > 180) {
    // Moderately old repos
    highCount = Math.floor(Math.random() * 2); // 0-1
    mediumCount = Math.floor(Math.random() * 5); // 0-4
    lowCount = Math.floor(Math.random() * 8); // 0-7
  } else {
    // Recently updated repos
    mediumCount = Math.floor(Math.random() * 3); // 0-2
    lowCount = Math.floor(Math.random() * 5); // 0-4
  }

  const totalVulnerabilities = criticalCount + highCount + mediumCount + lowCount;

  // Determine risk level
  let riskLevel: 'critical' | 'high' | 'medium' | 'low' | 'none';
  if (criticalCount > 0) {
    riskLevel = 'critical';
  } else if (highCount > 0) {
    riskLevel = 'high';
  } else if (mediumCount > 0) {
    riskLevel = 'medium';
  } else if (lowCount > 0) {
    riskLevel = 'low';
  } else {
    riskLevel = 'none';
  }

  return {
    totalVulnerabilities,
    criticalCount,
    highCount,
    mediumCount,
    lowCount,
    riskLevel,
  };
}

/**
 * Activity: Detect vulnerabilities in repository
 *
 * Simulates security scanning service that checks for known vulnerabilities
 * in dependencies and code.
 *
 * @param input - Metadata and code structure
 * @returns Vulnerability report
 */
export async function detectVulnerabilities(
  input: DetectVulnerabilitiesInput
): Promise<VulnerabilityReport> {
  const { metadata, codeStructure } = input;

  log.info('detectVulnerabilities activity started', {
    repo: `${metadata.owner}/${metadata.name}`,
    language: metadata.primaryLanguage,
  });

  // Simulate security scanning time (1.2 seconds)
  // In production, this would be the actual security scan duration
  log.info('Simulating security vulnerability scan...', { delay: '1200ms' });
  await sleep(1200);

  // Generate mock vulnerability counts
  const vulnerabilities = generateMockVulnerabilities(
    metadata.lastUpdated,
    codeStructure.totalFiles
  );

  const report: VulnerabilityReport = {
    ...vulnerabilities,
    lastScanned: new Date().toISOString(),
  };

  log.info('Security scan completed', {
    repo: `${metadata.owner}/${metadata.name}`,
    totalVulnerabilities: report.totalVulnerabilities,
    riskLevel: report.riskLevel,
    critical: report.criticalCount,
    high: report.highCount,
  });

  return report;
}
