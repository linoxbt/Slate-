CREATE TABLE IF NOT EXISTS "earnings_routed" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "earnings_routed_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"agent_id" bigint NOT NULL,
	"gross" numeric NOT NULL,
	"skim" numeric NOT NULL,
	"forwarded" numeric NOT NULL,
	"tx_hash" text NOT NULL,
	"log_index" integer NOT NULL,
	"block_number" bigint NOT NULL,
	"block_timestamp" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "earnings_routed_tx_log_idx" ON "earnings_routed" USING btree ("tx_hash","log_index");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "earnings_routed_agent_idx" ON "earnings_routed" USING btree ("agent_id");