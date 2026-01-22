/**
 * Shared TypeScript type definitions for the Repository Analysis workflow
 */

// ==================== Repository Metadata ====================

export interface RepoMetadata {
  name: string;
  owner: string;
  stars: number;
  forks: number;
  primaryLanguage: string;
  lastUpdated: string; // ISO date string
  description: string;
}

// ==================== Code Structure Analysis ====================

export interface CodeStructure {
  totalFiles: number;
  filesByType: Record<string, number>; // e.g., { ".ts": 120, ".js": 45 }
  directoryDepth: number;
  estimatedComplexity: 'low' | 'medium' | 'high';
  detectedFrameworks: string[]; // e.g., ["Next.js", "React", "TypeScript"]
}

// ==================== Insights ====================

export interface Insights {
  summary: string; // 2-3 sentence description
  keyFeatures: string[];
  suggestedUseCase: string;
  maintainability: 'good' | 'moderate' | 'needs-improvement';
}

// ==================== Vulnerabilities (5th activity - optional) ====================

export interface VulnerabilityReport {
  totalVulnerabilities: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  lastScanned: string; // ISO date string
  riskLevel: 'critical' | 'high' | 'medium' | 'low' | 'none';
}

// ==================== Repository Type Classification ====================

export type RepoType = 'library' | 'application' | 'documentation' | 'unknown';

// ==================== Final Workflow Result ====================

export interface RepositoryAnalysisResult {
  workflowId: string;
  status: 'running' | 'completed' | 'failed';
  result?: {
    metadata: RepoMetadata;
    codeStructure: CodeStructure;
    insights: Insights;
    repoType: RepoType;
    vulnerabilities?: VulnerabilityReport; // Optional 5th activity
  };
  error?: string;
  executionTime: number; // milliseconds
}

// ==================== Activity Input Types ====================

export interface AnalyzeCodeStructureInput {
  owner: string;
  repo: string;
}

export interface GenerateInsightsInput {
  metadata: RepoMetadata;
  codeStructure: CodeStructure;
}

export interface ClassifyRepoTypeInput {
  metadata: RepoMetadata;
  codeStructure: CodeStructure;
}

export interface DetectVulnerabilitiesInput {
  metadata: RepoMetadata;
  codeStructure: CodeStructure;
}

// ==================== Error Types ====================

/**
 * Custom error for repository not found (404)
 * Non-retriable - repository doesn't exist
 */
export class RepositoryNotFoundError extends Error {
  constructor(repoUrl: string) {
    super(`Repository not found: ${repoUrl}`);
    this.name = 'RepositoryNotFoundError';
  }
}

/**
 * Custom error for rate limiting from GitHub API
 * Retriable - should retry with exponential backoff
 */
export class RateLimitError extends Error {
  constructor(message: string = 'GitHub API rate limit exceeded') {
    super(message);
    this.name = 'RateLimitError';
  }
}

/**
 * Custom error for invalid GitHub URL format
 * Non-retriable - user input error
 */
export class InvalidGitHubUrlError extends Error {
  constructor(url: string) {
    super(`Invalid GitHub URL format: ${url}`);
    this.name = 'InvalidGitHubUrlError';
  }
}

/**
 * Custom error for network-related failures
 * Retriable - temporary network issues
 */
export class NetworkError extends Error {
  constructor(message: string) {
    super(`Network error: ${message}`);
    this.name = 'NetworkError';
  }
}
