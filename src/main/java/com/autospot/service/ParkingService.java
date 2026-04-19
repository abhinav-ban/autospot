package com.autospot.service;

import com.autospot.model.*;
import com.autospot.repository.ParkingRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Business-logic layer for AutoSpot.
 *
 * This class owns all decisions and calculations:
 *   - fare computation (standard / saved / premium)
 *   - slot assignment
 *   - validation rules (duplicate registrations, already-parked, lot-full)
 *
 * Controllers call this service; this service calls the repository.
 * No SQL or HTTP types appear in this file.
 */
@Service
public class ParkingService {

    private final ParkingRepository repo;

    public ParkingService(ParkingRepository repo) {
        this.repo = repo;
    }

    // ── Authentication ──────────────────────────────────────────────────────────

    public boolean verifyAdmin(String username, String password) {
        return repo.verifyAdmin(username, password);
    }

    // ── User operations ─────────────────────────────────────────────────────────

    public Optional<RegisteredUser> findUser(String carNo) {
        return repo.findByCarNo(carNo.trim().toUpperCase());
    }

    /**
     * Registers a new vehicle owner and immediately assigns a parking slot.
     *
     * @throws IllegalArgumentException if the vehicle is already registered or the lot is full
     */
    public Map<String, Object> registerAndPark(String name, String mobile,
                                               String carNo, boolean isPremium) {
        carNo = carNo.trim().toUpperCase();

        if (repo.findByCarNo(carNo).isPresent())
            throw new IllegalArgumentException(
                    "Vehicle already registered — use the returning customer flow.");

        int totalSlots = totalSlotsFromConfig();
        int slot = repo.nextAvailableSlot(totalSlots);
        if (slot == -1)
            throw new IllegalStateException("Parking is full — no slots available.");

        RegisteredUser user    = repo.insertUser(name, mobile, carNo, isPremium);
        ParkingSession session = repo.insertSession(carNo, name, slot);

        return Map.of("user", user, "session", session);
    }

    /**
     * Checks in a returning (already-registered) vehicle.
     *
     * @throws IllegalArgumentException if the vehicle is not registered, already parked, or lot is full
     */
    public Map<String, Object> checkin(String carNo) {
        carNo = carNo.trim().toUpperCase();

        RegisteredUser user = repo.findByCarNo(carNo)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Vehicle not registered — please use the new customer flow."));

        if (repo.findActiveSession(carNo).isPresent())
            throw new IllegalArgumentException(
                    "Vehicle is already parked — please checkout first.");

        int totalSlots = totalSlotsFromConfig();
        int slot = repo.nextAvailableSlot(totalSlots);
        if (slot == -1)
            throw new IllegalStateException("Parking is full — no slots available.");

        ParkingSession session = repo.insertSession(carNo, user.name(), slot);
        return Map.of("user", user, "session", session);
    }

    /**
     * Calculates the fare, closes the active session, and returns a full breakdown.
     *
     * Fare rules:
     *   Premium user  → premium_rate per hour; saved discount does NOT apply.
     *   Saved user    → standard rate with saved_discount_pct applied.
     *   Standard user → standard rate; no discount.
     *   Minimum charge: 15 minutes regardless of actual duration.
     *
     * @param markSaved  if true, register this user as saved before completing checkout
     * @throws IllegalArgumentException if no active session exists for the vehicle
     */
    public FareBreakdown checkout(String carNo, boolean markSaved) {
        final String CarNo = carNo.trim().toUpperCase();

        RegisteredUser user = repo.findByCarNo(carNo)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Vehicle not found in the system."));

        ParkingSession session = repo.findActiveSession(carNo)
                .orElseThrow(() -> new IllegalArgumentException(
                        "No active parking session found for " + CarNo + "."));

        Map<String, Object> cfg = repo.getConfig();

        boolean isPremium = user.isPremium();
        boolean isSaved   = user.isSaved() || markSaved;

        double standardRate = ((Number) cfg.get("rate_per_hour")).doubleValue();
        double premiumRate  = ((Number) cfg.get("premium_rate")).doubleValue();
        int    savedDisc    = ((Number) cfg.get("saved_discount_pct")).intValue();

        // Premium members pay premium_rate; saved discount is not stacked on top.
        double rate = isPremium ? premiumRate : standardRate;

        // Calculate duration — minimum 15 minutes.
        LocalDateTime entry = session.entryTime() != null
                ? LocalDateTime.parse(session.entryTime().replace(" ", "T"))
                : LocalDateTime.now();
        LocalDateTime exit = LocalDateTime.now();

        double mins  = Math.max(15, ChronoUnit.MINUTES.between(entry, exit));
        double hours = Math.round(mins / 60.0 * 100.0) / 100.0;
        double base  = Math.round(hours * rate * 100.0) / 100.0;

        int    disc    = (!isPremium && isSaved) ? savedDisc : 0;
        double discAmt = Math.round(base * disc / 100.0 * 100.0) / 100.0;
        double total   = Math.round((base - discAmt) * 100.0) / 100.0;

        // Persist the completed session.
        repo.completeSession(session.id(), hours, total, disc);

        // Persist the saved flag for future visits (non-premium only).
        if (!isPremium && markSaved) repo.markSaved(carNo);

        String exitTime = LocalDateTime.now()
                .toString().replace("T", " ").substring(0, 19);

        return new FareBreakdown(
                carNo, session.userName(), session.slot(),
                session.entryTime(), exitTime,
                hours, rate, base, disc, discAmt, total,
                isSaved, isPremium);
    }

    // ── Slot availability ───────────────────────────────────────────────────────

    public SlotStatus getSlotStatus() {
        int totalSlots = totalSlotsFromConfig();
        return repo.getSlotStatus(totalSlots);
    }

    public Optional<ParkingSession> getActiveSession(String carNo) {
        return repo.findActiveSession(carNo.trim().toUpperCase());
    }

    // ── Admin operations ────────────────────────────────────────────────────────

    public List<RegisteredUser> getAllUsers() {
        return repo.findAllUsers();
    }

    public void deleteUser(int id) {
        repo.deleteUser(id);
    }

    public List<ParkingSession> getAllSessions() {
        return repo.findAllSessions();
    }

    public List<Map<String, Object>> getAllAdmins() {
        return repo.findAllAdmins();
    }

    public void addAdmin(String username, String password, String role) {
        if (username == null || username.isBlank())
            throw new IllegalArgumentException("Username is required.");
        if (password == null || password.isBlank())
            throw new IllegalArgumentException("Password is required.");
        repo.insertAdmin(username.trim(), password.trim(), role);
    }

    public void deleteAdmin(int id) {
        repo.deleteAdmin(id);
    }

    public Map<String, Object> getConfig() {
        return repo.getConfig();
    }

    public void updateConfig(int totalSlots, double ratePerHour,
                             int savedDiscount, double premiumRate) {
        repo.updateConfig(totalSlots, ratePerHour, savedDiscount, premiumRate);
    }

    /**
     * Aggregated statistics for the admin dashboard overview.
     */
    public Map<String, Object> getStats() {
        List<RegisteredUser>  users    = repo.findAllUsers();
        List<ParkingSession>  sessions = repo.findAllSessions();

        long activeSessions = sessions.stream()
                .filter(s -> "active".equals(s.status()))
                .count();

        double totalRevenue = sessions.stream()
                .filter(s -> s.fare() != null)
                .mapToDouble(ParkingSession::fare)
                .sum();

        long savedUsers   = users.stream().filter(RegisteredUser::isSaved).count();
        long premiumUsers = users.stream().filter(RegisteredUser::isPremium).count();

        return Map.of(
                "totalUsers",     users.size(),
                "savedUsers",     savedUsers,
                "premiumUsers",   premiumUsers,
                "totalSessions",  sessions.size(),
                "activeSessions", activeSessions,
                "totalRevenue",   Math.round(totalRevenue * 100.0) / 100.0);
    }

    // ── Internal helpers ────────────────────────────────────────────────────────

    private int totalSlotsFromConfig() {
        return ((Number) repo.getConfig().get("total_slots")).intValue();
    }
}
