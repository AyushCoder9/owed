CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE TABLE "clauses" (
	"id" text PRIMARY KEY NOT NULL,
	"copy" text NOT NULL,
	"place" text NOT NULL,
	"in_force_from" date NOT NULL,
	"in_force_to" date,
	"publisher" text NOT NULL,
	"title" text NOT NULL,
	"spot" text NOT NULL,
	"url" text NOT NULL,
	"topic" text NOT NULL,
	"text" text NOT NULL,
	"meaning" vector(256) NOT NULL,
	"words" "tsvector" GENERATED ALWAYS AS (to_tsvector('english', topic || ' ' || text)) STORED
);
--> statement-breakpoint
CREATE TABLE "edges" (
	"from_node" text NOT NULL,
	"kind" text NOT NULL,
	"to_node" text NOT NULL,
	"label" text,
	CONSTRAINT "edges_from_node_kind_to_node_pk" PRIMARY KEY("from_node","kind","to_node")
);
--> statement-breakpoint
CREATE TABLE "index_state" (
	"id" text PRIMARY KEY NOT NULL,
	"version" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "clauses_words" ON "clauses" USING gin ("words");