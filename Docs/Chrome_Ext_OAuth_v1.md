Below is a surgical refresh plan that (a) merges options.html + popup.html into one slick screen, (b) adds brand-correct Google/Microsoft buttons, (c) keeps the WhatsApp onboarding on the same panel, and (d) requires only small tweaks to your existing JS.

1 | Directory & Manifest tweaks
Old	New
public/popup.html & public/options.html	public/index.html (single UI)
manifest.action.default_popup:"popup.html"	"default_popup":"index.html"
keep options_page or remove it (the index now covers settings)	

2 | HTML skeleton (public/index.html)
html
Copy
Edit
<!doctype html>
<html>
<head>
  <title>Secretary AI</title>
  <link rel="stylesheet" href="../src/css/main.css" />
</head>
<body>

  <!-- 1. Brand OAuth buttons & WhatsApp field -->
  <section id="auth-layout">
    <h3>Connect your services</h3>

    <button id="google-btn"   class="oauth-btn google">
      <img src="../icons/google.svg" /> Continue with Google
    </button>

    <button id="ms-btn"       class="oauth-btn microsoft">
      <img src="../icons/microsoft.svg" /> Sign in with Microsoft
    </button>

    <hr/>

    <label for="wa-input">WhatsApp number</label>
    <input id="wa-input" type="tel" placeholder="+1 234 567 8901" />
    <button id="wa-send" class="primary">Verify number</button>

    <div id="code-wrap" style="display:none;">
      <input id="wa-code" maxlength="6" placeholder="123456" />
      <button id="wa-verify" class="primary">Confirm</button>
    </div>

    <p id="auth-status" class="tiny"></p>
  </section>

  <!-- 2. Note-taking view (hidden until auth passes) -->
  <section id="notes-layout" style="display:none;">
    <h3>Add a quick note</h3>
    <textarea id="note-box" placeholder="Type note…"></textarea>
    <button id="note-save" class="primary">Save note</button>

    <div class="inline-actions">
      <span>Google&nbsp;</span><span id="google-chip" class="chip"></span>
      <span>OneDrive&nbsp;</span><span id="ms-chip"     class="chip"></span>
    </div>

    <button id="open-settings" class="link-btn">🔧 Settings</button>
    <p id="status-msg" class="tiny"></p>
  </section>

  <script type="module" src="../src/js/popup.js"></script>
</body>
</html>
3 | Modern button & chip CSS (src/css/main.css additions)
css
Copy
Edit
/* brand OAuth buttons */
.oauth-btn {
  width:100%; display:flex; align-items:center; gap:8px;
  border-radius:24px; font-weight:500; padding:10px 12px;
  border:1px solid #ccc; background:#fff; cursor:pointer;
}
.oauth-btn img { width:20px; height:20px; }
.oauth-btn.google     { border-color:#dadce0; }
.oauth-btn.google:hover{ box-shadow:0 1px 3px rgba(60,64,67,.3); }

.oauth-btn.microsoft  { border-color:#c3c3c3; }
.oauth-btn.microsoft:hover{ box-shadow:0 1px 3px rgba(0,0,0,.2); }

/* chips that show “Connected” / “Not connected” */
.chip{
  padding:2px 8px; border-radius:12px; font-size:12px;
  background:#ffedf0; color:#d93025;   /* red = not connected  */
}
.chip.ok{ background:#e6f4ea; color:#137333; } /* green */

.primary{ background:#0052cc;color:#fff;border-radius:4px; }
.link-btn{ background:none;border:none;color:#0052cc;padding:0;margin-top:10px;cursor:pointer }

.tiny{font-size:12px;margin-top:6px}
hr{border:0;border-top:1px solid #e0e0e0;margin:18px 0}
(You may embed Google & Microsoft SVG logos into /icons/. Most brand-guideline kits supply a 24×24 mono or colored icon.)

4 | popup.js (what changes)
Kill duplicated DOM look-ups for two pages—only one layout now.

Update selectors to new IDs (google-btn, ms-btn, etc.).

Toggle views with:

js
Copy
Edit
function showMain() {
  document.getElementById('auth-layout').style.display='none';
  document.getElementById('notes-layout').style.display='block';
}
OAuth chips:

js
Copy
Edit
function setChip(service, connected){
  const el = document.getElementById(`${service}-chip`);
  el.textContent = connected? 'Connected':'Not connected';
  el.classList.toggle('ok', connected);
}
Remove options.html calls: chrome.runtime.openOptionsPage() now simply scrolls to a Settings subsection inside the same page (or open a new tab with chrome.tabs.create({url:'index.html#settings'})).

Everything else—API URLs, WhatsApp verification logic—stays the same.

5 | Moving options.js logic
Copy the updateServiceStatus, handleOAuthConnect/Disconnect helpers into popup.js and call them on DOMContentLoaded() so chips instantly show status.

6 | Assets & icons
File	Purpose
/icons/google.svg	Google 4-color ‘G’
/icons/microsoft.svg	4-square logo
(optional) /icons/wa.svg	small WhatsApp logo to prefix the phone field

SVGs keep the package small and render crisply at any DPI.

Result
All onboarding (Google / OneDrive / WhatsApp) appears in a single, modern, 300 px-wide card.

Round, brand-compliant buttons reassure users they’re using official OAuth.

Chips give an immediate “green = connected” cue inside the note view.

No extra options page—everything is one click away in the popup.

Copy the snippets above, replace the IDs in your existing JS, and you’ll have a clean, contemporary UX without rewriting the extension’s core logic.