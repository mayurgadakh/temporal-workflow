'use client';

import { useState, useEffect } from 'react';

/**
 * Repository Analysis Frontend
 *
 * Features:
 * - Form to input GitHub repository URL
 * - Quick-select example repositories
 * - Status polling (every 2 seconds)
 * - Results display with formatted data
 */

type WorkflowStatus = 'idle' | 'submitting' | 'running' | 'completed' | 'failed';

interface AnalysisResult {
  metadata: {
    name: string;
    owner: string;
    stars: number;
    forks: number;
    primaryLanguage: string;
    description: string;
    lastUpdated: string;
  };
  codeStructure: {
    totalFiles: number;
    filesByType: Record<string, number>;
    directoryDepth: number;
    estimatedComplexity: 'low' | 'medium' | 'high';
    detectedFrameworks: string[];
  };
  insights: {
    summary: string;
    keyFeatures: string[];
    suggestedUseCase: string;
    maintainability: 'good' | 'moderate' | 'needs-improvement';
  };
  repoType: string;
  vulnerabilities?: {
    totalVulnerabilities: number;
    criticalCount: number;
    highCount: number;
    mediumCount: number;
    lowCount: number;
    riskLevel: string;
  };
}

// Example repositories (matching our mock data)
const EXAMPLE_REPOS = [
  { name: 'vercel/next.js', url: 'https://github.com/vercel/next.js' },
  { name: 'facebook/react', url: 'https://github.com/facebook/react' },
  { name: 'microsoft/typescript', url: 'https://github.com/microsoft/typescript' },
  { name: 'simple/demo-app', url: 'https://github.com/simple/demo-app' },
];

export default function Home() {
  const [repoUrl, setRepoUrl] = useState('');
  const [status, setStatus] = useState<WorkflowStatus>('idle');
  const [workflowId, setWorkflowId] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  /**
   * Submit repository for analysis
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setStatus('submitting');

    try {
      // Client-side validation: Check if URL is a GitHub URL
      try {
        const url = new URL(repoUrl);
        if (url.hostname !== 'github.com' && url.hostname !== 'www.github.com') {
          throw new Error('URL must be a GitHub repository URL (e.g., https://github.com/owner/repo)');
        }

        // Check if URL has owner/repo format
        const pathParts = url.pathname.split('/').filter(Boolean);
        if (pathParts.length < 2) {
          throw new Error('Invalid repository URL format. Expected: https://github.com/owner/repo');
        }
      } catch (urlError) {
        if (urlError instanceof TypeError) {
          throw new Error('Invalid URL format');
        }
        throw urlError;
      }

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repositoryUrl: repoUrl }),
      });

      const data = await response.json();

      if (!response.ok) {
        // Extract detailed error message
        if (data.details && Array.isArray(data.details)) {
          const errorMessages = data.details.map((d: any) => d.message).join(', ');
          throw new Error(errorMessages || data.error || 'Failed to start analysis');
        }
        throw new Error(data.message || data.error || 'Failed to start analysis');
      }

      setWorkflowId(data.workflowId);
      setStatus('running');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error occurred');
      setStatus('idle');
    }
  };

  /**
   * Poll workflow status (every 2 seconds)
   */
  useEffect(() => {
    if (status !== 'running' || !workflowId) return;

    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/status/${workflowId}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || data.error || 'Failed to fetch status');
        }

        if (data.status === 'completed') {
          if (data.result && data.result.metadata && data.result.codeStructure && data.result.insights) {
            setResult(data.result);
            setStatus('completed');
          } else {
            setError('Workflow completed but returned incomplete data');
            setStatus('failed');
          }
          clearInterval(pollInterval);
        } else if (data.status === 'failed') {
          setError(data.error || 'Workflow failed');
          setStatus('failed');
          clearInterval(pollInterval);
        }
        // Otherwise keep polling (status === 'running')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        setStatus('failed');
        clearInterval(pollInterval);
      }
    }, 2000); // Poll every 2 seconds

    return () => clearInterval(pollInterval);
  }, [status, workflowId]);

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            GitHub Repository Analyzer
          </h1>
          <p className="text-gray-600">
            Powered by Temporal workflow orchestration
          </p>
        </div>

        {/* Mock Data Notice */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <div className="flex gap-2">
            <svg className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            <div className="text-sm text-blue-800">
              <p className="font-medium mb-1">Using Mock Data</p>
              <p>
                This demo uses simulated data. The 4 example repositories below have detailed mock data.
                Any other repository will work but with auto-generated fallback data.
              </p>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="repoUrl" className="block text-sm font-medium text-gray-700 mb-2">
                GitHub Repository URL
              </label>
              <input
                type="url"
                id="repoUrl"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/owner/repo"
                className="w-full px-4 text-gray-500 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
                disabled={status === 'submitting' || status === 'running'}
              />
            </div>

            {/* Quick Select Examples */}
            <div>
              <p className="text-sm text-gray-600 mb-2">Or try an example (recommended for best results):</p>
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_REPOS.map((repo) => (
                  <button
                    key={repo.url}
                    type="button"
                    onClick={() => setRepoUrl(repo.url)}
                    className="px-3 py-1 text-black text-sm bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                    disabled={status === 'submitting' || status === 'running'}
                  >
                    {repo.name}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={status === 'submitting' || status === 'running'}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-medium py-2 px-4 rounded-md transition-colors"
            >
              {status === 'submitting' ? 'Starting...' : status === 'running' ? 'Analyzing...' : 'Analyze Repository'}
            </button>
          </form>
        </div>

        {/* Status Display */}
        {status === 'running' && workflowId && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
              <h3 className="text-lg font-semibold text-blue-900">Analysis in Progress</h3>
            </div>
            <p className="text-blue-700 text-sm mb-2">Workflow ID: {workflowId}</p>
            <p className="text-blue-600 text-sm">
              Running 5 activities: fetching metadata, analyzing code structure, generating insights, classifying type, and scanning vulnerabilities...
            </p>
            <a
              href={`http://localhost:8233/namespaces/default/workflows/${workflowId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline text-sm mt-2 inline-block"
            >
              View in Temporal Web UI →
            </a>
          </div>
        )}

        {/* Error Display */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-red-900 mb-2">Error</h3>
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {/* Results Display */}
        {status === 'completed' && result && result.metadata && result.codeStructure && result.insights && (
          <div className="bg-white rounded-lg shadow-md p-6 space-y-6">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <h2 className="text-2xl font-bold text-gray-900">Analysis Complete</h2>
            </div>

            {/* Repository Metadata */}
            <div className="border-b pb-4 text-black">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">Repository Metadata</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Name</p>
                  <p className="font-medium">{result.metadata.owner}/{result.metadata.name}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Language</p>
                  <p className="font-medium">{result.metadata.primaryLanguage}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Stars</p>
                  <p className="font-medium">{result.metadata.stars.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Forks</p>
                  <p className="font-medium">{result.metadata.forks.toLocaleString()}</p>
                </div>
              </div>
              <div className="mt-3">
                <p className="text-sm text-gray-600">Description</p>
                <p className="text-gray-800">{result.metadata.description}</p>
              </div>
            </div>

            {/* Code Structure */}
            <div className="border-b pb-4 text-black">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">Code Structure</h3>
              <div className="grid grid-cols-3 gap-4 mb-3">
                <div>
                  <p className="text-sm text-gray-600">Total Files</p>
                  <p className="font-medium">{result.codeStructure.totalFiles.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Complexity</p>
                  <p className="font-medium capitalize">{result.codeStructure.estimatedComplexity}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Directory Depth</p>
                  <p className="font-medium">{result.codeStructure.directoryDepth}</p>
                </div>
              </div>
              {result.codeStructure.detectedFrameworks && result.codeStructure.detectedFrameworks.length > 0 && (
                <div className="mb-3">
                  <p className="text-sm text-gray-600 mb-2">Detected Frameworks</p>
                  <div className="flex flex-wrap gap-2">
                    {result.codeStructure.detectedFrameworks.map((framework) => (
                      <span key={framework} className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm">
                        {framework}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {result.codeStructure.filesByType && Object.keys(result.codeStructure.filesByType).length > 0 && (
                <div>
                  <p className="text-sm text-gray-600 mb-2">File Types (Top 5)</p>
                  <div className="space-y-1">
                    {Object.entries(result.codeStructure.filesByType)
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 5)
                      .map(([ext, count]) => (
                        <div key={ext} className="flex justify-between text-sm">
                          <span className="text-gray-700">{ext}</span>
                          <span className="font-medium">{count}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>

            {/* Insights */}
            <div className="border-b pb-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">AI Insights</h3>
              <p className="text-gray-700 mb-3">{result.insights.summary}</p>
              <div className="mb-3">
                <p className="text-sm text-gray-600 mb-1">Maintainability</p>
                <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
                  result.insights.maintainability === 'good' ? 'bg-green-100 text-green-800' :
                  result.insights.maintainability === 'moderate' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  {result.insights.maintainability}
                </span>
              </div>
              {result.insights.keyFeatures && result.insights.keyFeatures.length > 0 && (
                <div className="mb-3">
                  <p className="text-sm text-gray-600 mb-2">Key Features</p>
                  <ul className="list-disc list-inside space-y-1">
                    {result.insights.keyFeatures.map((feature, i) => (
                      <li key={i} className="text-gray-700">{feature}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <p className="text-sm text-gray-600">Suggested Use Case</p>
                <p className="text-gray-700">{result.insights.suggestedUseCase}</p>
              </div>
            </div>

            {/* Repository Type */}
            <div className="border-b pb-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">Repository Type</h3>
              <span className="px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-sm font-medium capitalize">
                {result.repoType}
              </span>
            </div>

            {/* Vulnerabilities */}
            {result.vulnerabilities && (
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Security Scan</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">Total Vulnerabilities</p>
                    <p className="font-medium text-black">{result.vulnerabilities.totalVulnerabilities}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Risk Level</p>
                    <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium capitalize ${
                      result.vulnerabilities.riskLevel === 'critical' ? 'bg-red-100 text-red-800' :
                      result.vulnerabilities.riskLevel === 'high' ? 'bg-orange-100 text-orange-800' :
                      result.vulnerabilities.riskLevel === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      {result.vulnerabilities.riskLevel}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Critical</p>
                    <p className="font-medium text-red-600">{result.vulnerabilities.criticalCount}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">High</p>
                    <p className="font-medium text-orange-600">{result.vulnerabilities.highCount}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Medium</p>
                    <p className="font-medium text-yellow-600">{result.vulnerabilities.mediumCount}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Low</p>
                    <p className="font-medium text-blue-600">{result.vulnerabilities.lowCount}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Analyze Another Button */}
            <button
              onClick={() => {
                setStatus('idle');
                setResult(null);
                setWorkflowId(null);
                setRepoUrl('');
              }}
              className="w-full bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-4 rounded-md transition-colors"
            >
              Analyze Another Repository
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
