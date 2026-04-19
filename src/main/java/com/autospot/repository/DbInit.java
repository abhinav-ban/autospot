package com.autospot.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import jakarta.annotation.PostConstruct;

/**
 * Runs once at application startup to create all required tables and seed
 * default data.  Each ALTER TABLE is wrapped in a try/catch so that the
 * application starts cleanly whether the database is brand-new or has been
 * running an older schema version.
 */
@Service
public class DbInit {

    private final JdbcTemplate jdbc;

    public DbInit(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @PostConstruct
    public void init() {
        createAdminTable();
        createUsersTable();
        createSessionsTable();
        createConfigTable();
        System.out.println("AutoSpot database ready.");
    }

    // ── Table definitions ──────────────────────────────────────────────────────

    private void createAdminTable() {
        jdbc.execute("""
                CREATE TABLE IF NOT EXISTS admin_info (
                    id       INT AUTO_INCREMENT PRIMARY KEY,
                    username VARCHAR(100) UNIQUE NOT NULL,
                    password VARCHAR(100) NOT NULL,
                    role     VARCHAR(50)  NOT NULL DEFAULT 'admin'
                )""");

        // Seed the default superadmin account if it does not yet exist.
        jdbc.execute("""
                INSERT IGNORE INTO admin_info (username, password, role)
                VALUES ('admin', 'admin123', 'superadmin')""");
    }

    private void createUsersTable() {
        jdbc.execute("""
                CREATE TABLE IF NOT EXISTS registered_users (
                    id            INT AUTO_INCREMENT PRIMARY KEY,
                    name          VARCHAR(200) NOT NULL,
                    mobile        VARCHAR(15)  NOT NULL,
                    car_no        VARCHAR(30)  UNIQUE NOT NULL,
                    is_saved      BOOLEAN      DEFAULT FALSE,
                    is_premium    BOOLEAN      DEFAULT FALSE,
                    registered_at DATETIME     DEFAULT CURRENT_TIMESTAMP
                )""");

        // Migration: add is_premium if this is an existing database without it.
        try {
            jdbc.execute("ALTER TABLE registered_users ADD COLUMN is_premium BOOLEAN DEFAULT FALSE");
        } catch (Exception ignored) {
            // Column already exists — safe to ignore.
        }
    }

    private void createSessionsTable() {
        jdbc.execute("""
                CREATE TABLE IF NOT EXISTS parking_sessions (
                    id           INT AUTO_INCREMENT PRIMARY KEY,
                    car_no       VARCHAR(30)  NOT NULL,
                    user_name    VARCHAR(200) NOT NULL,
                    slot         INT          NOT NULL,
                    entry_time   DATETIME     DEFAULT CURRENT_TIMESTAMP,
                    exit_time    DATETIME,
                    hours_parked DOUBLE,
                    fare         DOUBLE,
                    discount_pct INT          DEFAULT 0,
                    status       VARCHAR(20)  DEFAULT 'active',
                    FOREIGN KEY (car_no) REFERENCES registered_users(car_no)
                        ON DELETE CASCADE ON UPDATE CASCADE
                )""");
    }

    private void createConfigTable() {
        jdbc.execute("""
                CREATE TABLE IF NOT EXISTS parking_config (
                    id                 INT    PRIMARY KEY DEFAULT 1,
                    total_slots        INT    DEFAULT 20,
                    rate_per_hour      DOUBLE DEFAULT 5.00,
                    saved_discount_pct INT    DEFAULT 20,
                    premium_rate       DOUBLE DEFAULT 8.00
                )""");

        // Migration: add premium_rate if this is an existing database without it.
        try {
            jdbc.execute("ALTER TABLE parking_config ADD COLUMN premium_rate DOUBLE DEFAULT 8.00");
        } catch (Exception ignored) {
            // Column already exists — safe to ignore.
        }

        // Seed default configuration row (only if the table is empty).
        jdbc.execute("INSERT IGNORE INTO parking_config VALUES (1, 20, 5.00, 20, 8.00)");
    }
}
