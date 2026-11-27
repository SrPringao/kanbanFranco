CREATE TYPE "public"."due_kind" AS ENUM('on', 'before');--> statement-breakpoint
CREATE TYPE "public"."firmness" AS ENUM('fixed', 'movable');--> statement-breakpoint
CREATE TYPE "public"."ticket_source" AS ENUM('manual', 'bot');--> statement-breakpoint
CREATE TYPE "public"."ticket_status" AS ENUM('open', 'done');--> statement-breakpoint
CREATE TABLE "companies" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"color" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" text PRIMARY KEY NOT NULL,
	"company_id" text NOT NULL,
	"name" text NOT NULL,
	"color" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tickets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"note" text,
	"company_id" text NOT NULL,
	"project_id" text,
	"due_on" date,
	"due_kind" "due_kind" DEFAULT 'on' NOT NULL,
	"firmness" "firmness" DEFAULT 'fixed' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"status" "ticket_status" DEFAULT 'open' NOT NULL,
	"source" "ticket_source" DEFAULT 'manual' NOT NULL,
	"source_label" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"done_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tickets_status_due_idx" ON "tickets" USING btree ("status","due_on");