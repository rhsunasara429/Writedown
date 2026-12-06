ALTER TABLE `users` ADD `is_guest` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `guest_ip_hash` text;--> statement-breakpoint
CREATE INDEX `users_guest_ip_idx` ON `users` (`guest_ip_hash`,`created_at`);