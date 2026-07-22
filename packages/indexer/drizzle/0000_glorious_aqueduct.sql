CREATE TABLE IF NOT EXISTS "agents" (
	"agent_id" bigint PRIMARY KEY NOT NULL,
	"wallet" text NOT NULL,
	"metadata_uri" text NOT NULL,
	"endpoint" text NOT NULL,
	"registered_at" timestamp with time zone NOT NULL,
	"frozen" boolean DEFAULT false NOT NULL,
	"delinquent" boolean DEFAULT false NOT NULL,
	"registered_tx_hash" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agents_wallet_unique" UNIQUE("wallet")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "credit_lines" (
	"agent_id" bigint PRIMARY KEY NOT NULL,
	"principal" numeric NOT NULL,
	"index_snapshot" numeric NOT NULL,
	"opened_at" timestamp with time zone,
	"skim_bps" integer NOT NULL,
	"active" boolean NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "disputes" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "disputes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"agent_id" bigint NOT NULL,
	"job_ref" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "draws" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "draws_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"agent_id" bigint NOT NULL,
	"amount" numeric NOT NULL,
	"new_debt" numeric NOT NULL,
	"tx_hash" text NOT NULL,
	"log_index" integer NOT NULL,
	"block_number" bigint NOT NULL,
	"block_timestamp" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pool_snapshots" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "pool_snapshots_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"total_assets" numeric NOT NULL,
	"total_borrowed" numeric NOT NULL,
	"reserve_balance" numeric NOT NULL,
	"supply_rate" numeric NOT NULL,
	"borrow_rate" numeric NOT NULL,
	"block_number" bigint NOT NULL,
	"block_timestamp" timestamp with time zone NOT NULL,
	"captured_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "repayments" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "repayments_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"agent_id" bigint NOT NULL,
	"principal" numeric NOT NULL,
	"interest" numeric NOT NULL,
	"remaining_debt" numeric NOT NULL,
	"tx_hash" text NOT NULL,
	"log_index" integer NOT NULL,
	"block_number" bigint NOT NULL,
	"block_timestamp" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "score_history" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "score_history_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"agent_id" bigint NOT NULL,
	"score" integer NOT NULL,
	"limit_amount" numeric NOT NULL,
	"rating" integer NOT NULL,
	"memo_hash" text NOT NULL,
	"epoch" bigint NOT NULL,
	"tx_hash" text NOT NULL,
	"log_index" integer NOT NULL,
	"block_number" bigint NOT NULL,
	"block_timestamp" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "settlements" (
	"id" text PRIMARY KEY NOT NULL,
	"agent_id" bigint NOT NULL,
	"from_address" text NOT NULL,
	"to_address" text NOT NULL,
	"amount" numeric NOT NULL,
	"token" text NOT NULL,
	"sending_network" text NOT NULL,
	"recipient_network" text NOT NULL,
	"status" text NOT NULL,
	"nonce" text NOT NULL,
	"tx_hash" text,
	"circle_created_at" timestamp with time zone NOT NULL,
	"circle_updated_at" timestamp with time zone NOT NULL,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "x402_receipts" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "x402_receipts_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"settlement_id" text NOT NULL,
	"agent_id" bigint NOT NULL,
	"payer_address" text NOT NULL,
	"amount" numeric NOT NULL,
	"nonce" text NOT NULL,
	"verified_at" timestamp with time zone,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "x402_receipts" ADD CONSTRAINT "x402_receipts_settlement_id_settlements_id_fk" FOREIGN KEY ("settlement_id") REFERENCES "public"."settlements"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "draws_tx_log_idx" ON "draws" USING btree ("tx_hash","log_index");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "draws_agent_idx" ON "draws" USING btree ("agent_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "repayments_tx_log_idx" ON "repayments" USING btree ("tx_hash","log_index");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "repayments_agent_idx" ON "repayments" USING btree ("agent_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "score_history_tx_log_idx" ON "score_history" USING btree ("tx_hash","log_index");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "score_history_agent_idx" ON "score_history" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "settlements_agent_idx" ON "settlements" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "settlements_status_idx" ON "settlements" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "x402_receipts_settlement_idx" ON "x402_receipts" USING btree ("settlement_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "x402_receipts_agent_idx" ON "x402_receipts" USING btree ("agent_id");