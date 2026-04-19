package com.autospot.model;

import java.util.List;

/**
 * Real-time parking lot availability snapshot.
 *
 * Returned by GET /api/status and used to render the parking map grid.
 */
public record SlotStatus(
        int          total,
        int          occupied,
        int          free,
        List<Integer> occupiedSlots
) {}
