package com.autospot.model;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Represents a single parking session — either currently active or completed.
 *
 * When status is "active", exitTime, hours, and fare are null.
 * When status is "completed", all fields are populated.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ParkingSession(
        int    id,
        String carNo,
        String userName,
        int    slot,
        String entryTime,
        String exitTime,
        Double hours,
        Double fare,
        int    discountPct,
        String status
) {}
