/**
 * Test Script: Manually trigger analyzeRepositoryWorkflow
 *
 * This script demonstrates how to:
 * 1. Connect to Temporal server
 * 2. Start a workflow
 * 3. Wait for results
 * 4. Display the output
 *
 * Usage: pnpm tsx temporal/test-workflow.ts
 */

import { Connection, Client } from '@temporalio/client';
import { analyzeRepositoryWorkflow } from './workflows';

/**
 * Available test repositories
 */
const TEST_REPOS = {
  'vercel/next.js': 'https://github.com/vercel/next.js',
  'facebook/react': 'https://github.com/facebook/react',
  'microsoft/typescript': 'https://github.com/microsoft/typescript',
  'simple/demo-app': 'https://github.com/simple/demo-app',
};

async function main() {
  // Get repository URL from command line or use default
  const repoKey = process.argv[2] || 'vercel/next.js';
  const repoUrl = TEST_REPOS[repoKey as keyof typeof TEST_REPOS] || repoKey;

  console.log('🧪 Temporal Workflow Test');
  console.log('========================');
  console.log('');
  console.log(`📦 Repository: ${repoUrl}`);
  console.log('');

  try {
    // Step 1: Connect to Temporal server
    console.log('🔌 Connecting to Temporal server at localhost:7233...');
    const connection = await Connection.connect({
      address: 'localhost:7233',
    });
    console.log('✅ Connected!');
    console.log('');

    // Step 2: Create client
    const client = new Client({
      connection,
      namespace: 'default',
    });

    // Step 3: Generate unique workflow ID
    const workflowId = `repo-analysis-${Date.now()}`;
    console.log(`🆔 Workflow ID: ${workflowId}`);
    console.log('');

    // Step 4: Start workflow
    console.log('🚀 Starting workflow...');
    console.log('   Task Queue: repository-analysis');
    console.log('   Workflow: analyzeRepositoryWorkflow');
    console.log('');

    const handle = await client.workflow.start(analyzeRepositoryWorkflow, {
      workflowId,
      taskQueue: 'repository-analysis',
      args: [repoUrl],
    });

    console.log('✅ Workflow started!');
    console.log('');
    console.log('📊 View in Temporal Web UI:');
    console.log(`   http://localhost:8233/namespaces/default/workflows/${workflowId}`);
    console.log('');
    console.log('⏳ Waiting for workflow to complete...');
    console.log('   (This will take ~6-7 seconds due to activity delays)');
    console.log('');

    // Step 5: Wait for result
    const startTime = Date.now();
    const result = await handle.result();
    const duration = Date.now() - startTime;

    // Step 6: Display results
    console.log('');
    console.log('✅ Workflow completed successfully!');
    console.log('');
    console.log('⏱️  Execution Time:', `${(duration / 1000).toFixed(2)}s`);
    console.log('');
    console.log('📋 Results:');
    console.log('═══════════════════════════════════════════════');
    console.log('');
    console.log('📦 Repository Metadata:');
    console.log(`   Name: ${result.metadata.name}`);
    console.log(`   Owner: ${result.metadata.owner}`);
    console.log(`   ⭐ Stars: ${result.metadata.stars.toLocaleString()}`);
    console.log(`   🍴 Forks: ${result.metadata.forks.toLocaleString()}`);
    console.log(`   💻 Language: ${result.metadata.primaryLanguage}`);
    console.log(`   📅 Last Updated: ${result.metadata.lastUpdated}`);
    console.log(`   📝 Description: ${result.metadata.description}`);
    console.log('');
    console.log('📂 Code Structure:');
    console.log(`   📄 Total Files: ${result.codeStructure.totalFiles.toLocaleString()}`);
    console.log(`   🔧 Complexity: ${result.codeStructure.estimatedComplexity}`);
    console.log(`   📊 Directory Depth: ${result.codeStructure.directoryDepth}`);
    console.log(`   🚀 Frameworks: ${result.codeStructure.detectedFrameworks.join(', ')}`);
    console.log('');
    console.log('   File Types:');
    Object.entries(result.codeStructure.filesByType)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .forEach(([ext, count]) => {
        console.log(`      ${ext}: ${count}`);
      });
    console.log('');
    console.log('💡 Insights:');
    console.log(`   Summary: ${result.insights.summary}`);
    console.log(`   Maintainability: ${result.insights.maintainability}`);
    console.log(`   Suggested Use: ${result.insights.suggestedUseCase}`);
    console.log('');
    console.log('   Key Features:');
    result.insights.keyFeatures.forEach((feature, i) => {
      console.log(`      ${i + 1}. ${feature}`);
    });
    console.log('');
    console.log('🏷️  Repository Type:');
    console.log(`   ${result.repoType}`);
    console.log('');

    if (result.vulnerabilities) {
      console.log('🔒 Security Scan:');
      console.log(`   Total Vulnerabilities: ${result.vulnerabilities.totalVulnerabilities}`);
      console.log(`   Risk Level: ${result.vulnerabilities.riskLevel}`);
      console.log(`   Critical: ${result.vulnerabilities.criticalCount}`);
      console.log(`   High: ${result.vulnerabilities.highCount}`);
      console.log(`   Medium: ${result.vulnerabilities.mediumCount}`);
      console.log(`   Low: ${result.vulnerabilities.lowCount}`);
      console.log('');
    }

    console.log('═══════════════════════════════════════════════');
    console.log('');
    console.log('✅ Test completed successfully!');
    console.log('');

    // Cleanup
    await connection.close();
  } catch (error) {
    console.error('');
    console.error('❌ Error:');
    console.error(error);
    console.error('');
    console.error('💡 Troubleshooting:');
    console.error('   1. Is Temporal server running? (docker ps)');
    console.error('   2. Is the worker running? (pnpm worker)');
    console.error('   3. Check Temporal Web UI: http://localhost:8233');
    process.exit(1);
  }
}

console.log('');
console.log('Available test repositories:');
console.log('  - vercel/next.js (default)');
console.log('  - facebook/react');
console.log('  - microsoft/typescript');
console.log('  - simple/demo-app');
console.log('');
console.log('Usage: pnpm tsx temporal/test-workflow.ts [repo-key]');
console.log('Example: pnpm tsx temporal/test-workflow.ts "facebook/react"');
console.log('');

main();
