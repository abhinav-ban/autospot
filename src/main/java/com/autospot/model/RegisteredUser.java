package com.autospot.model;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Represents a registered vehicle owner.
 *
 * <ul>
 *   <li><b>isSaved</b>   — loyalty/saved-user flag; entitles the user to a percentage
 *       discount on checkout (configured via saved_discount_pct in parking_config).</li>
 *   <li><b>isPremium</b> — premium membership flag; premium users pay the premium_rate
 *       per hour and do not additionally receive the saved discount.</li>
 * </ul>
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record RegisteredUser(
        int     id,
        String  name,
        String  mobile,
        String  carNo,
        boolean isSaved,
        boolean isPremium,
        String  registeredAt
) {}
