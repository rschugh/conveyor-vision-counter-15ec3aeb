CREATE TABLE `company` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`address_line` text DEFAULT '' NOT NULL,
	`city` text DEFAULT '' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`gstin` text DEFAULT '' NOT NULL,
	`logo` text DEFAULT '' NOT NULL,
	`updated_at` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `lot_run_lines` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`run_id` integer NOT NULL,
	`lot` text NOT NULL,
	`sku_id` text,
	`sku_name` text DEFAULT '' NOT NULL,
	`lane` text,
	`total` integer DEFAULT 0 NOT NULL,
	`approved` integer DEFAULT 0 NOT NULL,
	`rejected` integer DEFAULT 0 NOT NULL,
	`unverified` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `lot_runs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `lot_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slip_no` text NOT NULL,
	`record_date` text NOT NULL,
	`saved_at` integer NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`total` integer DEFAULT 0 NOT NULL,
	`approved` integer DEFAULT 0 NOT NULL,
	`rejected` integer DEFAULT 0 NOT NULL,
	`unverified` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `lot_runs_slip_no_unique` ON `lot_runs` (`slip_no`);