package com.autospot;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * AutoSpot Parking Management System — application entry point.
 *
 * Spring Boot scans the com.autospot package and all sub-packages for
 * components, repositories, controllers, and configuration classes.
 */
@SpringBootApplication
public class AutoSpotApplication {

    public static void main(String[] args) {
        SpringApplication.run(AutoSpotApplication.class, args);
    }
}
