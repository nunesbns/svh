# SVH Browser Extension (Chrome & Firefox)

This is the browser extension for the Scriptcase Versioning Hub (SVH). It intercepts code changes in the Scriptcase IDE and sends them to the central API Hub.

## 🚀 Features

- **Automatic Capture**: Detects saves in the Scriptcase IDE (Ctrl+S, button clicks).
- **Context Awareness**: Automatically identifies the project, application, and user.
- **Timeline Sidebar**: View history and diffs directly within the Scriptcase IDE.
- **One-Click Restore**: Restore previous versions of events and libraries.
- **Check Syntax**: Validate the PHP code currently on screen. Opens a dialog detailing syntax validation results and lets you jump directly to the line of the error in the editor.
- **Code Formatter**: Formats the editor code in place according to PSR-12 standard styling using Pint on the backend.
- **Offline Sync**: Queues snapshots if the API is temporarily unreachable.

## 🛠️ Tech Stack

- **Platform**: Manifest V3 (Chrome & Firefox)
- **Language**: TypeScript
- **UI Framework**: Preact + Tailwind CSS
- **Bundler**: esbuild

## 📦 Setup & Development

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Build the Extension**:
   Build both Chrome and Firefox versions:
   ```bash
   npm run build
   ```
   Or target a specific browser:
   ```bash
   npm run build:chrome   # Outputs to dist/chrome
   npm run build:firefox  # Outputs to dist/firefox
   ```

   For development (watch mode):
   ```bash
   npm run watch          # Watch both
   npm run watch:chrome   # Watch Chrome only
   npm run watch:firefox  # Watch Firefox only
   ```

3. **Load into Chrome**:
   - Open Chrome and navigate to `chrome://extensions/`.
   - Enable **Developer mode** (toggle in the top-right corner).
   - Click **Load unpacked** and select the `dist/chrome` folder inside the `svh-extension` directory.

4. **Load into Firefox**:
   - Open Firefox and navigate to `about:debugging#/runtime/this-firefox`.
   - Click **Load Temporary Add-on...** (Carregar extensão temporária...).
   - Select the `manifest.json` file inside the `dist/firefox` folder.

5. **Configuration**:
   - Click the extension icon in your browser toolbar and go to **Options** / **Settings**.
   - Set the **API URL** (e.g., `http://localhost:8080`) and your **API Key** (generated in the SVH Admin Panel).
