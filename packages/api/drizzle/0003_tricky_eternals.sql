CREATE TABLE "target_memory" (
	"target_id" text PRIMARY KEY NOT NULL,
	"summary" text,
	"summary_through" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "target_memory" ADD CONSTRAINT "target_memory_target_id_targets_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."targets"("id") ON DELETE cascade ON UPDATE no action;