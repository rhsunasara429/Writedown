import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: integer("created_at").notNull(),
    // Registered-account login activity (owner admin view). Guests never
    // accumulate these: they are stamped on sign-up/conversion and login.
    lastLoginAt: integer("last_login_at"),
    loginCount: integer("login_count").notNull().default(0),
    credits: integer("credits").notNull().default(0),
    creditsStarterGranted: integer("credits_starter_granted")
      .notNull()
      .default(0),
    // Guest accounts live in the same table so the existing credit engine and
    // transaction FK keep working. Authentication always filters isGuest = 0.
    isGuest: integer("is_guest").notNull().default(0),
    // HMAC of the creation IP. The raw address is never stored.
    guestIpHash: text("guest_ip_hash"),
  },
  (table) => [
    index("users_guest_ip_idx").on(table.guestIpHash, table.createdAt),
  ]
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    createdAt: integer("created_at").notNull(),
    expiresAt: integer("expires_at").notNull(),
  },
  (table) => [index("sessions_user_idx").on(table.userId)]
);

export const agents = sqliteTable(
  "agents",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    name: text("name").notNull(),
    emoji: text("emoji").notNull().default(""),
    tagline: text("tagline").notNull().default(""),
    instructions: text("instructions").notNull(),
    skills: text("skills").notNull().default("[]"),
    theme: text("theme").notNull().default("midnight"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("agents_owner_idx").on(table.ownerId)]
);

export const messages = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    agentId: text("agent_id").notNull(),
    role: text("role").notNull(),
    content: text("content").notNull(),
    artifacts: text("artifacts").notNull().default("[]"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("messages_agent_idx").on(table.agentId)]
);

export const uploads = sqliteTable(
  "uploads",
  {
    id: text("id").primaryKey(),
    agentId: text("agent_id").notNull(),
    filename: text("filename").notNull(),
    content: text("content").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("uploads_agent_idx").on(table.agentId)]
);

// ---------------------------------------------------------------------------
// AI usage measurement. These tables deliberately contain metadata only: no
// prompts, replies, upload contents, instructions, user IDs, or agent IDs.
// ---------------------------------------------------------------------------

export const aiExecutions = sqliteTable(
  "ai_executions",
  {
    id: text("id").primaryKey(),
    createdAt: integer("created_at").notNull(),
    finishedAt: integer("finished_at").notNull(),
    durationMs: integer("duration_ms").notNull(),
    source: text("source").notNull(),
    environment: text("environment").notNull(),
    batchId: text("batch_id"),
    scenarioId: text("scenario_id"),
    complexity: text("complexity"),
    repetition: integer("repetition"),
    retryOf: text("retry_of"),
    isWarmup: integer("is_warmup").notNull().default(0),
    executionKind: text("execution_kind").notNull(),
    surface: text("surface").notNull(),
    agentSkills: text("agent_skills").notNull(),
    agentInstructionsChars: integer("agent_instructions_chars"),
    messageChars: integer("message_chars"),
    historyMessages: integer("history_messages").notNull().default(0),
    historyChars: integer("history_chars").notNull().default(0),
    uploadCount: integer("upload_count").notNull().default(0),
    uploadChars: integer("upload_chars").notNull().default(0),
    steps: integer("steps").notNull().default(0),
    toolCalls: integer("tool_calls").notNull().default(0),
    toolErrors: integer("tool_errors").notNull().default(0),
    searchCalls: integer("search_calls").notNull().default(0),
    searchResults: integer("search_results").notNull().default(0),
    artifactCount: integer("artifact_count").notNull().default(0),
    replyChars: integer("reply_chars").notNull().default(0),
    replyWords: integer("reply_words").notNull().default(0),
    replySource: text("reply_source").notNull(),
    hitStepLimit: integer("hit_step_limit").notNull().default(0),
    taskSuccess: integer("task_success").notNull().default(0),
    scopeSuccess: integer("scope_success"),
    responseDelivered: integer("response_delivered").notNull().default(0),
    persistenceSuccess: integer("persistence_success"),
    errorCategory: text("error_category"),
    errorCode: text("error_code"),
    models: text("models").notNull().default("[]"),
    successfulCalls: integer("successful_calls").notNull().default(0),
    failedCalls: integer("failed_calls").notNull().default(0),
    failedAttempts: integer("failed_attempts").notNull().default(0),
    fallbackUsed: integer("fallback_used").notNull().default(0),
    callsWithUsage: integer("calls_with_usage").notNull().default(0),
    callsWithoutUsage: integer("calls_without_usage").notNull().default(0),
    callsComplete: integer("calls_complete").notNull().default(0),
    usageComplete: integer("usage_complete").notNull().default(0),
    totalPromptTokens: integer("total_prompt_tokens"),
    totalCandidatesTokens: integer("total_candidates_tokens"),
    totalTokens: integer("total_tokens"),
    totalCachedTokens: integer("total_cached_tokens"),
    totalThoughtsTokens: integer("total_thoughts_tokens"),
    cachedUsageComplete: integer("cached_usage_complete").notNull().default(0),
    thoughtsUsageComplete: integer("thoughts_usage_complete")
      .notNull()
      .default(0),
    outputShape: text("output_shape"),
    requestedScope: text("requested_scope"),
    measurementVersion: integer("measurement_version").notNull().default(1),
    appVersion: text("app_version"),
    promptVersion: text("prompt_version"),
  },
  (table) => [
    index("ai_executions_created_idx").on(table.createdAt),
    index("ai_executions_batch_idx").on(table.batchId),
    index("ai_executions_scenario_idx").on(table.scenarioId),
    index("ai_executions_kind_idx").on(table.executionKind),
    index("ai_executions_source_idx").on(table.source),
  ]
);

export const aiCalls = sqliteTable(
  "ai_calls",
  {
    id: text("id").primaryKey(),
    executionId: text("execution_id").notNull(),
    callIndex: integer("call_index").notNull(),
    callType: text("call_type").notNull(),
    model: text("model"),
    modelVersion: text("model_version"),
    success: integer("success").notNull(),
    outputValid: integer("output_valid"),
    finishReason: text("finish_reason"),
    blockReason: text("block_reason"),
    promptTokens: integer("prompt_tokens"),
    candidatesTokens: integer("candidates_tokens"),
    totalTokens: integer("total_tokens"),
    cachedTokens: integer("cached_tokens"),
    thoughtsTokens: integer("thoughts_tokens"),
    usageAvailable: integer("usage_available").notNull().default(0),
    usageComplete: integer("usage_complete").notNull().default(0),
    cachedUsageAvailable: integer("cached_usage_available")
      .notNull()
      .default(0),
    durationMs: integer("duration_ms").notNull().default(0),
    attemptCount: integer("attempt_count").notNull().default(0),
    failedAttemptCount: integer("failed_attempt_count").notNull().default(0),
    fallbackUsed: integer("fallback_used").notNull().default(0),
    responseChars: integer("response_chars"),
    errorCategory: text("error_category"),
    errorCode: text("error_code"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("ai_calls_execution_call_idx").on(
      table.executionId,
      table.callIndex
    ),
    index("ai_calls_type_idx").on(table.callType),
    index("ai_calls_model_idx").on(table.model),
  ]
);

export const aiAttempts = sqliteTable(
  "ai_attempts",
  {
    id: text("id").primaryKey(),
    executionId: text("execution_id").notNull(),
    callIndex: integer("call_index").notNull(),
    attemptIndex: integer("attempt_index").notNull(),
    model: text("model").notNull(),
    errorCategory: text("error_category").notNull(),
    httpStatus: integer("http_status"),
    durationMs: integer("duration_ms").notNull(),
    promptTokens: integer("prompt_tokens"),
    candidatesTokens: integer("candidates_tokens"),
    totalTokens: integer("total_tokens"),
    cachedTokens: integer("cached_tokens"),
    thoughtsTokens: integer("thoughts_tokens"),
    usageAvailable: integer("usage_available").notNull().default(0),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("ai_attempts_execution_call_attempt_idx").on(
      table.executionId,
      table.callIndex,
      table.attemptIndex
    ),
    index("ai_attempts_model_idx").on(table.model),
  ]
);

// ---------------------------------------------------------------------------
// Credit engine. One row per auditable credit movement per user.
// ---------------------------------------------------------------------------

export const creditTransactions = sqliteTable(
  "credit_transactions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    type: text("type").notNull(), // 'starter' | 'deduct' | 'refund'
    amount: integer("amount").notNull(), // signed: positive adds, negative deducts
    balanceAfter: integer("balance_after").notNull(),
    reason: text("reason").notNull(),
    executionId: text("execution_id"),
    agentCategory: text("agent_category"), // chat | agent_design | deck_design | report_design
    complexity: text("complexity"),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("credit_transactions_user_idx").on(table.userId),
    index("credit_transactions_execution_idx").on(table.executionId),
  ]
);
