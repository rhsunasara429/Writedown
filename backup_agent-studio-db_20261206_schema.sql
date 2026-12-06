PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE IF NOT EXISTS "d1_migrations"(
		id         INTEGER PRIMARY KEY AUTOINCREMENT,
		name       TEXT UNIQUE,
		applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE `agents` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`name` text NOT NULL,
	`emoji` text DEFAULT '' NOT NULL,
	`tagline` text DEFAULT '' NOT NULL,
	`instructions` text NOT NULL,
	`skills` text DEFAULT '[]' NOT NULL,
	`theme` text DEFAULT 'midnight' NOT NULL,
	`created_at` integer NOT NULL
);
CREATE TABLE `messages` (
	`id` text PRIMARY KEY NOT NULL,
	`agent_id` text NOT NULL,
	`role` text NOT NULL,
	`content` text NOT NULL,
	`artifacts` text DEFAULT '[]' NOT NULL,
	`created_at` integer NOT NULL
);
CREATE TABLE `uploads` (
	`id` text PRIMARY KEY NOT NULL,
	`agent_id` text NOT NULL,
	`filename` text NOT NULL,
	`content` text NOT NULL,
	`created_at` integer NOT NULL
);
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`password_hash` text NOT NULL,
	`created_at` integer NOT NULL
, `credits` integer DEFAULT 0 NOT NULL, `credits_starter_granted` integer DEFAULT 0 NOT NULL, `is_guest` integer DEFAULT 0 NOT NULL, `guest_ip_hash` text);
CREATE TABLE `ai_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`execution_id` text NOT NULL,
	`call_index` integer NOT NULL,
	`attempt_index` integer NOT NULL,
	`model` text NOT NULL,
	`error_category` text NOT NULL,
	`http_status` integer,
	`duration_ms` integer NOT NULL,
	`prompt_tokens` integer,
	`candidates_tokens` integer,
	`total_tokens` integer,
	`cached_tokens` integer,
	`thoughts_tokens` integer,
	`usage_available` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
CREATE TABLE `ai_calls` (
	`id` text PRIMARY KEY NOT NULL,
	`execution_id` text NOT NULL,
	`call_index` integer NOT NULL,
	`call_type` text NOT NULL,
	`model` text,
	`model_version` text,
	`success` integer NOT NULL,
	`output_valid` integer,
	`finish_reason` text,
	`block_reason` text,
	`prompt_tokens` integer,
	`candidates_tokens` integer,
	`total_tokens` integer,
	`cached_tokens` integer,
	`thoughts_tokens` integer,
	`usage_available` integer DEFAULT 0 NOT NULL,
	`usage_complete` integer DEFAULT 0 NOT NULL,
	`cached_usage_available` integer DEFAULT 0 NOT NULL,
	`duration_ms` integer DEFAULT 0 NOT NULL,
	`attempt_count` integer DEFAULT 0 NOT NULL,
	`failed_attempt_count` integer DEFAULT 0 NOT NULL,
	`fallback_used` integer DEFAULT 0 NOT NULL,
	`response_chars` integer,
	`error_category` text,
	`error_code` text,
	`created_at` integer NOT NULL
);
CREATE TABLE `ai_executions` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`finished_at` integer NOT NULL,
	`duration_ms` integer NOT NULL,
	`source` text NOT NULL,
	`environment` text NOT NULL,
	`batch_id` text,
	`scenario_id` text,
	`complexity` text,
	`repetition` integer,
	`retry_of` text,
	`is_warmup` integer DEFAULT 0 NOT NULL,
	`execution_kind` text NOT NULL,
	`surface` text NOT NULL,
	`agent_skills` text NOT NULL,
	`agent_instructions_chars` integer,
	`message_chars` integer,
	`history_messages` integer DEFAULT 0 NOT NULL,
	`history_chars` integer DEFAULT 0 NOT NULL,
	`upload_count` integer DEFAULT 0 NOT NULL,
	`upload_chars` integer DEFAULT 0 NOT NULL,
	`steps` integer DEFAULT 0 NOT NULL,
	`tool_calls` integer DEFAULT 0 NOT NULL,
	`tool_errors` integer DEFAULT 0 NOT NULL,
	`search_calls` integer DEFAULT 0 NOT NULL,
	`search_results` integer DEFAULT 0 NOT NULL,
	`artifact_count` integer DEFAULT 0 NOT NULL,
	`reply_chars` integer DEFAULT 0 NOT NULL,
	`reply_words` integer DEFAULT 0 NOT NULL,
	`reply_source` text NOT NULL,
	`hit_step_limit` integer DEFAULT 0 NOT NULL,
	`task_success` integer DEFAULT 0 NOT NULL,
	`scope_success` integer,
	`response_delivered` integer DEFAULT 0 NOT NULL,
	`persistence_success` integer,
	`error_category` text,
	`error_code` text,
	`models` text DEFAULT '[]' NOT NULL,
	`successful_calls` integer DEFAULT 0 NOT NULL,
	`failed_calls` integer DEFAULT 0 NOT NULL,
	`failed_attempts` integer DEFAULT 0 NOT NULL,
	`fallback_used` integer DEFAULT 0 NOT NULL,
	`calls_with_usage` integer DEFAULT 0 NOT NULL,
	`calls_without_usage` integer DEFAULT 0 NOT NULL,
	`calls_complete` integer DEFAULT 0 NOT NULL,
	`usage_complete` integer DEFAULT 0 NOT NULL,
	`total_prompt_tokens` integer,
	`total_candidates_tokens` integer,
	`total_tokens` integer,
	`total_cached_tokens` integer,
	`total_thoughts_tokens` integer,
	`cached_usage_complete` integer DEFAULT 0 NOT NULL,
	`thoughts_usage_complete` integer DEFAULT 0 NOT NULL,
	`output_shape` text,
	`requested_scope` text,
	`measurement_version` integer DEFAULT 1 NOT NULL,
	`app_version` text,
	`prompt_version` text
);
CREATE TABLE `credit_transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`type` text NOT NULL,
	`amount` integer NOT NULL,
	`balance_after` integer NOT NULL,
	`reason` text NOT NULL,
	`execution_id` text,
	`agent_category` text,
	`complexity` text,
	`idempotency_key` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
DELETE FROM sqlite_sequence;
CREATE INDEX `agents_owner_idx` ON `agents` (`owner_id`);
CREATE INDEX `messages_agent_idx` ON `messages` (`agent_id`);
CREATE INDEX `uploads_agent_idx` ON `uploads` (`agent_id`);
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);
CREATE UNIQUE INDEX `ai_attempts_execution_call_attempt_idx` ON `ai_attempts` (`execution_id`,`call_index`,`attempt_index`);
CREATE INDEX `ai_attempts_model_idx` ON `ai_attempts` (`model`);
CREATE UNIQUE INDEX `ai_calls_execution_call_idx` ON `ai_calls` (`execution_id`,`call_index`);
CREATE INDEX `ai_calls_type_idx` ON `ai_calls` (`call_type`);
CREATE INDEX `ai_calls_model_idx` ON `ai_calls` (`model`);
CREATE INDEX `ai_executions_created_idx` ON `ai_executions` (`created_at`);
CREATE INDEX `ai_executions_batch_idx` ON `ai_executions` (`batch_id`);
CREATE INDEX `ai_executions_scenario_idx` ON `ai_executions` (`scenario_id`);
CREATE INDEX `ai_executions_kind_idx` ON `ai_executions` (`execution_kind`);
CREATE INDEX `ai_executions_source_idx` ON `ai_executions` (`source`);
CREATE UNIQUE INDEX `credit_transactions_idempotency_key_unique` ON `credit_transactions` (`idempotency_key`);
CREATE INDEX `credit_transactions_user_idx` ON `credit_transactions` (`user_id`);
CREATE INDEX `credit_transactions_execution_idx` ON `credit_transactions` (`execution_id`);
CREATE INDEX `users_guest_ip_idx` ON `users` (`guest_ip_hash`,`created_at`);
