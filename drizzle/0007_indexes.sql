CREATE INDEX `pilot_assignments_submission_id` ON `pilot_assignments` (`submission_id`);--> statement-breakpoint
CREATE INDEX `pilot_learning_user_id` ON `pilot_learning` (`user_id`);--> statement-breakpoint
CREATE INDEX `pilot_submissions_user_id` ON `pilot_submissions` (`user_id`);--> statement-breakpoint
CREATE INDEX `pilot_submissions_reviewer_id` ON `pilot_submissions` (`reviewer_id`);