CREATE TYPE "public"."task_source" AS ENUM('manual', 'grokbot', 'meeting', 'message');--> statement-breakpoint
CREATE TYPE "public"."task_status" AS ENUM('inbox', 'todo', 'done');--> statement-breakpoint
CREATE TABLE "projects" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"group_slug" text NOT NULL,
	"color" text NOT NULL,
	"color_dark" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "projects_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"note" text,
	"project_id" integer NOT NULL,
	"status" "task_status" DEFAULT 'todo' NOT NULL,
	"scheduled_for" date,
	"due_before" date,
	"is_fixed" boolean DEFAULT false NOT NULL,
	"rank" integer DEFAULT 0 NOT NULL,
	"source" "task_source" DEFAULT 'manual' NOT NULL,
	"source_note" text,
	"suggested_when" jsonb,
	"batch_id" uuid,
	"batch_label" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tasks_status_scheduled_idx" ON "tasks" USING btree ("status","scheduled_for");--> statement-breakpoint
CREATE INDEX "tasks_status_due_idx" ON "tasks" USING btree ("status","due_before");