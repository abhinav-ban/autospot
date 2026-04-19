package com.autospot.controller;

import com.autospot.model.ApiRes;
import com.autospot.service.ParkingService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Handles all public-facing endpoints used by vehicle owners.
 *
 * Base path: /api
 *
 * POST /api/auth/login
 * GET  /api/user/exists/{carNo}
 * POST /api/user/register
 * POST /api/user/checkin
 * POST /api/user/checkout
 * GET  /api/status
 * GET  /api/session/{carNo}
 */
@RestController
@RequestMapping("/api")
public class PublicController {

    private final ParkingService service;

    public PublicController(ParkingService service) {
        this.service = service;
    }

    // ── Authentication ──────────────────────────────────────────────────────────

    /**
     * Admin sign-in.  Returns a simple token marker that the frontend stores
     * in memory to gate admin UI views.
     */
    @PostMapping("/auth/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body) {
        try {
            String username = body.getOrDefault("username", "").trim();
            String password = body.getOrDefault("password", "").trim();
            if (username.isEmpty() || password.isEmpty())
                return bad(ApiRes.fail("username and password are required"));
            if (!service.verifyAdmin(username, password))
                return ResponseEntity.status(401).body(ApiRes.fail("Invalid credentials"));
            return ok(ApiRes.ok("Login successful",
                    Map.of("role", "admin", "token", "autospot-admin-ok")));
        } catch (Exception e) { return err(e); }
    }

    // ── User queries ────────────────────────────────────────────────────────────

    /**
     * Checks whether a vehicle is registered and returns its user record.
     */
    @GetMapping("/user/exists/{carNo}")
    public ResponseEntity<?> exists(@PathVariable String carNo) {
        try {
            var user = service.findUser(carNo);
            return ok(ApiRes.ok("checked", Map.of(
                    "exists",    user.isPresent(),
                    "isSaved",   user.map(u -> u.isSaved()).orElse(false),
                    "isPremium", user.map(u -> u.isPremium()).orElse(false),
                    "user",      user.orElse(null))));
        } catch (Exception e) { return err(e); }
    }

    // ── Parking operations ──────────────────────────────────────────────────────

    /**
     * Registers a new vehicle owner and assigns a parking slot.
     *
     * Request body:
     *   name      String
     *   mobile    String  (10 digits)
     *   carNo     String
     *   isPremium boolean (optional, default false)
     */
    @PostMapping("/user/register")
    public ResponseEntity<?> register(@RequestBody Map<String, Object> body) {
        try {
            String  name      = str(body, "name");
            String  mobile    = str(body, "mobile");
            String  carNo     = str(body, "carNo");
            boolean isPremium = bool(body, "isPremium");

            if (name.isEmpty() || mobile.isEmpty() || carNo.isEmpty())
                return bad(ApiRes.fail("name, mobile, and carNo are required"));

            var result = service.registerAndPark(name, mobile, carNo, isPremium);
            int slot   = ((com.autospot.model.ParkingSession) result.get("session")).slot();
            return ok(ApiRes.ok("Registered and parked in slot " + slot, result));
        } catch (IllegalArgumentException | IllegalStateException e) {
            return bad(ApiRes.fail(e.getMessage()));
        } catch (Exception e) { return err(e); }
    }

    /**
     * Returning-customer check-in.
     *
     * Request body:
     *   carNo String
     */
    @PostMapping("/user/checkin")
    public ResponseEntity<?> checkin(@RequestBody Map<String, String> body) {
        try {
            String carNo = body.getOrDefault("carNo", "").trim().toUpperCase();
            if (carNo.isEmpty()) return bad(ApiRes.fail("carNo is required"));

            var result = service.checkin(carNo);
            var user   = (com.autospot.model.RegisteredUser) result.get("user");
            var sess   = (com.autospot.model.ParkingSession) result.get("session");
            return ok(ApiRes.ok("Welcome back, " + user.name() + ". Slot " + sess.slot() + " assigned.", result));
        } catch (IllegalArgumentException | IllegalStateException e) {
            return bad(ApiRes.fail(e.getMessage()));
        } catch (Exception e) { return err(e); }
    }

    /**
     * Checkout — calculates and returns the full fare breakdown.
     *
     * Request body:
     *   carNo       String
     *   markAsSaved boolean (optional)
     */
    @PostMapping("/user/checkout")
    public ResponseEntity<?> checkout(@RequestBody Map<String, Object> body) {
        try {
            String  carNo     = str(body, "carNo");
            boolean markSaved = bool(body, "markAsSaved");
            if (carNo.isEmpty()) return bad(ApiRes.fail("carNo is required"));

            var fare = service.checkout(carNo, markSaved);
            return ok(ApiRes.ok("Checkout successful", fare));
        } catch (IllegalArgumentException e) {
            return bad(ApiRes.fail(e.getMessage()));
        } catch (Exception e) { return err(e); }
    }

    // ── Status / map ────────────────────────────────────────────────────────────

    /** Real-time slot availability for the parking map screen. */
    @GetMapping("/status")
    public ResponseEntity<?> status() {
        try {
            return ok(ApiRes.ok("ok", service.getSlotStatus()));
        } catch (Exception e) { return err(e); }
    }

    /** Active session for a specific vehicle (used for receipt pre-fill). */
    @GetMapping("/session/{carNo}")
    public ResponseEntity<?> session(@PathVariable String carNo) {
        try {
            var s = service.getActiveSession(carNo);
            return ok(ApiRes.ok(s.isPresent() ? "Active session found" : "No active session",
                    Map.of("active", s.isPresent(), "session", s.orElse(null))));
        } catch (Exception e) { return err(e); }
    }

    // ── Helpers ─────────────────────────────────────────────────────────────────

    private ResponseEntity<ApiRes<?>> ok(ApiRes<?> r)  { return ResponseEntity.ok(r); }
    private ResponseEntity<?> bad(ApiRes<?> r) { return ResponseEntity.badRequest().body(r); }
    private ResponseEntity<?> err(Exception e) {
        e.printStackTrace();
        return ResponseEntity.internalServerError().body(ApiRes.fail(e.getMessage()));
    }

    private String str(Map<String, Object> m, String key) {
        Object v = m.get(key);
        return v == null ? "" : v.toString().trim();
    }

    private boolean bool(Map<String, Object> m, String key) {
        Object v = m.get(key);
        if (v == null) return false;
        if (v instanceof Boolean b) return b;
        return Boolean.parseBoolean(v.toString());
    }
}
