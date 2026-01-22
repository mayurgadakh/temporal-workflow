# GitHub Repository Analyzer

A production-ready Temporal workflow orchestration system that analyzes GitHub repositories through a series of coordinated activities. Built with Next.js, TypeScript, and Temporal.io.

## Overview

This project demonstrates a real-world workflow orchestration system that:
- Fetches repository metadata
- Analyzes code structure and complexity
- Generates AI insights
- Classifies repository type
- Scans for security vulnerabilities

All operations are orchestrated through Temporal workflows, providing:
- **Durability**: Workflows survive service restarts
- **Reliability**: Automatic retries with exponential backoff
- **Observability**: Full execution history in Temporal Web UI
- **Scalability**: Activities can be distributed across workers

## Features

### Backend (Temporal)
- **5 Independent Activities**: Each tool call isolated as a separate activity
- **Deterministic Workflows**: Pure orchestration logic with replay safety
- **Smart Retry Policies**: Different strategies per activity type
- **Timeout Configuration**: Appropriate timeouts for each operation
- **Mock GitHub API**: Simulates real API calls with artificial delays

### Frontend (Next.js)
- **Simple Polling**: Status updates every 2 seconds
- **Real-time Status**: Live workflow progress tracking
- **Quick Examples**: One-click testing with 4 mock repositories
- **Results Display**: Formatted, readable analysis output
- **Temporal Web UI Link**: Direct link to workflow execution details

## Architecture

```
┌─────────────┐         ┌──────────────┐         ┌─────────────┐
│  Next.js    │         │   Temporal   │         │   Worker    │
│  Frontend   │────────▶│    Server    │────────▶│   Process   │
│             │         │              │         │             │
│  /analyze   │  gRPC   │  Schedules   │  Polls  │  Executes   │
│  /status    │         │  Workflows   │  Tasks  │  Activities │
└─────────────┘         └──────────────┘         └─────────────┘
```

### Why Temporal?

- **Workflow Durability**: State survives crashes and restarts
- **Deterministic Replay**: Workflow code can be replayed from history
- **Activity Isolation**: Side effects (API calls, I/O) isolated from workflow logic
- **Automatic Retries**: Built-in retry logic with exponential backoff
- **Distributed Execution**: Scale activities across multiple workers
- **Observable**: Full execution history and debugging capabilities

See [DECISIONS.md](./DECISIONS.md) for detailed architectural explanations.

## Quick Start

### Prerequisites

- Node.js 18+ (for Next.js and Temporal worker)
- Docker & Docker Compose (for Temporal server)
- pnpm (package manager)

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Start Temporal Server

```bash
pnpm docker:up
```

This starts 4 containers:
- `temporal-server` (gRPC on port 7233)
- `temporal-ui` (Web UI on port 8233)
- `temporal-postgresql` (Database for Temporal)
- `temporal-admin-tools` (CLI tools for debugging)

Verify all containers are running:
```bash
pnpm docker:status
# or
docker ps
```

You should see all 4 containers with status "Up" and "healthy" for temporal-server.

### 3. Start Temporal Worker

The worker polls Temporal for tasks and executes workflows/activities.

```bash
pnpm worker
```

You should see:
```
✅ Connected to Temporal server
✅ Worker created successfully
🚀 Worker starting...
   Waiting for workflow tasks from Temporal server...
```

Keep this terminal running.

### 4. Start Next.js Dev Server

In a new terminal:

```bash
pnpm dev
```

The frontend will be available at **http://localhost:3000**

### 5. Access the Application

- **Frontend**: http://localhost:3000
- **Temporal Web UI**: http://localhost:8233

## Usage

### Via Web Interface

1. Open http://localhost:3000
2. Enter a GitHub repository URL or click an example repository
3. Click "Analyze Repository"
4. Watch the status update in real-time (polls every 2 seconds)
5. View the full analysis results when complete
6. Click "View in Temporal Web UI" to see execution details

### Via Test Script

For testing the workflow directly (without the UI):

```bash
pnpm test:workflow
# or test a specific repo
pnpm test:workflow "facebook/react"
```

Available test repositories:
- `vercel/next.js` (default)
- `facebook/react`
- `microsoft/typescript`
- `simple/demo-app`

### Via API

**Start Analysis:**
```bash
curl -X POST http://localhost:3000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"repositoryUrl": "https://github.com/facebook/react"}'
```

Response:
```json
{
  "workflowId": "repo-analysis-1769097089575",
  "status": "running",
  "message": "Workflow started successfully",
  "webUiUrl": "http://localhost:8233/namespaces/default/workflows/..."
}
```

**Check Status:**
```bash
curl http://localhost:3000/api/status/{workflowId}
```

Response (running):
```json
{
  "workflowId": "repo-analysis-1769097089575",
  "status": "running"
}
```

Response (completed):
```json
{
  "workflowId": "repo-analysis-1769097089575",
  "status": "completed",
  "result": {
    "metadata": { ... },
    "codeStructure": { ... },
    "insights": { ... },
    "repoType": "library",
    "vulnerabilities": { ... }
  }
}
```

## Project Structure

```
conigma-task/
├── app/
│   ├── api/
│   │   ├── analyze/route.ts         # POST - Start workflow
│   │   └── status/[workflowId]/     # GET - Query workflow status
│   │       └── route.ts
│   ├── page.tsx                     # Frontend UI
│   ├── layout.tsx
│   └── globals.css
├── temporal/
│   ├── activities/                  # 5 activity implementations
│   │   ├── fetchRepoMetadata.activity.ts
│   │   ├── analyzeCodeStructure.activity.ts
│   │   ├── generateInsights.activity.ts
│   │   ├── classifyRepoType.activity.ts
│   │   └── detectVulnerabilities.activity.ts
│   ├── workflows/                   # Workflow orchestration
│   │   └── analyzeRepository.workflow.ts
│   ├── types/                       # TypeScript type definitions
│   │   └── index.ts
│   ├── shared/                      # Mock data
│   │   └── mockData.ts
│   ├── client.ts                    # Temporal client (for Next.js)
│   ├── worker.ts                    # Temporal worker process
│   └── test-workflow.ts             # Manual test script
├── docker-compose.yml               # Temporal infrastructure
├── package.json
├── tsconfig.json
├── README.md                        # This file
└── DECISIONS.md                     # Architecture decisions
```

## Mock Data

**Important**: This system uses simulated data instead of real GitHub API calls.

### Supported Repositories

The system includes 4 repositories with **detailed mock data** (recommended for demonstration):

### 1. vercel/next.js
- **Complexity**: High (4,521 files)
- **Language**: TypeScript
- **Stars**: 125,000
- **Maintainability**: needs-improvement (last updated 2024-01-20)
- **Vulnerabilities**: 1 medium-risk

### 2. facebook/react
- **Complexity**: High (1,823 files)
- **Language**: JavaScript
- **Stars**: 227,000
- **Maintainability**: needs-improvement (last updated 2024-01-19)
- **Vulnerabilities**: 6 total (1 critical, 1 high)

### 3. microsoft/typescript
- **Complexity**: High (3,200 files)
- **Language**: TypeScript
- **Stars**: 101,000
- **Maintainability**: good (last updated 2024-01-22)
- **Vulnerabilities**: None

### 4. simple/demo-app
- **Complexity**: Low (85 files)
- **Language**: JavaScript
- **Stars**: 42
- **Maintainability**: needs-improvement (last updated 2023-06-15)
- **Vulnerabilities**: None (small codebase)

### Fallback Data

**Any other GitHub repository URL will also work!** The system includes automatic fallback data generation for unknown repositories:

- Generates consistent mock data based on repository name
- Includes varying complexity, file counts, and language detection
- Provides basic analysis results

**Example fallback repositories you can try**:
- `https://github.com/your/repository` - Will generate reasonable mock data
- `https://github.com/mayurgadakh/autodocs` - Works with auto-generated data
- Any valid GitHub URL format will be accepted

**Note**: For the best demonstration with realistic, detailed mock data, use one of the 4 recommended repositories above.

## Activity Delays

Each activity includes artificial delays to simulate real API calls:

- `fetchRepoMetadata`: 1.5 seconds
- `analyzeCodeStructure`: 2.0 seconds
- `generateInsights`: 1.8 seconds
- `classifyRepoType`: 0.5 seconds
- `detectVulnerabilities`: 1.2 seconds

**Total workflow execution time**: ~7 seconds

## Scripts

```bash
# Development
pnpm dev                # Start Next.js dev server
pnpm worker             # Start Temporal worker
pnpm build              # Build for production
pnpm start              # Start production server

# Testing
pnpm test:workflow      # Run workflow test script

# Docker
pnpm docker:up          # Start Temporal server
pnpm docker:down        # Stop Temporal server
pnpm docker:logs        # View Temporal logs
pnpm docker:status      # Check container status

# Linting
pnpm lint               # Run ESLint
```

## Monitoring & Debugging

### Temporal Web UI

Access http://localhost:8233 to:
- View all workflow executions
- Inspect workflow history and event log
- See activity retry attempts
- Debug failed workflows
- Monitor system health

### Worker Logs

The worker outputs detailed logs for each activity:

```
[INFO] fetchRepoMetadata activity started { repoUrl: '...' }
[INFO] Successfully parsed GitHub URL { owner: 'facebook', repo: 'react' }
[INFO] Successfully fetched repository metadata { owner: 'facebook', repo: 'react' }
```

### API Logs

Next.js logs all API requests:

```
📥 Received analyze request: { repositoryUrl: '...' }
🚀 Starting workflow: { workflowId: '...' }
✅ Workflow started successfully
```

## Error Handling

The system handles errors at multiple levels:

### Activity Level
- **Invalid URL**: Returns non-retriable `ApplicationFailure`
- **Repository Not Found**: Returns non-retriable error
- **Network Errors**: Temporal automatically retries (up to 3 times)

### Workflow Level
- **Activity Timeout**: Cancels and fails the workflow
- **Activity Failure**: Respects retry policy, then fails workflow

### API Level
- **400 Bad Request**: Invalid input (URL validation failed)
- **404 Not Found**: Workflow ID doesn't exist
- **503 Service Unavailable**: Can't connect to Temporal server
- **500 Internal Server Error**: Unexpected errors

### Frontend Level
- Displays user-friendly error messages
- Allows retry with "Analyze Another Repository" button
- Shows link to Temporal Web UI for debugging

## Production Considerations

This is a demonstration project. For production, consider:

### Security
- [ ] Use real GitHub API with OAuth authentication
- [ ] Add rate limiting to API endpoints
- [ ] Implement user authentication
- [ ] Secure Temporal server with mTLS
- [ ] Add input sanitization and validation

### Scalability
- [ ] Deploy multiple workers for parallel execution
- [ ] Use task queue routing for specialized workers
- [ ] Implement workflow caching for repeated queries
- [ ] Add database for workflow metadata

### Reliability
- [ ] Implement circuit breakers for external APIs
- [ ] Add health check endpoints
- [ ] Set up monitoring and alerting (Prometheus, Grafana)
- [ ] Configure dead letter queues for failed workflows

### Performance
- [ ] Replace polling with webhooks or Server-Sent Events
- [ ] Cache repository analysis results
- [ ] Optimize activity execution (parallel where possible)
- [ ] Use CDN for frontend assets

## How MCP Could Integrate

This system is well-suited for MCP (Model Context Protocol) integration:

### As an MCP Server
- Expose `analyzeRepository` as an MCP tool
- Other MCP clients (like Claude Desktop) could trigger analysis
- Return structured repository insights for LLM context

### Example Integration
```typescript
// MCP Tool Definition
{
  name: "analyze_github_repo",
  description: "Analyze a GitHub repository's structure and complexity",
  inputSchema: {
    repositoryUrl: { type: "string", format: "uri" }
  }
}
```

### Benefits
- **Durability**: Long-running analysis doesn't block MCP client
- **Reliability**: Automatic retries if GitHub API fails
- **Observability**: Full execution trace in Temporal UI
- **Scalability**: Handle multiple concurrent requests

See [DECISIONS.md](./DECISIONS.md) for more details on architecture extensibility.

## Troubleshooting

### Worker not connecting to Temporal

**Error**: `Failed to connect to Temporal server`

**Solution**:
```bash
# Check if Temporal is running
docker ps | grep temporal

# Check Temporal logs
pnpm docker:logs

# Restart Temporal
pnpm docker:down
pnpm docker:up
```

### Temporal Web UI not accessible

**Error**: `ERR_CONNECTION_RESET` on http://localhost:8233

**Solution**:
```bash
# Verify temporal-ui container is running
docker ps | grep temporal-ui

# Check temporal-ui logs
docker logs temporal-ui

# Restart containers
pnpm docker:down && pnpm docker:up
```

### Workflow stuck in "running" status

**Cause**: Worker not running or not polling the correct task queue

**Solution**:
```bash
# Make sure worker is running
pnpm worker

# Check worker logs for errors

# Verify task queue matches in:
# - temporal/worker.ts (line 48)
# - temporal/workflows/*.workflow.ts
# - app/api/analyze/route.ts (line 66)
```

### Frontend not updating status

**Cause**: Polling interval too long or API errors

**Solution**:
- Check browser console for API errors
- Verify workflowId is correct
- Check Temporal Web UI to see actual workflow status
- Inspect Network tab for failed API calls

## License

This project is a take-home assignment for Conigma and is for demonstration purposes only.

## Author

Built as a demonstration of Temporal workflow orchestration with Next.js.

---

**Note**: This project uses mock data and does not make real GitHub API calls. All repository data is simulated with artificial delays to demonstrate Temporal's orchestration capabilities.
