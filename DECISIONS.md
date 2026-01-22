# Architectural Decisions

This document explains the key architectural decisions made in this project, the rationale behind them, and the trade-offs considered.

## Table of Contents

1. [Why Temporal?](#why-temporal)
2. [Workflow vs Activity Separation](#workflow-vs-activity-separation)
3. [Determinism Constraints](#determinism-constraints)
4. [Retry Strategy Design](#retry-strategy-design)
5. [Mock Data Architecture](#mock-data-architecture)
6. [API Design Choices](#api-design-choices)
7. [Frontend Polling vs WebSockets](#frontend-polling-vs-websockets)
8. [Error Handling Philosophy](#error-handling-philosophy)
9. [Production Extensibility](#production-extensibility)
10. [MCP Integration Possibilities](#mcp-integration-possibilities)

---

## Why Temporal?

### Decision
Use Temporal.io as the workflow orchestration engine instead of:
- Simple async/await with retry libraries
- Message queues (RabbitMQ, Kafka)
- Step Functions (AWS) or Durable Functions (Azure)
- Custom state machine implementation

### Rationale

**Problem being solved**: GitHub repository analysis requires orchestrating multiple external API calls that can:
- Take varying amounts of time (1-7 seconds)
- Fail intermittently (network issues, rate limits)
- Need different retry strategies
- Require long-term durability (survive server restarts)

**Why Temporal excels here**:

1. **Workflow Durability**
   - State is persisted to PostgreSQL after every event
   - Server crashes don't lose workflow progress
   - Can resume from exactly where it left off

2. **Deterministic Replay**
   - Workflow code can be replayed from history
   - Enables code deploys without losing running workflows
   - Critical for debugging and understanding execution

3. **Activity Isolation**
   - Side effects (API calls, I/O) are isolated from workflow logic
   - Activities can be retried independently
   - Easy to mock or swap implementations

4. **Built-in Observability**
   - Temporal Web UI provides full execution history
   - Every event is logged and timestamped
   - Debugging is straightforward with replay capabilities

5. **Distributed Execution**
   - Activities can run on different workers
   - Scale horizontally by adding more workers
   - Task queue routing for specialized workers

### Trade-offs

**Pros**:
- ✅ Production-grade reliability out of the box
- ✅ Rich debugging and monitoring capabilities
- ✅ Handles complex retry and timeout scenarios
- ✅ Code is cleaner (no manual state management)
- ✅ Scales naturally with workload

**Cons**:
- ❌ Additional infrastructure (Temporal server + PostgreSQL)
- ❌ Learning curve for developers unfamiliar with Temporal
- ❌ Overkill for simple, short-lived tasks
- ❌ Network latency for local development (gRPC calls)

### Alternative Considered: Simple Async/Await

```typescript
// Alternative: Without Temporal
async function analyzeRepository(url: string) {
  const metadata = await fetchRepoMetadata(url); // What if this fails?
  const codeStructure = await analyzeCodeStructure(metadata); // How to retry?
  const insights = await generateInsights(metadata, codeStructure); // How to observe?
  return { metadata, codeStructure, insights };
}
```

**Problems with this approach**:
- No automatic retries
- No durability (server restart loses progress)
- No observability (debugging requires log diving)
- No distributed execution
- Manual timeout handling
- Complex error recovery logic

**Conclusion**: Temporal provides enterprise-grade reliability with minimal code complexity. The infrastructure overhead is justified by the robustness gained.

---

## Workflow vs Activity Separation

### Decision
Split the repository analysis into:
- **1 Workflow**: `analyzeRepositoryWorkflow` (orchestration only)
- **5 Activities**: Each tool call as a separate activity

### Rationale

**Why Activities Exist**:

Each activity represents a unit of work that:
1. **Has side effects** (API calls, file I/O, database writes)
2. **Can fail** (network errors, rate limits, timeouts)
3. **Should be retryable** (idempotent operations)
4. **Needs timeout protection** (prevent indefinite hangs)

**Detailed Breakdown**:

#### Activity 1: `fetchRepoMetadata`
- **Why it's an activity**: Calls GitHub API (external I/O)
- **Timeout**: 30 seconds (API call + network latency)
- **Retry policy**: 3 attempts, 2x exponential backoff
- **Failure mode**: Non-retriable for 404 (repo doesn't exist)

#### Activity 2: `analyzeCodeStructure`
- **Why it's an activity**: Calls GitHub Tree API, processes large data
- **Timeout**: 60 seconds (large repos may have deep file trees)
- **Retry policy**: 2 attempts (less critical, fallback to partial data)
- **Failure mode**: Retriable for network errors

#### Activity 3: `generateInsights`
- **Why it's an activity**: Simulates LLM API call (expensive, slow)
- **Timeout**: 45 seconds (LLM processing can be slow)
- **Retry policy**: 2 attempts with 1.5x backoff (moderate retry)
- **Failure mode**: Retriable for transient LLM API errors

#### Activity 4: `classifyRepoType`
- **Why it's an activity**: Classification logic (could be ML model call)
- **Timeout**: 10 seconds (fast operation, fail fast)
- **Retry policy**: 1 attempt (deterministic, unlikely to fail)
- **Failure mode**: Non-retriable (classification error is terminal)

#### Activity 5: `detectVulnerabilities`
- **Why it's an activity**: Security scan (external tool/API)
- **Timeout**: 20 seconds (scan duration varies by repo size)
- **Retry policy**: Default (standard retry)
- **Failure mode**: Optional - workflow continues without it

**Why the workflow is NOT an activity**:
- Workflows orchestrate, they don't execute
- Workflows must be deterministic (no Date.now(), Math.random(), direct I/O)
- Workflows can be replayed from history
- Conditional logic based on activity results belongs in workflow

### Trade-offs

**Pros**:
- ✅ Each activity can be retried independently
- ✅ Easy to test activities in isolation
- ✅ Clear separation of concerns
- ✅ Activities can be distributed to specialized workers
- ✅ Timeout and retry policies tailored per activity

**Cons**:
- ❌ More files and boilerplate
- ❌ Slight network overhead for each activity invocation
- ❌ Could over-engineer simple operations

### Alternative Considered: Single "Analysis" Activity

```typescript
// Alternative: One big activity
async function analyzeRepositoryActivity(url: string) {
  const metadata = await fetchFromGitHub(url);
  const structure = await analyzeCode(metadata);
  const insights = await generateInsights(metadata, structure);
  return { metadata, structure, insights };
}
```

**Problems**:
- ❌ All-or-nothing retry (one failure retries everything)
- ❌ Can't have different timeout strategies
- ❌ Harder to debug which step failed
- ❌ Less flexible for future enhancements

**Conclusion**: Fine-grained activities provide better control, observability, and flexibility. The boilerplate is minimal and pays dividends in production scenarios.

---

## Determinism Constraints

### Decision
Workflow code must be **strictly deterministic**:
- ✅ Pure logic and conditionals
- ✅ Calling activities (side effects isolated)
- ✅ Processing activity results
- ❌ `Date.now()` or `new Date()`
- ❌ `Math.random()`
- ❌ Direct file I/O or network calls
- ❌ Accessing external state (database, cache)

### Rationale

**Why determinism matters**:

Temporal replays workflows from history to:
1. **Resume after crashes**: Reconstruct state without re-executing activities
2. **Code deploys**: Verify new code is compatible with running workflows
3. **Debugging**: Reproduce exact execution for investigation

**How replay works**:

```
Initial Execution:
1. Workflow starts → [Event: WorkflowStarted]
2. Calls activity A → [Event: ActivityScheduled]
3. Activity A completes → [Event: ActivityCompleted, result: X]
4. Workflow uses X → [Event: WorkflowDecision]
5. Calls activity B → [Event: ActivityScheduled]
...

Replay (after crash):
1. Read [Event: WorkflowStarted]
2. Read [Event: ActivityCompleted, result: X] ← Don't re-execute, use cached result
3. Workflow code runs with X
4. Read [Event: ActivityScheduled]
...
```

**What breaks replay**:

```typescript
// ❌ BAD: Non-deterministic workflow
export async function badWorkflow(url: string) {
  // This will return different values on replay!
  const timestamp = Date.now();

  // This will return different values on replay!
  const randomDelay = Math.random() * 1000;

  await fetchRepoMetadata(url, { timestamp }); // Results change based on timestamp
}
```

On replay:
- `Date.now()` returns a different time
- `Math.random()` returns a different number
- Activity is called with different arguments
- Replay doesn't match history → **workflow fails**

**How we enforce determinism**:

```typescript
// ✅ GOOD: Deterministic workflow
export async function analyzeRepositoryWorkflow(repoUrl: string) {
  // 1. Activity calls are deterministic (results are cached in history)
  const metadata = await fetchRepoMetadata(repoUrl);

  // 2. Pure logic on activity results is deterministic
  const shouldIncludeVulnerabilities = metadata.stars > 1000;

  // 3. Conditional logic based on deterministic data is safe
  if (shouldIncludeVulnerabilities) {
    const vulnerabilities = await detectVulnerabilities(/* ... */);
  }

  return { metadata, /* ... */ };
}
```

### Code Comments as Documentation

Every workflow file includes extensive comments explaining what's safe vs unsafe:

```typescript
/**
 * ✅ SAFE in workflows:
 * - Calling activities (proxyActivities)
 * - Pure logic and conditionals on activity results
 * - Structured data processing
 *
 * ❌ UNSAFE in workflows (would break replay):
 * - Date.now() or new Date()
 * - Math.random()
 * - Direct API calls or file I/O
 * - Reading from database or cache
 * - Accessing process.env (different on replay)
 */
```

These comments serve as:
- **Education**: Teach reviewers about Temporal constraints
- **Guardrails**: Prevent future developers from adding non-deterministic code
- **Documentation**: Explain "why" not just "what"

### Trade-offs

**Pros**:
- ✅ Workflows can be replayed safely
- ✅ Easy to debug and test (replay from history)
- ✅ Code deploys don't break running workflows
- ✅ State reconstruction is automatic

**Cons**:
- ❌ Learning curve for developers
- ❌ More restrictive programming model
- ❌ Need activities for simple operations (like getting current time)

### Alternative Considered: Non-Deterministic Workflows

Some workflow engines allow non-deterministic code but lose replay capability:

- AWS Step Functions: State machine JSON (limited logic)
- Azure Durable Functions: Can use non-deterministic code but versioning is complex
- Custom state machines: Full flexibility but manual replay logic

**Conclusion**: Temporal's determinism constraint is a feature, not a bug. It enables powerful replay capabilities that simplify debugging and state management.

---

## Retry Strategy Design

### Decision
Use **different retry policies** for different activity types based on their characteristics.

### Activity-Specific Retry Policies

#### 1. External API Calls (fetchRepoMetadata, analyzeCodeStructure)
```typescript
{
  startToCloseTimeout: '30s',
  retry: {
    initialInterval: '1s',
    maximumInterval: '10s',
    backoffCoefficient: 2.0,  // Exponential: 1s → 2s → 4s → 8s
    maximumAttempts: 3,
  }
}
```

**Rationale**:
- GitHub API can have transient failures (network, rate limits)
- Exponential backoff respects rate limits
- 3 attempts balance reliability vs latency
- After 3 failures, likely a permanent issue (404, auth error)

#### 2. LLM API Calls (generateInsights)
```typescript
{
  startToCloseTimeout: '45s',
  retry: {
    initialInterval: '2s',
    backoffCoefficient: 1.5,  // Slower growth: 2s → 3s → 4.5s
    maximumAttempts: 2,
  }
}
```

**Rationale**:
- LLM APIs are expensive (cost per request)
- Slower backoff to avoid hammering the API
- Only 2 attempts (balance cost vs reliability)
- Longer timeout (LLM processing is slower)

#### 3. Fast Deterministic Operations (classifyRepoType)
```typescript
{
  startToCloseTimeout: '10s',
  retry: {
    maximumAttempts: 1,  // Fail fast
  }
}
```

**Rationale**:
- Classification is deterministic (same input → same output)
- Fast operation (< 1 second)
- Retry unlikely to help (not a transient failure)
- Fail fast to avoid wasting time

#### 4. Optional Operations (detectVulnerabilities)
```typescript
{
  startToCloseTimeout: '20s',
  // Default retry policy (3 attempts)
}
```

**Rationale**:
- Security scan is optional (workflow succeeds without it)
- Standard retry is sufficient
- Timeout prevents indefinite hang

### Timeout Strategy

**Why different timeouts?**

- `fetchRepoMetadata`: 30s (simple API call)
- `analyzeCodeStructure`: 60s (large repos have deep file trees)
- `generateInsights`: 45s (LLM processing)
- `classifyRepoType`: 10s (fast, fail fast)
- `detectVulnerabilities`: 20s (security scan varies by repo size)

**Timeout types in Temporal**:

1. **startToCloseTimeout**: Total time for activity (including retries)
2. **scheduleToStartTimeout**: Max wait time in queue
3. **scheduleToCloseTimeout**: Total time from schedule to completion

We use `startToCloseTimeout` because:
- Activities start immediately (no queue delay expected)
- We want to limit total execution time
- Simpler configuration for this use case

### Trade-offs

**Pros**:
- ✅ Tailored retry strategies per operation type
- ✅ Balance reliability vs latency vs cost
- ✅ Fail fast for operations unlikely to recover
- ✅ Respect external API rate limits

**Cons**:
- ❌ More configuration to maintain
- ❌ Requires understanding failure modes of each operation
- ❌ May need tuning based on production metrics

### Alternative Considered: Uniform Retry Policy

```typescript
// One policy for all activities
const DEFAULT_RETRY = {
  startToCloseTimeout: '30s',
  retry: { maximumAttempts: 3 }
};
```

**Problems**:
- ❌ Wastes time retrying deterministic operations
- ❌ May not respect API rate limits (too aggressive)
- ❌ May give up too early on slow operations (LLM)
- ❌ Treats all failures the same (some are retriable, some aren't)

**Conclusion**: Activity-specific retry policies provide better control and reliability. The configuration overhead is minimal compared to the operational benefits.

---

## Mock Data Architecture

### Decision
Use **aggregate mock data** instead of mocking individual file contents:
- Mock repository metadata as a whole
- Mock file tree structure (counts, not individual files)
- 4 diverse test repositories with varying characteristics

### Implementation

```typescript
// Instead of:
// mockFiles = { "src/index.ts": "content...", "README.md": "content..." }

// We use:
export const MOCK_FILE_TREES = {
  'vercel/next.js': {
    totalFiles: 4521,
    filesByType: { '.ts': 2300, '.tsx': 800, '.js': 650 },
    directoryDepth: 8,
    // ... aggregate stats only
  }
};
```

### Rationale

**Why aggregate data?**

1. **Simplicity**: No need to generate thousands of fake files
2. **Realism**: Aggregate stats are what matter for analysis
3. **Performance**: No memory overhead for unused file contents
4. **Maintainability**: Easy to add new repos or adjust stats

**Why not mock individual files?**

- Analysis doesn't need file contents (just structure)
- Would require generating realistic code (complex)
- Memory overhead for large repos
- Doesn't add value to the demonstration

**Mock Repository Selection**:

We chose 4 repos to demonstrate different scenarios:

1. **vercel/next.js**: High complexity, needs-improvement maintainability
2. **facebook/react**: Very popular, critical vulnerabilities
3. **microsoft/typescript**: Recently updated, good maintainability
4. **simple/demo-app**: Low complexity, old (demonstrates edge cases)

This diversity ensures the system handles:
- Different complexity levels
- Different maintainability scores
- Different vulnerability profiles
- Different language ecosystems

### Artificial Delays

Each activity includes a sleep() to simulate real API latency:

```typescript
await sleep(1500); // 1.5 seconds
```

**Why add delays?**

1. **Realism**: Real APIs take time
2. **Demo Value**: Shows Temporal's progress tracking
3. **Testing Retries**: Long enough to observe retry behavior
4. **Observable**: Clear activity boundaries in Temporal Web UI

Without delays:
- Workflow completes in < 100ms
- Hard to observe activity execution in UI
- Doesn't demonstrate retry/timeout handling
- Doesn't feel like a "real" system

### Trade-offs

**Pros**:
- ✅ Simple to maintain and extend
- ✅ Realistic enough for demonstration
- ✅ Fast test execution (7 seconds total)
- ✅ Doesn't require external API keys

**Cons**:
- ❌ Not testing real GitHub API integration
- ❌ Doesn't handle GitHub API quirks (pagination, rate limits)
- ❌ Mock data can drift from reality

### Alternative Considered: Real GitHub API

```typescript
// Call actual GitHub REST API
const response = await fetch(`https://api.github.com/repos/${owner}/${repo}`);
const data = await response.json();
```

**Problems**:
- ❌ Requires GitHub API token (auth complexity)
- ❌ Subject to rate limits (5000/hr authenticated)
- ❌ Network latency varies (unreliable test timing)
- ❌ GitHub API changes can break tests
- ❌ Can't demo without internet connection

**Conclusion**: Mock data provides a controlled, reliable environment for demonstration while remaining realistic enough to showcase Temporal's capabilities.

---

## API Design Choices

### Decision
Use **REST API with simple polling** instead of WebSockets or Server-Sent Events.

### API Endpoints

```typescript
POST /api/analyze           // Start workflow
GET  /api/status/{workflowId}  // Poll for status
```

### Rationale

**Why REST?**

1. **Simplicity**: Standard HTTP, no special protocols
2. **Stateless**: Server doesn't maintain connections
3. **Cacheable**: Status responses can be cached briefly
4. **Easy to test**: curl, Postman, browser DevTools

**Why polling?**

1. **Simple to implement**: No WebSocket infrastructure
2. **Reliable**: Works through proxies, firewalls
3. **Easy to debug**: See each request in Network tab
4. **Good enough**: 2-second polling is acceptable for 7-second workflows

**Polling interval**: 2 seconds

```typescript
const pollInterval = setInterval(async () => {
  // Check status
}, 2000);
```

Why 2 seconds?
- Fast enough to feel responsive (workflow takes ~7s)
- Not too aggressive (30 requests max per workflow)
- Balances UX vs server load

### Input Validation

Using `zod` schema for request validation:

```typescript
const AnalyzeRequestSchema = z.object({
  repositoryUrl: z
    .string()
    .url('Invalid URL format')
    .refine((url) => url.includes('github.com'), {
      message: 'URL must be a GitHub repository URL'
    }),
});
```

**Why zod?**

1. **Type safety**: Infers TypeScript types from schema
2. **Validation**: Runtime checks + error messages
3. **Documentation**: Schema serves as API documentation
4. **Maintainability**: Centralized validation logic

### Error Responses

Structured error responses with appropriate HTTP status codes:

```typescript
// 400 Bad Request
{ error: 'Validation failed', details: [ ... ] }

// 404 Not Found
{ error: 'Workflow not found', message: '...' }

// 503 Service Unavailable
{ error: 'Service unavailable', message: 'Cannot connect to Temporal' }
```

**Why structured errors?**

- Frontend can display user-friendly messages
- Developers can debug easily
- Consistent error handling across endpoints

### Trade-offs

**Pros**:
- ✅ Simple to implement and maintain
- ✅ Works in all environments (no special protocols)
- ✅ Easy to test and debug
- ✅ Reliable (no connection state to manage)

**Cons**:
- ❌ Higher latency than WebSockets (polling delay)
- ❌ More HTTP requests (30 vs 1 for WebSocket)
- ❌ Not suitable for real-time requirements

### Alternative Considered: WebSockets

```typescript
// WebSocket connection
const ws = new WebSocket('/api/workflow-updates');
ws.onmessage = (event) => {
  const update = JSON.parse(event.data);
  // Update UI immediately
};
```

**Problems**:
- ❌ More complex server infrastructure (connection management)
- ❌ Harder to debug (binary protocol)
- ❌ Doesn't work through some corporate proxies
- ❌ Overkill for workflows that complete in 7 seconds

**Conclusion**: Simple polling is the right choice for this use case. The 2-second delay is acceptable given the 7-second workflow duration. For production with longer workflows, consider upgrading to Server-Sent Events or WebSockets.

---

## Frontend Polling vs WebSockets

### Decision
Use **client-side polling** with a 2-second interval.

### Implementation

```typescript
useEffect(() => {
  if (status !== 'running' || !workflowId) return;

  const pollInterval = setInterval(async () => {
    const response = await fetch(`/api/status/${workflowId}`);
    const data = await response.json();

    if (data.status === 'completed') {
      setResult(data.result);
      clearInterval(pollInterval);
    }
  }, 2000);

  return () => clearInterval(pollInterval);
}, [status, workflowId]);
```

### Rationale

**Why polling works here**:

1. **Short workflow duration**: ~7 seconds total
2. **Low request volume**: Max 3-4 polls per workflow
3. **Simple implementation**: No server-side state
4. **Reliable**: Survives page refreshes (workflowId in state)

**User experience**:

- User clicks "Analyze"
- Status updates every 2 seconds
- Results appear within 7-10 seconds
- Link to Temporal Web UI for real-time details

**Performance impact**:

- 30 users analyzing simultaneously = 30 × 4 polls = 120 req/min
- Acceptable for Next.js API routes
- Status endpoint is fast (< 50ms)

### Trade-offs

**Pros**:
- ✅ Simple React code (useEffect + setInterval)
- ✅ No WebSocket infrastructure needed
- ✅ Works in all browsers and environments
- ✅ Easy to test (no async WebSocket mocking)

**Cons**:
- ❌ Slight delay in status updates (up to 2 seconds)
- ❌ More HTTP requests than push-based approaches
- ❌ Polls even when no updates (until completion)

### Alternative Considered: Server-Sent Events (SSE)

```typescript
// Server
export async function GET(request, { params }) {
  const stream = new ReadableStream({
    start(controller) {
      const interval = setInterval(async () => {
        const status = await getWorkflowStatus(params.workflowId);
        controller.enqueue(`data: ${JSON.stringify(status)}\n\n`);
        if (status.completed) clearInterval(interval);
      }, 1000);
    }
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } });
}

// Client
const eventSource = new EventSource(`/api/status/${workflowId}`);
eventSource.onmessage = (event) => {
  const data = JSON.parse(event.data);
  setResult(data);
};
```

**Problems**:
- ❌ More complex server code (streaming response)
- ❌ Connection management (timeouts, reconnection)
- ❌ Doesn't work through some corporate proxies
- ❌ Over-engineering for 7-second workflows

**Conclusion**: Polling is the pragmatic choice. For production systems with longer workflows (minutes/hours), consider Server-Sent Events for better UX and lower request volume.

---

## Error Handling Philosophy

### Decision
Implement **layered error handling** with user-friendly messages at each level.

### Error Handling Layers

#### 1. Activity Level
```typescript
// Non-retriable errors
if (!repositoryExists(owner, repo)) {
  throw new ApplicationFailure(
    `Repository not found: ${owner}/${repo}`,
    'RepositoryNotFoundError',
    false // non-retriable
  );
}

// Retriable errors (default)
throw new Error('GitHub API rate limit exceeded');
```

**Why two types?**

- **Non-retriable**: Permanent failures (404, invalid input)
- **Retriable**: Transient failures (network, rate limits)

Temporal automatically retries retriable errors based on the retry policy.

#### 2. Workflow Level
```typescript
// Workflows don't catch activity errors
// Let them propagate → marked as "Failed" in Temporal
```

**Why not catch?**

- Temporal provides better error context (which activity failed, when, why)
- Catching loses error details in Temporal Web UI
- Activity retries are automatic (no need to handle in workflow)

#### 3. API Level
```typescript
try {
  await client.workflow.start(/* ... */);
} catch (error) {
  if (error.message.includes('connect')) {
    return NextResponse.json(
      { error: 'Service unavailable', message: 'Cannot connect to Temporal' },
      { status: 503 }
    );
  }
  // ... other specific error cases
}
```

**Why specific error codes?**

- 400: Client error (bad input)
- 404: Resource not found
- 503: Service unavailable (Temporal down)
- 500: Unexpected errors

Frontend can handle each differently.

#### 4. Frontend Level
```typescript
{error && (
  <div className="bg-red-50 border border-red-200 rounded-lg p-6">
    <h3 className="text-lg font-semibold text-red-900">Error</h3>
    <p className="text-red-700">{error}</p>
  </div>
)}
```

**User-friendly messages**:
- "Repository not found" (not "404 error")
- "Service temporarily unavailable" (not "ECONNREFUSED")
- Link to Temporal Web UI for debugging

### Error Recovery

Users can:
1. Click "Analyze Another Repository" to retry
2. Click "View in Temporal Web UI" to see details
3. Check browser console for technical details

### Trade-offs

**Pros**:
- ✅ Clear error messages at each layer
- ✅ Easy to debug (errors flow up with context)
- ✅ User-friendly frontend messages
- ✅ Temporal UI provides detailed error history

**Cons**:
- ❌ More error handling code
- ❌ Need to anticipate failure modes
- ❌ Some errors may not have perfect messages

### Alternative Considered: Generic Error Handling

```typescript
try {
  // ... all logic
} catch (error) {
  return { error: 'Something went wrong' };
}
```

**Problems**:
- ❌ No context for debugging
- ❌ Poor user experience
- ❌ Hard to differentiate transient vs permanent failures

**Conclusion**: Layered error handling with specific messages provides better UX and debuggability. The extra code is worth the improved experience.

---

## Production Extensibility

### Decision
Design the system to be **easily extensible** for production scenarios.

### Extension Points

#### 1. Adding New Activities

To add a new analysis step (e.g., "detectLicenses"):

```typescript
// 1. Create activity
export async function detectLicenses(input: { owner: string; repo: string }) {
  // Implementation
}

// 2. Add to workflow
const licenses = await detectLicenses({ owner, repo }, {
  startToCloseTimeout: '15s',
  retry: { maximumAttempts: 2 }
});

// 3. Register in worker (automatic with * import)
import * as activities from './activities';
```

**Why it's easy**:
- Activities are independent (no coupling)
- Type system enforces correct inputs/outputs
- Worker automatically picks up new activities
- Workflow code is straightforward

#### 2. Switching to Real GitHub API

Replace mock data with real API calls:

```typescript
// Instead of:
const mockData = getMockRepoMetadata(owner, repo);

// Use:
const response = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
  headers: { Authorization: `token ${process.env.GITHUB_TOKEN}` }
});
const data = await response.json();
```

**What needs to change**:
- Add GitHub token to environment variables
- Replace mock data lookups with API calls
- Add rate limit handling (Temporal retries help!)
- Update timeout values (real API is slower)

**What stays the same**:
- Workflow orchestration logic
- API endpoints (same interface)
- Frontend (same polling mechanism)
- Error handling structure

#### 3. Horizontal Scaling

To handle more load:

```bash
# Start multiple workers
worker1> pnpm worker
worker2> pnpm worker
worker3> pnpm worker
```

**How it works**:
- All workers poll the same task queue
- Temporal distributes tasks automatically
- No coordination needed between workers
- Activities can run on any worker

**Advanced**: Task queue routing

```typescript
// Specialized workers for different tasks
const heavyWorker = await Worker.create({
  taskQueue: 'heavy-analysis',  // Large repos
  maxConcurrentActivityTaskExecutions: 2,  // Limit concurrency
});

const lightWorker = await Worker.create({
  taskQueue: 'light-analysis',  // Small repos
  maxConcurrentActivityTaskExecutions: 20,  // High throughput
});
```

#### 4. Result Caching

Add caching to avoid re-analyzing recently updated repos:

```typescript
// Check cache first
const cached = await redis.get(`repo:${owner}/${repo}`);
if (cached && isFresh(cached.timestamp)) {
  return cached.result;
}

// Otherwise start workflow
const workflowId = await client.workflow.start(/* ... */);
```

**Where to cache**:
- Redis (fast, distributed)
- Database (persistent, queryable)
- Memory (simple, ephemeral)

**Cache invalidation**:
- TTL based on repo update frequency
- Webhook from GitHub on push events
- Manual refresh button in UI

#### 5. Authentication & Authorization

Add user authentication:

```typescript
// API route
const session = await getSession(request);
if (!session) {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}

// Pass user context to workflow
const handle = await client.workflow.start(analyzeRepositoryWorkflow, {
  args: [repoUrl, session.userId],  // Track who started the workflow
});
```

**Benefits**:
- Track workflow ownership
- Implement rate limiting per user
- Audit trail in Temporal Web UI

### Trade-offs

**Pros**:
- ✅ Easy to extend without major refactoring
- ✅ Clear patterns for common enhancements
- ✅ Temporal handles scaling and distribution
- ✅ Type system guides correct usage

**Cons**:
- ❌ Some extensions require infrastructure changes (Redis, Auth)
- ❌ May need to refactor if requirements change drastically

**Conclusion**: The architecture is designed with extension points in mind. Common production needs (real API, scaling, caching, auth) can be added incrementally without rewriting core logic.

---

## MCP Integration Possibilities

### Decision
Design the system to be **MCP-compatible** for future AI agent integration.

### What is MCP?

**Model Context Protocol (MCP)** is Anthropic's protocol for AI agents to interact with external tools and data sources.

**How it works**:
1. MCP Server exposes tools with typed inputs/outputs
2. MCP Client (Claude Desktop, etc.) discovers available tools
3. AI agent decides when to use tools based on user context
4. Tools return structured data that informs AI responses

### How This System Could Integrate

#### As an MCP Server

Expose `analyzeRepository` as an MCP tool:

```typescript
// MCP Tool Definition
{
  name: "analyze_github_repo",
  description: "Analyze a GitHub repository's structure, complexity, and security",
  inputSchema: {
    type: "object",
    properties: {
      repositoryUrl: { type: "string", format: "uri", description: "GitHub repo URL" }
    },
    required: ["repositoryUrl"]
  },
  outputSchema: {
    type: "object",
    properties: {
      metadata: { ... },
      codeStructure: { ... },
      insights: { ... },
      repoType: { ... },
      vulnerabilities: { ... }
    }
  }
}
```

**Implementation**:

```typescript
// mcp-server.ts
import { MCPServer } from '@anthropic/mcp-sdk';
import { getTemporalClient } from './temporal/client';

const mcpServer = new MCPServer({
  name: "github-analyzer",
  version: "1.0.0",
  tools: [
    {
      name: "analyze_github_repo",
      description: "Analyze a GitHub repository",
      inputSchema: { /* ... */ },
      execute: async ({ repositoryUrl }) => {
        // Start Temporal workflow
        const client = await getTemporalClient();
        const handle = await client.workflow.start(analyzeRepositoryWorkflow, {
          args: [repositoryUrl],
          taskQueue: 'repository-analysis',
        });

        // Wait for result (or return workflowId for async)
        const result = await handle.result();
        return result;
      }
    }
  ]
});
```

**Why Temporal is Perfect for MCP**:

1. **Durability**: Long-running analysis doesn't block MCP client
2. **Reliability**: Automatic retries if GitHub API fails
3. **Observability**: Full execution trace in Temporal UI
4. **Scalability**: Handle multiple concurrent MCP requests

#### Example User Flow

**User**: "Analyze the Next.js repository and summarize its architecture"

**Claude** (via MCP):
1. Recognizes need for repository analysis
2. Calls `analyze_github_repo` tool with `https://github.com/vercel/next.js`
3. Receives structured analysis results
4. Summarizes for user: "Next.js is a high-complexity TypeScript framework with 4,521 files..."

### Benefits Over Direct API Calls

**Without Temporal** (direct GitHub API in MCP tool):
- ❌ Tool blocks for entire analysis duration
- ❌ No retry logic (tool fails on transient errors)
- ❌ No observability (debugging is hard)
- ❌ Limited concurrency (one analysis at a time)

**With Temporal** (this system):
- ✅ Tool returns immediately (workflow runs async)
- ✅ Automatic retries on failures
- ✅ Full execution history in Temporal Web UI
- ✅ Scale to many concurrent requests

### Async MCP Tool Pattern

For long-running workflows, return workflowId immediately:

```typescript
{
  name: "start_repo_analysis",
  execute: async ({ repositoryUrl }) => {
    const workflowId = `repo-analysis-${Date.now()}`;
    await client.workflow.start(/* ... */, { workflowId });
    return { workflowId, status: 'running' };
  }
},
{
  name: "get_repo_analysis",
  execute: async ({ workflowId }) => {
    const handle = client.workflow.getHandle(workflowId);
    const description = await handle.describe();
    if (description.status.name === 'COMPLETED') {
      return await handle.result();
    }
    return { status: 'running' };
  }
}
```

**User**: "Analyze the React repository"
**Claude**: "I've started the analysis. Let me check the results..."
(polls until complete)
**Claude**: "Analysis complete! React is a high-complexity library..."

### Trade-offs

**Pros**:
- ✅ Temporal provides enterprise-grade reliability for MCP tools
- ✅ AI agents can trigger long-running workflows
- ✅ Structured outputs perfect for LLM context
- ✅ Observable and debuggable

**Cons**:
- ❌ Async pattern requires polling or webhooks
- ❌ MCP server adds another deployment component
- ❌ Need to handle workflow lifecycle (timeout, cancellation)

**Conclusion**: This system is well-architected for MCP integration. Temporal's durability and observability make it ideal for AI agent tool calls that may run for seconds or minutes.

---

## Summary of Key Decisions

1. **Temporal**: Production-grade reliability for workflow orchestration
2. **Activity Isolation**: Each tool call as a separate, retryable activity
3. **Determinism**: Workflows are replay-safe with extensive documentation
4. **Retry Strategies**: Tailored policies per activity type
5. **Mock Data**: Aggregate stats for realistic demonstration
6. **REST + Polling**: Simple, reliable API design
7. **Error Handling**: Layered approach with user-friendly messages
8. **Extensibility**: Clear patterns for production enhancements
9. **MCP Ready**: Architecture supports future AI agent integration

These decisions prioritize:
- **Reliability** over simplicity (Temporal infrastructure)
- **Observability** over performance (detailed logging, Temporal UI)
- **Maintainability** over brevity (extensive comments, structured errors)
- **Extensibility** over optimization (clear extension points)

The result is a demonstration system that showcases production-minded thinking while remaining practical for a take-home assignment.
