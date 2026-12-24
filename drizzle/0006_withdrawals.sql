CREATE TABLE `pilot_withdrawals` (
	`id` text PRIMARY KEY NOT NULL,
	`submission_id` text NOT NULL,
	`user_id` text NOT NULL,
	`case_id` text NOT NULL,
	`version` text NOT NULL,
	`reviewer_id` text,
	`submitted` text NOT NULL,
	`created` text NOT NULL
);
