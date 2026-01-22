/**
 * Mock data for GitHub repositories and file trees
 * Simulates GitHub API responses without actual API calls
 */

import type { RepoMetadata, CodeStructure } from '../types';

// ==================== Mock Repository Metadata ====================

interface MockRepoData extends RepoMetadata {
  fileCount: number;
  complexity: 'low' | 'medium' | 'high';
  type: 'library' | 'application' | 'documentation' | 'unknown';
}

export const MOCK_REPOS: Record<string, MockRepoData> = {
  'vercel/next.js': {
    name: 'next.js',
    owner: 'vercel',
    stars: 125000,
    forks: 26800,
    primaryLanguage: 'TypeScript',
    description: 'The React Framework',
    lastUpdated: '2024-01-20',
    fileCount: 4521,
    complexity: 'high',
    type: 'library',
  },
  'facebook/react': {
    name: 'react',
    owner: 'facebook',
    stars: 227000,
    forks: 46000,
    primaryLanguage: 'JavaScript',
    description: 'The library for web and native user interfaces',
    lastUpdated: '2024-01-19',
    fileCount: 1823,
    complexity: 'high',
    type: 'library',
  },
  'microsoft/typescript': {
    name: 'typescript',
    owner: 'microsoft',
    stars: 100000,
    forks: 13000,
    primaryLanguage: 'TypeScript',
    description: 'TypeScript is a superset of JavaScript that compiles to clean JavaScript output',
    lastUpdated: '2024-01-21',
    fileCount: 3200,
    complexity: 'high',
    type: 'library',
  },
  'simple/demo-app': {
    name: 'demo-app',
    owner: 'simple',
    stars: 42,
    forks: 8,
    primaryLanguage: 'JavaScript',
    description: 'A simple demo application for testing',
    lastUpdated: '2023-06-15', // Old date to trigger "needs-improvement"
    fileCount: 85,
    complexity: 'low',
    type: 'application',
  },
};

// ==================== Mock File Tree Structures ====================

interface MockFileTree {
  totalFiles: number;
  filesByType: Record<string, number>;
  directories: string[];
  directoryDepth: number;
  hasPackageJson: boolean;
  hasSrcFolder: boolean;
  hasDocsFolder: boolean;
  hasTestFolder: boolean;
  hasLibFolder: boolean;
  hasAppFolder: boolean;
  hasPagesFolder: boolean;
}

export const MOCK_FILE_TREES: Record<string, MockFileTree> = {
  'vercel/next.js': {
    totalFiles: 4521,
    filesByType: {
      '.ts': 2300,
      '.tsx': 800,
      '.js': 650,
      '.json': 450,
      '.md': 180,
      '.css': 90,
      '.yml': 51,
    },
    directories: [
      'packages/',
      'packages/next/',
      'packages/create-next-app/',
      'examples/',
      'test/',
      'docs/',
      'bench/',
    ],
    directoryDepth: 8,
    hasPackageJson: true,
    hasSrcFolder: false,
    hasDocsFolder: true,
    hasTestFolder: true,
    hasLibFolder: true,
    hasAppFolder: false,
    hasPagesFolder: false,
  },
  'facebook/react': {
    totalFiles: 1823,
    filesByType: {
      '.js': 1200,
      '.ts': 350,
      '.json': 120,
      '.md': 80,
      '.css': 40,
      '.yml': 33,
    },
    directories: [
      'packages/',
      'packages/react/',
      'packages/react-dom/',
      'packages/scheduler/',
      'fixtures/',
      'scripts/',
    ],
    directoryDepth: 6,
    hasPackageJson: true,
    hasSrcFolder: true,
    hasDocsFolder: true,
    hasTestFolder: false,
    hasLibFolder: true,
    hasAppFolder: false,
    hasPagesFolder: false,
  },
  'microsoft/typescript': {
    totalFiles: 3200,
    filesByType: {
      '.ts': 2500,
      '.js': 400,
      '.json': 180,
      '.md': 90,
      '.txt': 30,
    },
    directories: [
      'src/',
      'src/compiler/',
      'src/services/',
      'src/server/',
      'tests/',
      'lib/',
      'scripts/',
    ],
    directoryDepth: 7,
    hasPackageJson: true,
    hasSrcFolder: true,
    hasDocsFolder: false,
    hasTestFolder: true,
    hasLibFolder: true,
    hasAppFolder: false,
    hasPagesFolder: false,
  },
  'simple/demo-app': {
    totalFiles: 85,
    filesByType: {
      '.js': 45,
      '.jsx': 20,
      '.json': 3,
      '.md': 2,
      '.css': 10,
      '.env.example': 1,
      '.gitignore': 1,
    },
    directories: [
      'src/',
      'src/components/',
      'src/routes/',
      'src/controllers/',
      'public/',
      'public/images/',
    ],
    directoryDepth: 3,
    hasPackageJson: true,
    hasSrcFolder: true,
    hasDocsFolder: false,
    hasTestFolder: false,
    hasLibFolder: false,
    hasAppFolder: true,
    hasPagesFolder: false,
  },
};

// ==================== Helper Functions ====================

/**
 * Get mock repository metadata by owner/repo key
 */
export function getMockRepoMetadata(owner: string, repo: string): RepoMetadata | null {
  const key = `${owner}/${repo}`;
  const mockData = MOCK_REPOS[key];

  if (!mockData) {
    return null;
  }

  // Return only the RepoMetadata fields
  return {
    name: mockData.name,
    owner: mockData.owner,
    stars: mockData.stars,
    forks: mockData.forks,
    primaryLanguage: mockData.primaryLanguage,
    description: mockData.description,
    lastUpdated: mockData.lastUpdated,
  };
}

/**
 * Get mock code structure by owner/repo key
 */
export function getMockCodeStructure(owner: string, repo: string): CodeStructure | null {
  const key = `${owner}/${repo}`;
  const treeData = MOCK_FILE_TREES[key];
  const repoData = MOCK_REPOS[key];

  if (!treeData || !repoData) {
    return null;
  }

  // Detect frameworks based on file tree flags
  const frameworks: string[] = [];

  if (key.includes('next.js')) {
    frameworks.push('Next.js', 'React', 'TypeScript');
  } else if (key.includes('react')) {
    frameworks.push('React');
  } else if (key.includes('typescript')) {
    frameworks.push('TypeScript');
  } else if (treeData.hasPackageJson) {
    if (treeData.hasPagesFolder) frameworks.push('Next.js');
    if (repoData.primaryLanguage === 'TypeScript') frameworks.push('TypeScript');
    if (repoData.primaryLanguage === 'JavaScript') frameworks.push('Node.js');
  }

  return {
    totalFiles: treeData.totalFiles,
    filesByType: treeData.filesByType,
    directoryDepth: treeData.directoryDepth,
    estimatedComplexity: repoData.complexity,
    detectedFrameworks: frameworks,
  };
}

/**
 * Get mock repository type for classification
 */
export function getMockRepoType(owner: string, repo: string): 'library' | 'application' | 'documentation' | 'unknown' {
  const key = `${owner}/${repo}`;
  const repoData = MOCK_REPOS[key];

  return repoData?.type ?? 'unknown';
}

/**
 * Check if repository exists in mock data
 */
export function repositoryExists(owner: string, repo: string): boolean {
  const key = `${owner}/${repo}`;
  return key in MOCK_REPOS;
}

/**
 * Generate fallback mock data for unknown repositories
 * Uses a simple hash to ensure consistent data for the same repo
 */
function generateFallbackData(owner: string, repo: string): { metadata: RepoMetadata; mockData: MockRepoData } {
  // Simple hash function for consistent data
  const hash = (owner + repo).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);

  // Use hash to generate consistent but varied data
  const stars = 50 + (hash % 10000);
  const forks = Math.floor(stars / 10);
  const fileCount = 50 + (hash % 500);
  const languages = ['TypeScript', 'JavaScript', 'Python', 'Go', 'Rust', 'Java'];
  const primaryLanguage = languages[hash % languages.length];

  // Determine complexity based on file count
  const complexity: 'low' | 'medium' | 'high' =
    fileCount < 100 ? 'low' : fileCount < 300 ? 'medium' : 'high';

  const metadata: RepoMetadata = {
    name: repo,
    owner: owner,
    stars,
    forks,
    primaryLanguage,
    description: `A ${primaryLanguage} project`,
    lastUpdated: '2024-01-15',
  };

  const mockData: MockRepoData = {
    ...metadata,
    fileCount,
    complexity,
    type: 'unknown',
  };

  return { metadata, mockData };
}

/**
 * Get mock repository metadata with fallback for unknown repos
 */
export function getMockRepoMetadataOrFallback(owner: string, repo: string): RepoMetadata {
  const existing = getMockRepoMetadata(owner, repo);
  if (existing) {
    return existing;
  }

  // Generate fallback data
  const { metadata } = generateFallbackData(owner, repo);
  return metadata;
}

/**
 * Generate fallback code structure for unknown repositories
 */
function generateFallbackCodeStructure(owner: string, repo: string): CodeStructure {
  const { mockData } = generateFallbackData(owner, repo);
  const hash = (owner + repo).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);

  // Generate file type distribution
  const filesByType: Record<string, number> = {};
  const extensions = ['.js', '.ts', '.py', '.go', '.java', '.json', '.md', '.yml'];
  const totalFiles = mockData.fileCount;

  let remaining = totalFiles;
  extensions.forEach((ext, index) => {
    if (index === extensions.length - 1) {
      filesByType[ext] = remaining;
    } else {
      const count = Math.floor(remaining * ((hash + index) % 30) / 100);
      filesByType[ext] = Math.max(1, count);
      remaining -= filesByType[ext];
    }
  });

  // Detect basic frameworks
  const frameworks: string[] = [];
  if (mockData.primaryLanguage === 'TypeScript') frameworks.push('TypeScript');
  if (mockData.primaryLanguage === 'JavaScript') frameworks.push('Node.js');

  return {
    totalFiles,
    filesByType,
    directoryDepth: 3 + (hash % 5),
    estimatedComplexity: mockData.complexity,
    detectedFrameworks: frameworks,
  };
}

/**
 * Get mock code structure with fallback
 */
export function getMockCodeStructureOrFallback(owner: string, repo: string): CodeStructure {
  const existing = getMockCodeStructure(owner, repo);
  if (existing) {
    return existing;
  }

  return generateFallbackCodeStructure(owner, repo);
}
