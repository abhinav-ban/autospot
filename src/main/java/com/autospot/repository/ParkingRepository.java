package com.autospot.repository;

import com.autospot.model.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.*;

/**
 * Data-access layer for AutoSpot.
 *
 * Every method in this class talks directly to the database via JdbcTemplate.
 * No business logic lives here — calculations and decision-making belong in
 * {@link com.autospot.service.ParkingService}.
 */
@Repository
public class ParkingRepository {

    private final JdbcTemplate jdbc;

    public ParkingRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // ── System configuration ────────────────────────────────────────────────────

    public Map<String, Object> getConfig() {
        return jdbc.queryForMap("SELECT * FROM parking_config WHERE id = 1");
    }

    public void updateConfig(int totalSlots, double ratePerHour,
                             int savedDiscountPct, double premiumRate) {
        jdbc.update("""
                UPDATE parking_config
                SET total_slots = ?, rate_per_hour = ?,
                    saved_discount_pct = ?, premium_rate = ?
                WHERE id = 1""",
                totalSlots, ratePerHour, savedDiscountPct, premiumRate);
    }

    // ── Registered users ────────────────────────────────────────────────────────

    public Optional<RegisteredUser> findByCarNo(String carNo) {
        var rows = jdbc.query(
                "SELECT * FROM registered_users WHERE car_no = ?",
                (rs, i) -> mapUser(rs),
                carNo.toUpperCase());
        return rows.isEmpty() ? Optional.empty() : Optional.of(rows.get(0));
    }

    public RegisteredUser insertUser(String name, String mobile,
                                     String carNo, boolean isPremium) {
        jdbc.update(
                "INSERT INTO registered_users (name, mobile, car_no, is_premium) VALUES (?, ?, ?, ?)",
                name, mobile, carNo.toUpperCase(), isPremium);
        return findByCarNo(carNo).orElseThrow();
    }

    public void markSaved(String carNo) {
        jdbc.update(
                "UPDATE registered_users SET is_saved = TRUE WHERE car_no = ?",
                carNo.toUpperCase());
    }

    public List<RegisteredUser> findAllUsers() {
        return jdbc.query(
                "SELECT * FROM registered_users ORDER BY id DESC",
                (rs, i) -> mapUser(rs));
    }

    public void deleteUser(int id) {
        jdbc.update("DELETE FROM registered_users WHERE id = ?", id);
    }

    // ── Parking sessions ────────────────────────────────────────────────────────

    public Optional<ParkingSession> findActiveSession(String carNo) {
        var rows = jdbc.query("""
                SELECT * FROM parking_sessions
                WHERE car_no = ? AND status = 'active'
                ORDER BY entry_time DESC LIMIT 1""",
                (rs, i) -> mapSession(rs),
                carNo.toUpperCase());
        return rows.isEmpty() ? Optional.empty() : Optional.of(rows.get(0));
    }

    /**
     * Returns the lowest-numbered free slot number, or -1 if the lot is full.
     */
    public int nextAvailableSlot(int totalSlots) {
        var occupied = new HashSet<>(jdbc.queryForList(
                "SELECT slot FROM parking_sessions WHERE status = 'active'",
                Integer.class));
        for (int i = 1; i <= totalSlots; i++) {
            if (!occupied.contains(i)) return i;
        }
        return -1;
    }

    public ParkingSession insertSession(String carNo, String userName, int slot) {
        jdbc.update(
                "INSERT INTO parking_sessions (car_no, user_name, slot) VALUES (?, ?, ?)",
                carNo.toUpperCase(), userName, slot);
        return findActiveSession(carNo).orElseThrow();
    }

    /**
     * Marks a session as completed and records the calculated fare values.
     */
    public void completeSession(int sessionId,
                                double hoursParked,
                                double fare,
                                int discountPct) {
        jdbc.update("""
                UPDATE parking_sessions
                SET exit_time    = NOW(),
                    hours_parked = ?,
                    fare         = ?,
                    discount_pct = ?,
                    status       = 'completed'
                WHERE id = ?""",
                hoursParked, fare, discountPct, sessionId);
    }

    public List<ParkingSession> findAllSessions() {
        return jdbc.query(
                "SELECT * FROM parking_sessions ORDER BY entry_time DESC LIMIT 500",
                (rs, i) -> mapSession(rs));
    }

    /**
     * Returns occupied slot numbers for the real-time parking map.
     */
    public SlotStatus getSlotStatus(int totalSlots) {
        var occupiedSlots = jdbc.queryForList(
                "SELECT slot FROM parking_sessions WHERE status = 'active'",
                Integer.class);
        return new SlotStatus(
                totalSlots,
                occupiedSlots.size(),
                totalSlots - occupiedSlots.size(),
                occupiedSlots);
    }

    // ── Admin accounts ──────────────────────────────────────────────────────────

    public boolean verifyAdmin(String username, String password) {
        var rows = jdbc.queryForList(
                "SELECT id FROM admin_info WHERE username = ? AND password = ?",
                username, password);
        return !rows.isEmpty();
    }

    public List<Map<String, Object>> findAllAdmins() {
        return jdbc.queryForList("SELECT id, username, role FROM admin_info");
    }

    public void insertAdmin(String username, String password, String role) {
        jdbc.update(
                "INSERT INTO admin_info (username, password, role) VALUES (?, ?, ?)",
                username, password, role);
    }

    /**
     * Deletes an admin account.  The default superadmin (id = 1) is protected.
     */
    public void deleteAdmin(int id) {
        jdbc.update("DELETE FROM admin_info WHERE id != 1 AND id = ?", id);
    }

    // ── Row mappers ─────────────────────────────────────────────────────────────

    private RegisteredUser mapUser(ResultSet rs) throws SQLException {
        return new RegisteredUser(
                rs.getInt("id"),
                rs.getString("name"),
                rs.getString("mobile"),
                rs.getString("car_no"),
                rs.getBoolean("is_saved"),
                rs.getBoolean("is_premium"),
                rs.getString("registered_at"));
    }

    private ParkingSession mapSession(ResultSet rs) throws SQLException {
        return new ParkingSession(
                rs.getInt("id"),
                rs.getString("car_no"),
                rs.getString("user_name"),
                rs.getInt("slot"),
                rs.getString("entry_time"),
                rs.getString("exit_time"),
                rs.getObject("hours_parked") != null ? rs.getDouble("hours_parked") : null,
                rs.getObject("fare")         != null ? rs.getDouble("fare")         : null,
                rs.getInt("discount_pct"),
                rs.getString("status"));
    }
}
