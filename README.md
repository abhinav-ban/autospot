# AutoSpot — Smart Parking Management System

A full-stack parking management system built with Spring Boot (Java 21) and a
vanilla HTML/CSS/JS frontend served as static files from the same server.

---

## Project Structure

```
autospot/
├── pom.xml
├── .gitignore
├── README.md
│
└── src/main/
    ├── java/com/autospot/
    │   ├── AutoSpotApplication.java          # Spring Boot entry point
    │   │
    │   ├── config/
    │   │   └── CorsConfig.java               # Global CORS filter
    │   │
    │   ├── model/
    │   │   ├── ApiRes.java                   # Generic JSON response wrapper
    │   │   ├── RegisteredUser.java           # User record
    │   │   ├── ParkingSession.java           # Session record
    │   │   ├── FareBreakdown.java            # Checkout result
    │   │   └── SlotStatus.java               # Real-time slot snapshot
    │   │
    │   ├── repository/
    │   │   ├── DbInit.java                   # Schema creation and migrations
    │   │   └── ParkingRepository.java        # All SQL queries (no business logic)
    │   │
    │   ├── service/
    │   │   └── ParkingService.java           # All business logic and calculations
    │   │
    │   └── controller/
    │       ├── PublicController.java         # /api/* (vehicle owner endpoints)
    │       └── AdminController.java          # /api/admin/* (admin endpoints)
    │
    └── resources/
        ├── application.properties            # Non-sensitive config (committed)
        ├── application-local.properties      # DB credentials (NOT committed)
        ├── application-local.properties.example  # Template for local setup
        │
        └── static/                           # Frontend (served by Spring Boot)
            ├── index.html                    # HTML structure only
            ├── css/
            │   └── app.css                   # All styles and theme tokens
            └── js/
                └── app.js                    # All frontend logic
```

---

## Prerequisites

| Tool        | Version   |
|-------------|-----------|
| Java        | 21+       |
| Maven       | 3.8+      |
| MySQL       | 8.0+      |

---

## Setup

### 1. Clone the repository

```bash
git clone https://github.com/your-org/autospot.git
cd autospot
```

### 2. Configure your database credentials

Copy the example config file and fill in your MySQL password:

```bash
cp src/main/resources/application-local.properties.example \
   src/main/resources/application-local.properties
```

Open `src/main/resources/application-local.properties` and set:

```properties
spring.datasource.url=jdbc:mysql://localhost:3306/autospot?createDatabaseIfNotExist=true&serverTimezone=UTC
spring.datasource.username=root
spring.datasource.password=your_actual_password_here
```

This file is excluded from version control by `.gitignore`. Never commit it.

### 3. Start MySQL

Ensure MySQL is running on `localhost:3306`. The application creates the
`autospot` database and all tables automatically on first startup.

### 4. Run the application

```bash
mvn spring-boot:run
```

The server starts on **http://localhost:8080**.

Open a browser and navigate to **http://localhost:8080** to access the UI.

---

## Default Credentials

| Role       | Username | Password  |
|------------|----------|-----------|
| Superadmin | admin    | admin123  |

Change the default password immediately after first login via the Admin
Accounts page.

---

## API Reference

### Public endpoints

| Method | Path                    | Description                        |
|--------|-------------------------|------------------------------------|
| POST   | /api/auth/login         | Admin sign-in                      |
| GET    | /api/user/exists/{carNo}| Check if vehicle is registered     |
| POST   | /api/user/register      | Register new user and assign slot  |
| POST   | /api/user/checkin       | Returning user check-in            |
| POST   | /api/user/checkout      | Calculate fare and close session   |
| GET    | /api/status             | Real-time slot availability        |
| GET    | /api/session/{carNo}    | Active session for a vehicle       |

### Admin endpoints

| Method | Path                    | Description                  |
|--------|-------------------------|------------------------------|
| GET    | /api/admin/users        | All registered users         |
| DELETE | /api/admin/users/{id}   | Remove a user                |
| GET    | /api/admin/sessions     | All parking sessions         |
| GET    | /api/admin/admins       | All admin accounts           |
| POST   | /api/admin/admins       | Create admin account         |
| DELETE | /api/admin/admins/{id}  | Remove admin account         |
| GET    | /api/admin/config       | System configuration         |
| POST   | /api/admin/config       | Update configuration         |
| GET    | /api/admin/stats        | Dashboard statistics         |

---

## Fare Rules

- **Standard users** — charged at `rate_per_hour` from the config.
- **Saved users** — charged at `rate_per_hour` with `saved_discount_pct` applied.
- **Premium members** — charged at `premium_rate` from the config. The saved
  discount does not apply on top of the premium rate.
- Minimum charge is always 15 minutes regardless of actual duration.

---

## Configuration Values (admin-editable at runtime)

| Field              | Default | Description                        |
|--------------------|---------|------------------------------------|
| total_slots        | 20      | Total parking spaces               |
| rate_per_hour      | $5.00   | Standard hourly rate               |
| saved_discount_pct | 20      | Saved user discount percentage     |
| premium_rate       | $8.00   | Premium member hourly rate         |

These can be changed live from the System Config page in the admin dashboard
without restarting the server.

---

## Building a JAR

```bash
mvn clean package -DskipTests
java -jar target/autospot-1.0.0.jar
```

Set the database password via an environment variable instead of editing the
properties file:

```bash
java -jar target/autospot-1.0.0.jar \
  --spring.datasource.password=your_password
```
