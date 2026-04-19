package com.autospot.controller;

import com.autospot.model.ApiRes;
import com.autospot.service.ParkingService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Handles all administrator endpoints.
 *
 * Base path: /api/admin
 *
 * GET    /api/admin/users
 * DELETE /api/admin/users/{id}
 * GET    /api/admin/sessions
 * GET    /api/admin/admins
 * POST   /api/admin/admins
 * DELETE /api/admin/admins/{id}
 * GET    /api/admin/config
 * POST   /api/admin/config
 * GET    /api/admin/stats
 */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final ParkingService service;

    public AdminController(ParkingService service) {
        this.service = service;
    }

    // ── Users ────────────────────────────────────────────────────────────────────

    /** All registered vehicle owners (standard, saved, and premium). */
    @GetMapping("/users")
    public ResponseEntity<?> users() {
        return wrap(service::getAllUsers);
    }

    /**
     * Remove a user and cascade-delete all their parking sessions.
     */
    @DeleteMapping("/users/{id}")
    public ResponseEntity<?> deleteUser(@PathVariable int id) {
        return wrap(() -> { service.deleteUser(id); return "User removed"; });
    }

    // ── Sessions ─────────────────────────────────────────────────────────────────

    /** All parking sessions, most recent first (capped at 500). */
    @GetMapping("/sessions")
    public ResponseEntity<?> sessions() {
        return wrap(service::getAllSessions);
    }

    // ── Admin accounts ────────────────────────────────────────────────────────────

    /** All admin accounts (passwords are not returned). */
    @GetMapping("/admins")
    public ResponseEntity<?> admins() {
        return wrap(service::getAllAdmins);
    }

    /**
     * Create a new admin account.
     *
     * Request body:
     *   username String
     *   password String
     *   role     String — "admin" | "superadmin"
     */
    @PostMapping("/admins")
    public ResponseEntity<?> addAdmin(@RequestBody Map<String, String> body) {
        return wrap(() -> {
            service.addAdmin(
                    body.getOrDefault("username", ""),
                    body.getOrDefault("password", ""),
                    body.getOrDefault("role", "admin"));
            return "Admin account created";
        });
    }

    /**
     * Remove an admin account.
     * The default superadmin (id = 1) is protected and cannot be removed.
     */
    @DeleteMapping("/admins/{id}")
    public ResponseEntity<?> deleteAdmin(@PathVariable int id) {
        return wrap(() -> { service.deleteAdmin(id); return "Admin removed"; });
    }

    // ── Configuration ─────────────────────────────────────────────────────────────

    /** Current system configuration. */
    @GetMapping("/config")
    public ResponseEntity<?> config() {
        return wrap(service::getConfig);
    }

    /**
     * Update system configuration.
     *
     * Request body:
     *   totalSlots    int
     *   ratePerHour   double
     *   savedDiscount int    (percentage)
     *   premiumRate   double (optional, defaults to 8.0)
     */
    @PostMapping("/config")
    public ResponseEntity<?> updateConfig(@RequestBody Map<String, Object> body) {
        return wrap(() -> {
            int    totalSlots    = Integer.parseInt(body.get("totalSlots").toString());
            double ratePerHour   = Double.parseDouble(body.get("ratePerHour").toString());
            int    savedDiscount = Integer.parseInt(body.get("savedDiscount").toString());
            double premiumRate   = body.containsKey("premiumRate")
                    ? Double.parseDouble(body.get("premiumRate").toString())
                    : 8.0;
            service.updateConfig(totalSlots, ratePerHour, savedDiscount, premiumRate);
            return "Configuration updated";
        });
    }

    // ── Statistics ────────────────────────────────────────────────────────────────

    /**
     * Aggregated statistics for the admin dashboard overview and sales charts.
     *
     * Returns:
     *   totalUsers     int
     *   savedUsers     long
     *   premiumUsers   long
     *   totalSessions  int
     *   activeSessions long
     *   totalRevenue   double
     */
    @GetMapping("/stats")
    public ResponseEntity<?> stats() {
        return wrap(service::getStats);
    }

    // ── Helper ───────────────────────────────────────────────────────────────────

    private ResponseEntity<?> wrap(ThrowingSupplier<?> fn) {
        try {
            return ResponseEntity.ok(ApiRes.ok("ok", fn.get()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(ApiRes.fail(e.getMessage()));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.internalServerError().body(ApiRes.fail(e.getMessage()));
        }
    }

    @FunctionalInterface
    interface ThrowingSupplier<T> { T get() throws Exception; }
}
