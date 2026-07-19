import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Pool } from "pg";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "migration-rollback" });

const DATABASE_URL = process.env.DATABASE_URL || "postgres://enaltrading:enaltrading@localhost:5432/enaltrading";

async function rollbackAll(): Promise<void> {
    const pool = new Pool({ connectionString: DATABASE_URL });
    
    try {
        const client = await pool.connect();
        
        const tables = [
            "dead_letter_queue",
            "event_store",
            "saga_events",
            "sagas",
            "tasks",
            "workflows",
            "triggers",
            "strategies",
            "ticks",
            "candles",
            "symbols",
            "exposures",
            "risk_alerts",
            "risk_limits",
            "allocations",
            "pnl_history",
            "positions",
            "portfolios",
            "audit_trail",
            "fills",
            "orders",
        ];
        
        logger.info("Starting full database rollback", { tables: tables.length });
        
        await client.query("BEGIN");
        
        for (const table of tables) {
            try {
                await client.query(`DROP TABLE IF EXISTS ${table} CASCADE`);
                logger.info(`Dropped table: ${table}`);
            } catch (error) {
                logger.error(`Failed to drop table ${table}`, { error: (error as Error).message });
            }
        }
        
        await client.query("DROP EXTENSION IF EXISTS \"uuid-ossp\"");
        
        await client.query("COMMIT");
        
        logger.info("Rollback completed successfully");
        
        client.release();
    } catch (error) {
        logger.error("Rollback failed", { error: (error as Error).message });
        process.exit(1);
    } finally {
        await pool.end();
    }
}

async function rollbackTo(target: string): Promise<void> {
    const pool = new Pool({ connectionString: DATABASE_URL });
    
    try {
        const client = await pool.connect();
        
        const rollbackDir = join(__dirname, "../migrations", "rollback");
        const rollbackFiles = readdirSync(rollbackDir)
            .filter(f => f.endsWith(".sql"))
            .sort();
        
        const targetIndex = rollbackFiles.findIndex(f => f.startsWith(target));
        if (targetIndex === -1) {
            logger.error(`Target migration ${target} not found`);
            process.exit(1);
        }
        
        const filesToApply = rollbackFiles.slice(targetIndex);
        
        await client.query("BEGIN");
        
        for (const file of filesToApply) {
            const sql = readFileSync(join(rollbackDir, file), "utf8");
            try {
                await client.query(sql);
                logger.info(`Applied rollback: ${file}`);
            } catch (error) {
                logger.error(`Failed to apply rollback ${file}`, { error: (error as Error).message });
                await client.query("ROLLBACK");
                process.exit(1);
            }
        }
        
        await client.query("COMMIT");
        logger.info("Targeted rollback completed");
        
        client.release();
    } catch (error) {
        logger.error("Rollback failed", { error: (error as Error).message });
        process.exit(1);
    } finally {
        await pool.end();
    }
}

const args = process.argv.slice(2);
if (args.length > 0 && args[0] === "--target") {
    await rollbackTo(args[1]);
} else {
    await rollbackAll();
}