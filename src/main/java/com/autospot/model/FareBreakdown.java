package com.autospot.model;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Full fare breakdown returned by the checkout endpoint.
 *
 * The frontend uses isPremium to render the purple "Premium Member" badge
 * on the receipt, and isSavedUser to render the green discount badge.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record FareBreakdown(
        String  carNo,
        String  userName,
        int     slot,
        String  entryTime,
        String  exitTime,
        double  hoursParked,
        double  ratePerHour,
        double  baseAmount,
        int     discountPct,
        double  discountAmount,
        double  totalFare,
        boolean isSavedUser,
        boolean isPremium
) {}
