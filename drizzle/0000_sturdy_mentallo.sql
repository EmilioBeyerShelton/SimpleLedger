CREATE TABLE `accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `group_transactions` (
	`id` integer PRIMARY KEY NOT NULL,
	`group_id` integer NOT NULL,
	`transaction_id` integer NOT NULL,
	FOREIGN KEY (`group_id`) REFERENCES `groups`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_group_transactions_group` ON `group_transactions` (`group_id`);--> statement-breakpoint
CREATE INDEX `idx_group_transactions_tx` ON `group_transactions` (`transaction_id`);--> statement-breakpoint
CREATE TABLE `groups` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`members` text NOT NULL,
	`budget` real
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text
);
--> statement-breakpoint
CREATE TABLE `splits` (
	`group_transaction_id` integer NOT NULL,
	`member` text NOT NULL,
	`amount` real NOT NULL,
	FOREIGN KEY (`group_transaction_id`) REFERENCES `group_transactions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_splits_gtx` ON `splits` (`group_transaction_id`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` integer PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`title` text NOT NULL,
	`amount` real NOT NULL,
	`from_account` text NOT NULL,
	`to_account` text NOT NULL,
	`photo` text,
	`tags` text,
	`status` text,
	FOREIGN KEY (`from_account`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_account`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_transactions_from` ON `transactions` (`from_account`);--> statement-breakpoint
CREATE INDEX `idx_transactions_to` ON `transactions` (`to_account`);--> statement-breakpoint
CREATE INDEX `idx_transactions_date` ON `transactions` (`date`);