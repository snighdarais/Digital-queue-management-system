const fs = require("fs");
const path = require("path");

const sqlPath = path.join(__dirname, "../database/database.sql");
const hospitalKeys = [
    "taluk-government-hospital",
    "kvg-medical-college",
    "jyothi-hospital",
    "svm-hospital",
    "kvg-dental-college",
    "kvg-implant-centre",
    "soonthodu-dental-care",
    "shilpas-dental-care",
    "siri-dental-clinic",
    "prasad-netralaya",
    "maithri-pediatric-clinic",
    "kvg-ayurveda-hospital",
    "shree-clinic",
    "krishna-clinic"
];

const usePostgres = process.env.NODE_ENV === "production" || Boolean(process.env.DATABASE_URL);
let db;
let initialize;

if (usePostgres) {
    if (!process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL is required for PostgreSQL deployments.");
    }
    if (!process.env.FIREBASE_PROJECT_ID) {
        throw new Error("FIREBASE_PROJECT_ID is required when using PostgreSQL.");
    }
    if (!process.env.FIREBASE_WEB_API_KEY) {
        throw new Error("FIREBASE_WEB_API_KEY is required for hosted Firebase sign-in.");
    }
    let publicOrigin;
    try {
        publicOrigin = new URL(process.env.PUBLIC_ORIGIN);
    } catch (error) {
        throw new Error("PUBLIC_ORIGIN must be the exact HTTPS origin used by Firebase Hosting.", { cause: error });
    }
    if (publicOrigin.protocol !== "https:" || publicOrigin.origin !== process.env.PUBLIC_ORIGIN) {
        throw new Error("PUBLIC_ORIGIN must be the exact HTTPS origin used by Firebase Hosting.");
    }

    const { Pool } = require("pg");
    const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        max: 1,
        ssl: process.env.PGSSLMODE === "require" ? { rejectUnauthorized: true } : undefined
    });

    function postgresQuery(query, parameters = []) {
        const normalizedQuery = query.replace(/BEGIN IMMEDIATE TRANSACTION/i, "BEGIN");
        let index = 0;
        const sql = normalizedQuery.replace(/\?/g, () => `$${++index}`);
        return pool.query(sql, parameters);
    }

    db = {
        get(query, parameters, callback) {
            postgresQuery(query, parameters).then(
                (result) => callback(null, result.rows[0]),
                callback
            );
        },
        all(query, parameters, callback) {
            postgresQuery(query, parameters).then(
                (result) => callback(null, result.rows),
                callback
            );
        },
        run(query, parameters, callback) {
            const insertWithId = /^\s*INSERT\s+INTO\s+(patients|tokens|doctors|support_requests|emergency_requests)\b/i.test(query)
                && !/\bRETURNING\b/i.test(query);
            const sql = insertWithId ? `${query} RETURNING id` : query;
            postgresQuery(sql, parameters).then((result) => {
                const row = result.rows[0] || {};
                callback.call({ lastID: row.id || null, changes: result.rowCount }, null);
            }, callback);
        },
        exec(query, callback) {
            const result = pool.query(query).then(() => undefined);
            if (callback) {
                result.then(() => callback(null), callback);
                return;
            }
            return result;
        },
        close(callback) {
            pool.end().then(() => callback(null), callback);
        }
    };

    const postgresSchemaPath = path.join(__dirname, "../database/postgres.sql");
    const postgresSchema = fs.readFileSync(postgresSchemaPath, "utf8");
    initialize = (async () => {
        await db.exec(postgresSchema);
        await db.exec("ALTER TABLE patients ADD COLUMN IF NOT EXISTS hospital_key TEXT");
        await db.exec("ALTER TABLE tokens ADD COLUMN IF NOT EXISTS hospital_key TEXT");
        await db.exec("ALTER TABLE hospital_queue_settings ADD COLUMN IF NOT EXISTS opening_time TEXT");
        await db.exec("ALTER TABLE hospital_queue_settings ADD COLUMN IF NOT EXISTS closing_time TEXT");
        await db.exec("ALTER TABLE hospital_queue_settings ADD COLUMN IF NOT EXISTS working_days TEXT");
        await db.exec("ALTER TABLE hospital_queue_settings ADD COLUMN IF NOT EXISTS doctor_status TEXT NOT NULL DEFAULT 'unknown'");
        await db.exec("ALTER TABLE tokens ADD COLUMN IF NOT EXISTS registration_key TEXT");
        await db.exec("ALTER TABLE tokens ADD COLUMN IF NOT EXISTS doctor_id INTEGER");
        await db.exec(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint
                    WHERE conrelid = 'tokens'::regclass AND conname = 'tokens_doctor_id_fkey'
                ) THEN
                    ALTER TABLE tokens
                    ADD CONSTRAINT tokens_doctor_id_fkey
                    FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE SET NULL;
                END IF;
            END $$;
        `);
        await db.exec("ALTER TABLE tokens ADD COLUMN IF NOT EXISTS called_at TIMESTAMPTZ");
        await db.exec("ALTER TABLE tokens ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ");
        await db.exec("ALTER TABLE tokens ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ");
        await db.exec("ALTER TABLE tokens ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ");
        await db.exec(
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_tokens_registration_key ON tokens (registration_key) WHERE registration_key IS NOT NULL"
        );
        await new Promise((resolve, reject) => {
            db.run(
                `INSERT INTO hospital_queue_settings (hospital_key, max_tokens)
                 SELECT 'legacy', max_tokens FROM queue_settings WHERE id = 1
                 ON CONFLICT (hospital_key) DO NOTHING`,
                [],
                (error) => error ? reject(error) : resolve()
            );
        });
        await new Promise((resolve, reject) => {
            db.run(
                `INSERT INTO hospital_queue_settings (hospital_key, max_tokens)
                 VALUES ${hospitalKeys.map((_, index) => `($${index + 1}, 50)`).join(", ")}
                 ON CONFLICT (hospital_key) DO NOTHING`,
                hospitalKeys,
                (error) => error ? reject(error) : resolve()
            );
        });
        await db.exec(
            `CREATE UNIQUE INDEX IF NOT EXISTS idx_tokens_hospital_token_number
             ON tokens (COALESCE(hospital_key, 'legacy'), token_number)`
        );
    })();
} else {
    const sqlite3 = require("sqlite3").verbose();
    const dbPath = process.env.QUEUE_DB_PATH || path.join(__dirname, "../database/queue_management.db");
    db = new sqlite3.Database(dbPath);
    const sql = fs.readFileSync(sqlPath, "utf8");

    function dbGet(query, parameters = []) {
        return new Promise((resolve, reject) => {
            db.get(query, parameters, (error, row) => error ? reject(error) : resolve(row));
        });
    }

    function dbAll(query) {
        return new Promise((resolve, reject) => {
            db.all(query, (error, rows) => error ? reject(error) : resolve(rows));
        });
    }

    function dbExec(query) {
        return new Promise((resolve, reject) => {
            db.exec(query, (error) => error ? reject(error) : resolve());
        });
    }

    function dbRun(query, parameters = []) {
        return new Promise((resolve, reject) => {
            db.run(query, parameters, (error) => error ? reject(error) : resolve());
        });
    }

    initialize = (async () => {
        await dbExec("PRAGMA foreign_keys = ON;");
        await dbExec(sql);

        const patientColumns = await dbAll("PRAGMA table_info(patients)");
        const tokenColumns = await dbAll("PRAGMA table_info(tokens)");
        const hospitalSettingsColumns = await dbAll("PRAGMA table_info(hospital_queue_settings)");
        if (!patientColumns.some((column) => column.name === "hospital_key")) {
            await dbExec("ALTER TABLE patients ADD COLUMN hospital_key TEXT");
        }
        if (!tokenColumns.some((column) => column.name === "hospital_key")) {
            await dbExec("ALTER TABLE tokens ADD COLUMN hospital_key TEXT");
        }
        if (!hospitalSettingsColumns.some((column) => column.name === "opening_time")) {
            await dbExec("ALTER TABLE hospital_queue_settings ADD COLUMN opening_time TEXT");
        }
        if (!hospitalSettingsColumns.some((column) => column.name === "closing_time")) {
            await dbExec("ALTER TABLE hospital_queue_settings ADD COLUMN closing_time TEXT");
        }
        if (!hospitalSettingsColumns.some((column) => column.name === "working_days")) {
            await dbExec("ALTER TABLE hospital_queue_settings ADD COLUMN working_days TEXT");
        }
        if (!hospitalSettingsColumns.some((column) => column.name === "doctor_status")) {
            await dbExec("ALTER TABLE hospital_queue_settings ADD COLUMN doctor_status TEXT NOT NULL DEFAULT 'unknown'");
        }
        if (!tokenColumns.some((column) => column.name === "registration_key")) {
            await dbExec("ALTER TABLE tokens ADD COLUMN registration_key TEXT");
        }
        if (!tokenColumns.some((column) => column.name === "doctor_id")) {
            await dbExec("ALTER TABLE tokens ADD COLUMN doctor_id INTEGER");
        }
        if (!tokenColumns.some((column) => column.name === "called_at")) {
            await dbExec("ALTER TABLE tokens ADD COLUMN called_at DATETIME");
        }
        if (!tokenColumns.some((column) => column.name === "completed_at")) {
            await dbExec("ALTER TABLE tokens ADD COLUMN completed_at DATETIME");
        }
        if (!tokenColumns.some((column) => column.name === "cancelled_at")) {
            await dbExec("ALTER TABLE tokens ADD COLUMN cancelled_at DATETIME");
        }
        if (!tokenColumns.some((column) => column.name === "archived_at")) {
            await dbExec("ALTER TABLE tokens ADD COLUMN archived_at DATETIME");
        }

        const legacySettings = await dbGet("SELECT max_tokens FROM queue_settings WHERE id = 1");
        await dbRun(
            "INSERT OR IGNORE INTO hospital_queue_settings (hospital_key, max_tokens) VALUES ('legacy', ?)",
            [legacySettings?.max_tokens || 50]
        );
        for (const hospitalKey of hospitalKeys) {
            await dbRun(
                "INSERT OR IGNORE INTO hospital_queue_settings (hospital_key, max_tokens) VALUES (?, 50)",
                [hospitalKey]
            );
        }

        await dbExec("DROP INDEX IF EXISTS idx_tokens_token_number");
        await dbExec(
            `CREATE UNIQUE INDEX IF NOT EXISTS idx_tokens_hospital_token_number
             ON tokens (COALESCE(hospital_key, 'legacy'), token_number)`
        );
        await dbExec(
            `CREATE UNIQUE INDEX IF NOT EXISTS idx_tokens_registration_key
             ON tokens (registration_key) WHERE registration_key IS NOT NULL`
        );
    })();
}

const ready = initialize.then(() => {
    console.log(`Connected to ${usePostgres ? "PostgreSQL" : "SQLite"} database.`);
});

module.exports = { db, ready, usePostgres };