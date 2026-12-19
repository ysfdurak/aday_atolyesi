CREATE TABLE `pilot_assignments` (
	`id` text PRIMARY KEY NOT NULL,
	`submission_id` text NOT NULL,
	`reviewer_id` text NOT NULL,
	`previous_reviewer_id` text,
	`assigned_by` text NOT NULL,
	`created` text NOT NULL
);
