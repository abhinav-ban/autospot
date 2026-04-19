package com.autospot.model;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Generic JSON response envelope used by every API endpoint.
 *
 * <pre>
 * {
 *   "ok":   true | false,
 *   "msg":  "Human-readable message",
 *   "data": { ... } | null
 * }
 * </pre>
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiRes<T>(boolean ok, String msg, T data) {

    public static <T> ApiRes<T> ok(String msg, T data) {
        return new ApiRes<>(true, msg, data);
    }

    public static <T> ApiRes<T> fail(String msg) {
        return new ApiRes<>(false, msg, null);
    }
}
