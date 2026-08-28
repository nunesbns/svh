import { Storage } from '../lib/storage';

const storage = new Storage();

// Load logo using chrome.runtime.getURL so it works in extension context
const logoEl = document.getElementById('logo') as HTMLImageElement | null;
if (logoEl) {
  logoEl.src = chrome.runtime.getURL('images/icon128.png');
}

const versionEl = document.getElementById('version');
if (versionEl && typeof chrome !== 'undefined' && chrome.runtime?.getManifest) {
  const manifest = chrome.runtime.getManifest();
  if (manifest?.version) {
    versionEl.textContent = `v${manifest.version}`;
  }
}

function getOriginPattern(input: string): string | null {
  try {
    let testStr = input.trim();
    if (!testStr) return null;
    
    // Convert protocol wildcards
    if (testStr.startsWith('*://')) {
      testStr = 'http://' + testStr.substring(4);
    }
    
    // Replace host wildcards for URL parsing
    const protocolAndRest = testStr.split('://');
    if (protocolAndRest.length === 2) {
      let hostAndPath = protocolAndRest[1];
      const pathIndex = hostAndPath.indexOf('/');
      let host = pathIndex === -1 ? hostAndPath : hostAndPath.substring(0, pathIndex);
      if (host.includes('*')) {
        host = host.replace(/\*/g, 'wildcard-host');
      }
      testStr = protocolAndRest[0] + '://' + host;
    } else {
      // If it doesn't have a protocol, prepend one for parsing
      testStr = 'http://' + testStr;
    }
    
    const url = new URL(testStr);
    const protocol = input.trim().startsWith('*://') ? '*' : url.protocol.replace(':', '');
    
    // WebExtensions Match Patterns do NOT support port numbers (e.g. :8080).
    // Using hostname removes any port and restores wildcard characters.
    const hostname = url.hostname.includes('wildcard-host')
      ? url.hostname.replace(/wildcard-host/g, '*')
      : url.hostname;
    
    return `${protocol}://${hostname}/*`;
  } catch (e) {
    return null;
  }
}

async function registerDynamicContentScript(idePattern: string) {
  try {
    // Unregister first if it exists to avoid conflicts
    try {
      await chrome.scripting.unregisterContentScripts({ ids: ['svh-injector'] });
    } catch (e) {}

    // Register with the new pattern
    await chrome.scripting.registerContentScripts([{
      id: 'svh-injector',
      js: ['content/injector.js'],
      matches: [idePattern],
      allFrames: true,
      runAt: 'document_idle'
    }]);
    console.log(`SVH Options: Dynamically registered content script for ${idePattern}`);
  } catch (err) {
    console.error('SVH Options: Script registration error:', err);
    throw err;
  }
}

async function load() {
  const config = await storage.getConfig();
  (document.getElementById('apiUrl') as HTMLInputElement).value = config.apiUrl;
  (document.getElementById('apiKey') as HTMLInputElement).value = config.apiKey;
  (document.getElementById('idePattern') as HTMLInputElement).value = config.idePattern;
}

document.getElementById('save')?.addEventListener('click', (e) => {
  e.preventDefault();

  const apiUrlVal = (document.getElementById('apiUrl') as HTMLInputElement).value.trim();
  const apiKeyVal = (document.getElementById('apiKey') as HTMLInputElement).value.trim();
  const idePatternVal = (document.getElementById('idePattern') as HTMLInputElement).value.trim();

  const statusEl = document.getElementById('status')!;
  statusEl.className = ''; // Reset classes

  if (!apiUrlVal || !idePatternVal) {
    statusEl.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5" stroke="currentColor" style="width:15px; height:15px; flex-shrink:0;">
        <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      Please enter a valid API URL and IDE Pattern.
    `;
    statusEl.classList.add('visible', 'error');
    return;
  }

  const origins: string[] = [];
  const apiOrigin = getOriginPattern(apiUrlVal);
  if (apiOrigin) origins.push(apiOrigin);
  const ideOrigin = getOriginPattern(idePatternVal);
  if (ideOrigin) origins.push(ideOrigin);
  const uniqueOrigins = [...new Set(origins)];

  // Invoke permissions.request SYNCHRONOUSLY inside the user click handler
  const browserGlobal = (window as any).browser;
  let requestPromise: Promise<boolean>;

  if (typeof browserGlobal !== 'undefined' && browserGlobal.permissions?.request) {
    requestPromise = browserGlobal.permissions.request({ origins: uniqueOrigins }).catch((err: any) => {
      console.warn('SVH Options: browser.permissions.request warning:', err);
      return false;
    });
  } else if (typeof chrome !== 'undefined' && chrome.permissions?.request) {
    requestPromise = new Promise<boolean>((resolve) => {
      chrome.permissions.request({ origins: uniqueOrigins }, (granted) => {
        if (chrome.runtime?.lastError) {
          console.warn('SVH Options: chrome.permissions.request warning:', chrome.runtime.lastError.message);
          resolve(false);
        } else {
          resolve(!!granted);
        }
      });
    });
  } else {
    requestPromise = Promise.resolve(true);
  }

  requestPromise
    .then(async (granted) => {
      if (!granted) {
        statusEl.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5" stroke="currentColor" style="width:15px; height:15px; flex-shrink:0;">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          Permission denied! Host access is required to communicate with the API and capture snapshots.
        `;
        statusEl.classList.add('visible', 'error');
        return;
      }

      // Save config
      await storage.setConfig({
        apiUrl: apiUrlVal,
        apiKey: apiKeyVal,
        idePattern: idePatternVal,
      });

      // Register content scripts for this pattern
      await registerDynamicContentScript(idePatternVal);

      // Notify background worker to refresh its listeners and state
      chrome.runtime.sendMessage({ type: 'CONFIG_UPDATED' }).catch(() => {});

      statusEl.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5" stroke="currentColor" style="width:15px; height:15px; flex-shrink:0;">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
        Settings saved and permissions granted successfully!
      `;
      statusEl.classList.add('visible');
      setTimeout(() => { statusEl.classList.remove('visible'); }, 4000);
    })
    .catch((err: any) => {
      statusEl.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5" stroke="currentColor" style="width:15px; height:15px; flex-shrink:0;">
          <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        Error saving settings: ${err.message || err}
      `;
      statusEl.classList.add('visible', 'error');
    });
});

load();

