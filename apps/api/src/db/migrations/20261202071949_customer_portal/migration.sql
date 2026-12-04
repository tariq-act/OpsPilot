CREATE TYPE "customer_portal_scope" AS ENUM('CUSTOMER_PORTAL');--> statement-breakpoint
CREATE TABLE "customer_portal_access" (
	"id" text PRIMARY KEY,
	"organization_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"token_hash" text NOT NULL UNIQUE,
	"scope" "customer_portal_scope" NOT NULL,
	"issued_by" text,
	"expires_at" timestamp NOT NULL,
	"revoked_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "customer_portal_access" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "customer_job_feedback" (
	"id" text PRIMARY KEY,
	"organization_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"job_id" text NOT NULL CONSTRAINT "customer_job_feedback_job_uidx" UNIQUE,
	"rating" integer NOT NULL,
	"comment" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "customer_job_feedback_rating_check" CHECK ("rating" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "customer_job_feedback" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "service_request" ADD COLUMN "service_address" text;--> statement-breakpoint
ALTER TABLE "service_request" ADD COLUMN "portal_access_id" text;--> statement-breakpoint
ALTER TABLE "service_request" ALTER COLUMN "created_by" DROP NOT NULL;--> statement-breakpoint
CREATE INDEX "portal_access_customer_idx" ON "customer_portal_access" ("organization_id","customer_id");--> statement-breakpoint
CREATE INDEX "customer_job_feedback_customer_idx" ON "customer_job_feedback" ("organization_id","customer_id");--> statement-breakpoint
ALTER TABLE "service_request" ADD CONSTRAINT "service_request_portal_access_id_customer_portal_access_id_fkey" FOREIGN KEY ("portal_access_id") REFERENCES "customer_portal_access"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "customer_portal_access" ADD CONSTRAINT "customer_portal_access_organization_id_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "customer_portal_access" ADD CONSTRAINT "customer_portal_access_customer_id_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "customer_portal_access" ADD CONSTRAINT "customer_portal_access_issued_by_user_id_fkey" FOREIGN KEY ("issued_by") REFERENCES "user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "customer_job_feedback" ADD CONSTRAINT "customer_job_feedback_organization_id_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "customer_job_feedback" ADD CONSTRAINT "customer_job_feedback_customer_id_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "customer_job_feedback" ADD CONSTRAINT "customer_job_feedback_job_id_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "job"("id") ON DELETE CASCADE;