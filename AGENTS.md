# AGENTS: Guidance for AI coding agents working on metering-platform

Checklist
- Understand the architecture (API, security, storage)
- Use the Gradle wrapper to build/run/tests
- Respect project conventions (Lombok, Spring Boot config properties)
- Preserve existing error/response shapes (see GlobalExceptionHandler)

Quick orientation
- Java 17, Spring Boot 4.0.7 (see `build.gradle`). Main entry: `com.metering.platform.MeteringPlatformApplication`.
- Main backend packages live under `src/main/java/com/metering/platform`: `security/`, `user/`, `upload/`, `fieldreading/`, `area/`, `division/`, `zone/`, `common/`, and `exception/`.
- The backend exposes REST APIs in `security/AuthController`, `upload/MonthlyUploadController`, and `fieldreading/FieldReadingController`; the app also has a separate frontend (`src/main/frontend`) and Expo mobile app (`src/main/mobileapp`) that are not part of the Spring Boot server.

Build / run / test (PowerShell)
```
./gradlew.bat build       # compile + tests
./gradlew.bat bootRun    # run the app locally (uses src/main/resources/application.yaml)
./gradlew.bat test        # run unit tests (JUnit Platform)
```
Notes: the project uses the Gradle wrapper. On *nix replace `./gradlew` if needed.

Configuration & environment
- `src/main/resources/application.yaml` contains defaults used in local dev:
  - Server port: `SERVER_PORT` or default 8081
  - Postgres URL and credentials: `DB_USERNAME`/`DB_PASSWORD` (default local PostgreSQL on `localhost:5433`)
  - JWT settings: `jwt.secret`, `jwt.expiration-ms`, `jwt.refresh-expiration-ms`
  - multipart file limits: max-file-size / max-request-size = 5MB
  - `rustfs` settings used by field-reading photo storage: endpoint, access-key, secret-key, region, bucket
- `RoleAndAdminInitializer` seeds default roles (`ROLE_ADMIN`, `ROLE_USER`) and an admin login (`admin` / `admin123`) on startup when the database is empty.

Storage integration (S3 compatible)
- `FieldReadingStorageConfig` creates the AWS SDK v2 `S3Client` using `FieldReadingStorageProperties` and enables path-style access (`serviceConfiguration(...pathStyleAccessEnabled(true))`).
- `FieldReadingManagerReviewService` stores uploaded review photos under keys like `field-reading-reviews/{fieldReadingId}/{uuid}.jpg` and deletes replaced objects after commit.
- `FieldReadingPhotoService` and `FieldReadingController` expose photo retrieval via the same S3-backed object keys.
- The project also has an Excel import flow in `upload/MonthlyUploadService` that parses monthly meter data files, validates required headers, checks duplicate periods, and finalizes uploads once duplicate rows are resolved.

Security & auth patterns
- Security is configured in `security/SecurityConfig.java`:
  - Stateless JWT-based security; `JwtAuthenticationFilter` is inserted before `UsernamePasswordAuthenticationFilter` when present.
  - Public endpoints: `/api/auth/**`, `/h2-console/**`, `/swagger-ui.html`, `/swagger-ui/**`, `/v3/api-docs/**`.
- `security/AuthController.java` shows flows: `/register`, `/login` (returns access token + refresh token), `/refresh`, `/logout`.
- Default auth status codes are still the practical contract: `401` for invalid credentials, `403` for invalid/expired refresh token, and `404` when the user cannot be loaded after login.
- `UserService` + `RefreshTokenService` + `JwtService` are the key classes for password, token, and refresh-token handling.

Error handling conventions
- Validation errors: `exception/GlobalException.java` overrides `handleMethodArgumentNotValid(...)` and returns a `Map<String,String>` keyed by field name.
- Other errors: `common/ErrorResponseDto.java` has fields `{ apiPath, errorCode, errorMessage, errorTime }` and is produced by the global exception handler.
- `ResponseStatusException` is used throughout services (`FieldReadingService`, `MonthlyUploadService`, `FieldReadingManagerReviewService`) for domain-level validation and HTTP status mapping; preserve those status codes and messages when extending those flows.

Testing & patterns to follow
- Tests use JUnit 5 + Mockito + Spring MockMvc (see `src/test/java/.../FieldReadingControllerTest.java` and `MonthlyUploadControllerTest.java`). Prefer `MockMvcBuilders.standaloneSetup(...)` for small controller tests already used here.
- Most controller tests instantiate the controller directly with mocks, then assert the request path, status code, and JSON fields.
- Lombok is used extensively (`@Data`, `@RequiredArgsConstructor`, `@AllArgsConstructor`, `@Builder`, `@Slf4j`); generated code is assumed by the project. Ensure annotation processing is enabled in IDE or CI.

Files worth opening first
- `build.gradle` (toolchain, deps)
- `src/main/resources/application.yaml` (defaults + limits)
- `src/main/java/com/metering/platform/fieldreading/FieldReadingStorageConfig.java` and `FieldReadingStorageProperties.java` (S3/photo storage)
- `src/main/java/com/metering/platform/security/SecurityConfig.java` + `security/AuthController.java` (auth flows)
- `src/main/java/com/metering/platform/upload/MonthlyUploadController.java` + `MonthlyUploadService.java` (Excel upload workflow)
- `src/main/java/com/metering/platform/fieldreading/FieldReadingController.java` + `FieldReadingManagerReviewService.java` (review/photos)
- `src/main/java/com/metering/platform/exception/GlobalException.java` and `src/main/java/com/metering/platform/common/ErrorResponseDto.java` (error contract)
- `src/main/java/com/metering/platform/security/RoleAndAdminInitializer.java` (seed roles/admin)

Agent-specific tips
- When adding endpoints that accept files or photos, respect the 5MB limit and keep storage keys deterministic/safe; review code uses `UUID.randomUUID()` or timestamp-style naming patterns for object keys and rejects unsupported MIME types.
- When working on Excel uploads, validate the exact required headers in `MonthlyUploadService.REQUIRED_HEADERS` and keep duplicate-period / zone validation behavior consistent with existing checks.
- The root backend is separate from the frontend and mobile app; do not assume a single app build or shared package structure across those directories.
- Preserve the public API shape used by the server (`Map<String,String>` validation responses and `ErrorResponseDto`), and preserve the auth status semantics used by `AuthController` and `FieldReadingManagerReviewService`.

If you need more context
- Ask for which package you want worked on (security, storage, upload workflow, field readings, or frontend/mobile). I will open the related files and produce a focused plan + edits.

-- end of agent guidance

