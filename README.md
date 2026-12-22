# EduVault — Cross-Platform Department Academic Ecosystem

**Rajarajeswari College of Engineering (RRCE) • Department of Computer Science and Engineering**  
Course Context: `B25IDL108 — Innovation Design Thinking` (Guide: `Prof. S. H.`)

EduVault is a full-stack educational resource vault built across:
1. **Responsive Web Application** (`src/`) — React 19, TypeScript, Vite, Tailwind CSS v4, Three.js 3D hero vault, PDF.js canvas viewer, light/dark/system themes.
2. **Native Android Application** (`android/`) — Kotlin, Jetpack Compose, Material 3 adaptive phone (`NavigationBar`) and tablet (`NavigationRail`) UI, Credential Manager Google Sign-In + Email/Password auth, native `PdfRenderer`, `DownloadManager`, `ActivityResultContracts.GetContent()` uploads, and Firestore offline cache.
3. **Shared Firebase Backend** — Firebase Authentication, Cloud Firestore (named database `ai-studio-eduvaultai-e61e272d-e8de-4723-801c-47d578449a00`), Firebase Storage, and strict role-verified Security Rules (`firestore.rules` + `storage.rules`).
4. **Stateless Express Proxy** (`server.ts`) — `/api/health`, `/api/chat` (server-side Gemini AI tutor/copilot), `/api/compile` (C/C++/Python lab runner), and `/api/convert-pdf` (stateless LibreOffice Office-to-PDF conversion).

---

## 1. Web Application Setup & Local Run

**Prerequisites:** Node.js 22.12+ and npm. Optional runtime executables on `PATH`: `gcc` (C), `g++` (C++), `python3` (Python), `soffice` (LibreOffice for Office-to-PDF preview conversion).

1. Install dependencies:
   ```bash
   npm install
   ```
2. Set `GEMINI_API_KEY` in `.env` (never stored in client code) if running outside AI Studio.
3. Start the server (Vite + Express mounted on port `3000`):
   ```bash
   npm run dev
   ```
4. Build & lint production assets:
   ```bash
   npm run lint
   npm run build
   npm start
   ```

---

## 2. Firebase Configuration Checklist

EduVault provisions project `marklar-breaker-fc43l` and named Firestore database `ai-studio-eduvaultai-e61e272d-e8de-4723-801c-47d578449a00` (configured in `firebase-applet-config.json`).

### Collections & Storage Paths
- Global catalog: `appSettings/global`, `branches`, `subjects`, `resources`, `assignments`, `announcements`, `practiceTests`
- Role management: `admins/{uid}` (bootstrap faculty account: `rajeshsusambhram@gmail.com`)
- User-scoped sync: `users/{uid}`, `users/{uid}/assignmentStates/{assignmentId}`, `users/{uid}/readNotices/{announcementId}`, `bookmarks/{uid}_{resourceId}`, `testAttempts`, `userProgress/{uid}`, `notifications`, `chatHistory`
- File storage (`storage.rules`): `resources/{resourceId}/{fileName}` and `previews/{resourceId}/{fileName}`

### Required Firebase Console Steps (One-Time Manual Activation)
1. **Authentication Providers**: In Firebase Console -> Authentication -> Sign-in method, ensure **Google** and **Email/Password** are enabled.
2. **Firebase Storage Bucket**: In Firebase Console -> Storage, click **Get Started** to initialize `marklar-breaker-fc43l.firebasestorage.app`, and deploy `storage.rules` (`firebase deploy --only storage`).
3. **Firestore Rules**: Already deployed from `/firestore.rules`; review `security_spec.md` and `firestore.rules` before adding additional faculty administrators or rolling out to external domains.

---

## 3. Native Android App Setup (`android/`)

The Android app is written natively in Kotlin + Jetpack Compose under `/android` and connects directly to the same Firebase project and Firestore database as the website.

### Building & Installing an APK in Android Studio
1. Open `/android` in **Android Studio Ladybug (2024.2+)** or newer with JDK 17.
2. Register the Android package **`com.rrce.eduvault`** in Firebase Console -> Project Settings -> Your apps -> Add Android app:
   - Add your debug/release **SHA-1** signing fingerprint (`./gradlew signingReport`) so Credential Manager Google Sign-In succeeds.
   - Download **`google-services.json`** and place it at `/android/app/google-services.json` (see `/android/app/google-services.json.example` for reference).
3. The Express API host URL for **Gemini AI Chat** and **Lab Runner** (`EDUVAULT_API_BASE_URL` in `android/app/build.gradle.kts`) is pre-configured to **`https://eduvault-ai.ai.studio`** (and can also be adjusted anytime inside the Android app's **Settings** tab).
4. Run on emulator/device or generate an APK via **Build -> Build Bundle(s) / APK(s) -> Build APK(s)** (`./gradlew assembleDebug`).

---

## 4. Known Environment Limitations

- **Cloud Container Toolchain**: No Android SDK or Gradle runtime is available inside the AI Studio Linux web container, so `/android` Gradle sync and `.apk` generation must be executed in Android Studio or a CI runner with the Android SDK.
- **Firebase Storage & Email Auth Activation**: Uploading binary documents requires initializing Firebase Storage (`marklar-breaker-fc43l.firebasestorage.app`) and deploying `storage.rules` from the Firebase Console/CLI.
- **Security Audit Reminder**: Review `firestore.rules` and `storage.rules` before opening access beyond the department cohort.
