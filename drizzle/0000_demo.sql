CREATE TABLE demo_state (owner TEXT PRIMARY KEY NOT NULL, version INTEGER NOT NULL, payload TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE market_cache (district TEXT PRIMARY KEY NOT NULL, checked INTEGER NOT NULL, rates TEXT NOT NULL);
