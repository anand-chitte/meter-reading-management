# Meter Reading Management

A full-stack utility metering application for managing organizational areas, importing monthly meter data, and collecting and reviewing field readings.

## Applications

- **Backend:** Java 17 and Spring Boot REST API for authentication, user and organization management, monthly meter-data uploads, field readings, and review.
- **Web frontend:** React, TypeScript, and Vite application in `src/main/frontend`.
- **Mobile app:** Expo and React Native app in `src/main/mobileapp` for field workers to sync assigned readings, record readings, and submit photos.

## Prerequisites

- Java 17
- PostgreSQL, available at `localhost:5433` with a database named `water-utility` (or update `src/main/resources/application.yaml`)
- Node.js and npm for the web frontend and mobile app
- An S3-compatible service such as RustFS for storing field-reading photos

## Run the backend

Set the database credentials and a private JWT signing secret in your environment. For example, in PowerShell:

```powershell
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = "your-database-password"
$env:JWT_SECRET = "replace-with-a-long-random-secret"
$env:RUSTFS_ACCESS_KEY = "your-storage-access-key"
$env:RUSTFS_SECRET_KEY = "your-storage-secret-key"
.\gradlew.bat bootRun
```

The API listens on port `8081` by default. Configuration is in `src/main/resources/application.yaml`; it also supports `SERVER_PORT`, `JWT_EXPIRATION_MS`, and `JWT_REFRESH_EXPIRATION_MS`. RustFS is expected at `http://localhost:9000` with the `water-utility` bucket by default.

Run backend tests with:

```powershell
.\gradlew.bat test
```

## Run the web frontend

In a separate terminal:

```powershell
cd src/main/frontend
npm ci
npm run dev
```

Vite proxies `/api` requests to `http://localhost:8081`. To use another API base URL, set `VITE_API_BASE_URL` before starting the development server. To create a production build, run `npm run build`; run `npm run lint` for linting.

## Run the mobile app

Copy `src/main/mobileapp/.env.example` to `src/main/mobileapp/.env.local` and set `EXPO_PUBLIC_API_URL` to the backend URL reachable from the device. For a physical device, use your computer's LAN IP address rather than `localhost`.

```powershell
cd src/main/mobileapp
npm ci
npm run start
```

Use the Expo CLI prompts to open the app on a device or emulator. The app also provides `npm run android`, `npm run ios`, and `npm run web` scripts.

## API documentation

With the backend running, Swagger UI is available at [http://localhost:8081/swagger-ui/index.html](http://localhost:8081/swagger-ui/index.html).

## Security notes

- Do not commit `.env` files, passwords, signing secrets, or real meter/customer data. The local `.env.local` file and the sample meter-data spreadsheet are ignored by Git.
- The application creates a default `admin` account with password `admin123` when no admin user exists. Change that password immediately and do not use the default account in a deployed environment.
- Set a unique, strong `JWT_SECRET` and valid database and object-storage credentials outside local development.
