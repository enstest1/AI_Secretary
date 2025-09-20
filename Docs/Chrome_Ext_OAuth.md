Below is a battle-tested recipe for wiring a Manifest-V3 Chrome extension to Google Calendar and OneDrive / Microsoft 365 with OAuth 2.0.
It uses the official chrome.identity.launchWebAuthFlow() flow, which is the only method Google still recommends for extensions. You can hand-code it or let Cursor/CodeGen scaffold the fetch calls, but the redirect-URI & token-storage pattern must look exactly like this.

1 | Register both providers with the special chromiumapp.org redirect
Provider	Console steps	Redirect URI to add
Google	Google Cloud → APIs & Services → Credentials → “OAuth client ID” → Application type = Chrome app → paste extension ID	https://<EXTENSION_ID>.chromiumapp.org/
Microsoft 365 / OneDrive	Azure Portal → App registrations → New App → “Single-page app” platform	https://<EXTENSION_ID>.chromiumapp.org/auth

chrome.identity.getRedirectURL() will later generate the exact same pattern. 
developer.chrome.com

2 | Build the PKCE authorisation URL
Google Calendar example (in background.js)
js
Copy
Edit
const redirect = chrome.identity.getRedirectURL();
const state    = crypto.randomUUID();
const codeVerifier  = crypto.randomUUID().replace(/-/g,"");
const codeChallenge = await sha256B64Url(codeVerifier); // helper

const authURL =
  "https://accounts.google.com/o/oauth2/v2/auth" +
  `?client_id=${GOOGLE_CLIENT_ID}` +
  `&redirect_uri=${encodeURIComponent(redirect)}` +
  "&response_type=code" +
  "&access_type=offline" +                // → refresh_token
  "&prompt=consent" +
  "&scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fcalendar" +
  `&state=${state}` +
  "&code_challenge_method=S256" +
  `&code_challenge=${codeChallenge}`;
(Same idea for OneDrive, just use https://login.microsoftonline.com/common/oauth2/v2.0/authorize and Graph scopes Files.Read offline_access).

3 | Kick off the flow
js
Copy
Edit
chrome.identity.launchWebAuthFlow(
  { url: authURL, interactive: true },
  async (redirectUri /* e.g. https://<id>.chromiumapp.org/?code=… */) => {
    if (chrome.runtime.lastError || !redirectUri) {
      return console.error("OAuth failed", chrome.runtime.lastError);
    }
    const url = new URL(redirectUri);
    if (url.searchParams.get("state") !== state) return;      // CSRF check

    const code = url.searchParams.get("code");
    await exchangeCodeForTokens(code, codeVerifier);          // ⇣ next step
  }
);
4 | Exchange code → tokens
js
Copy
Edit
async function exchangeCodeForTokens(code, verifier) {
  const data = new URLSearchParams({
    code,
    client_id: GOOGLE_CLIENT_ID,
    code_verifier: verifier,
    redirect_uri: chrome.identity.getRedirectURL(),
    grant_type: "authorization_code"
  });

  const r = await fetch("https://oauth2.googleapis.com/token", {
    method:"POST", body:data
  }).then(r=>r.json());

  // r = { access_token, refresh_token, expires_in, ... }
  chrome.storage.local.set({ googleTokens: r });
}
Microsoft token endpoint:
https://login.microsoftonline.com/common/oauth2/v2.0/token (same payload keys). 
learn.microsoft.com

5 | Silent refresh every 45 min
js
Copy
Edit
chrome.alarms.create("refreshGoogle", { periodInMinutes: 45 });

chrome.alarms.onAlarm.addListener(async a => {
  if (a.name !== "refreshGoogle") return;
  const { googleTokens } = await chrome.storage.local.get("googleTokens");
  if (!googleTokens?.refresh_token) return;

  const data = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    grant_type: "refresh_token",
    refresh_token: googleTokens.refresh_token
  });

  const r = await fetch("https://oauth2.googleapis.com/token", {
    method:"POST", body:data
  }).then(r=>r.json());

  if (r.access_token) {
    chrome.storage.local.set({ googleTokens: { ...googleTokens, ...r } });
  }
});
(Do the same for the Microsoft refresh endpoint.)

6 | Use the tokens
js
Copy
Edit
async function listCalendarEvents() {
  const { googleTokens } = await chrome.storage.local.get("googleTokens");
  const r = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=3",
    { headers: { Authorization: `Bearer ${googleTokens.access_token}` } }
  );
  const json = await r.json();
  console.log("Next events:", json.items);
}
7 | Templates / samples you can copy
Sample	What’s useful	Note
Chrome Identity Sample (Google repo)	Minimal MV3 code for launchWebAuthFlow + PKCE	Works out of the box for Google scopes.
microsoft-authentication-library-for-js / SPA	Shows PKCE + redirect for browser; flip redirect URI to chromiumapp.org	Ignore full MSAL if you want lightweight fetch style.
Edge OneDrive Picker Sample	Clear Graph scopes & token exchange	Same endpoints used here.

(Search “chrome-extensions-samples identity” on GitHub or use Copilot/Cursor to strip down.) 
xiegerts.com
github.com
stackoverflow.com

8 | Why this pattern is safest
MV3-approved (launchWebAuthFlow) — no deprecated Chrome App APIs.

PKCE — no client secret baked into the extension.

Refresh tokens stored locally — no server round-trip needed for calendar reads if you stay extension-only.

Same redirect pattern works for Apple MLX desktop app later; just swap chrome.identity for ASWebAuthenticationSession.

TL;DR
Add the https://<EXTENSION_ID>.chromiumapp.org/* redirect URI in both Google and Azure portals.

Use chrome.identity.getRedirectURL() + launchWebAuthFlow() with PKCE.

Exchange the code for access + refresh tokens in a background service-worker.

Refresh tokens silently via chrome.alarms.

Store everything in chrome.storage.local; switch to mem0/cloud later if you need multi-device sync.

CodeGen/Cursor can help scaffold, but these five immutable steps (redirect URI, PKCE, code exchange, local token store, silent refresh) are what make the OAuth dance rock-solid.