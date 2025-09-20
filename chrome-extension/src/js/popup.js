console.log('Popup JS loaded');
/**
 * Secretary AI Chrome Extension - Modern Popup Script
 * Handles WhatsApp verification and OAuth connect in the new glassmorphism popup UI.
 */

import '../css/main.css';

// --- DOM Element References ---
let waInput, waVerifyBtn, codeWrap, waCodeInput, waConfirmBtn, authStatus, iti;
let googleBtn, msBtn;

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  waitForIntlTelInput(initialize);
});

function waitForIntlTelInput(cb) {
  if (typeof window.intlTelInput === "function") {
    cb();
  } else {
    setTimeout(() => waitForIntlTelInput(cb), 50);
  }
}

async function initialize() {
  console.log('Initializing popup...');
  mapDOMElements();
  initializeWhatsAppInput();
  addEventListeners();
  await checkAuthentication();
  console.log('Popup initialization complete');
}

// Map only the elements present in the new UI
function mapDOMElements() {
  console.log('Mapping DOM elements...');
  googleBtn = document.getElementById('google-btn');
  msBtn = document.getElementById('ms-btn');
  waInput = document.getElementById('wa-input');
  waVerifyBtn = document.getElementById('wa-verify-btn');
  codeWrap = document.getElementById('code-wrap');
  waCodeInput = document.getElementById('wa-code');
  waConfirmBtn = document.getElementById('wa-confirm-btn');
  authStatus = document.getElementById('auth-status');
  
  console.log('Found elements:', {
    googleBtn: !!googleBtn,
    msBtn: !!msBtn,
    waInput: !!waInput,
    waVerifyBtn: !!waVerifyBtn,
    codeWrap: !!codeWrap,
    waCodeInput: !!waCodeInput,
    waConfirmBtn: !!waConfirmBtn,
    authStatus: !!authStatus
  });
}

// Initialize intl-tel-input for WhatsApp phone input
function initializeWhatsAppInput() {
  iti = window.intlTelInput(waInput, {
    initialCountry: "auto",
    geoIpLookup: function(callback) {
      fetch('https://ipinfo.io/json', { headers: {} })
        .then(res => res.json())
        .then(data => callback(data.country))
        .catch(() => callback('us'));
    },
    utilsScript: "lib/utils.js",
  });
}

// Add event listeners for OAuth and WhatsApp actions
function addEventListeners() {
  googleBtn.addEventListener('click', () => handleOAuthConnect('google'));
  msBtn.addEventListener('click', () => handleOAuthConnect('microsoft'));
  waVerifyBtn.addEventListener('click', handleWhatsAppSubmit);
  waConfirmBtn.addEventListener('click', handleVerificationSubmit);
}

// Check if user is already authenticated (WhatsApp)
async function checkAuthentication() {
  const { userId, whatsAppNumber, connectedServices } = await chrome.storage.local.get(['userId', 'whatsAppNumber', 'connectedServices']);
  if (userId && whatsAppNumber) {
    updateAuthStatus(`Connected as ${whatsAppNumber}`, 'success');
    waInput.value = whatsAppNumber;
    waVerifyBtn.textContent = "Connected";
    waVerifyBtn.classList.add('success');
    waVerifyBtn.disabled = true;
    iti.setNumber(whatsAppNumber);
    
    // Show connected services status
    if (connectedServices) {
      showConnectedServices(connectedServices);
    }
  }
}

// Handle OAuth connect for Google/Microsoft
async function handleOAuthConnect(service) {
  const { userId } = await chrome.storage.local.get('userId');
  if (!userId) {
    updateAuthStatus('Please verify your WhatsApp number first to link services.', 'error', true);
    return;
  }
  
  updateAuthStatus(`Connecting to ${service}...`, 'info');
  
  try {
    const API_BASE_URL = 'http://localhost:3000';
    const response = await fetch(`${API_BASE_URL}/api/oauth/${service}/auth?userId=${userId}`);
    
    if (!response.ok) {
      throw new Error(`Failed to get ${service} auth URL`);
    }
    
    const data = await response.json();
    const authUrl = data.authUrl;
    
    if (!authUrl) {
      throw new Error(`No auth URL received from ${service}`);
    }
    
    // Open the actual OAuth provider page
    window.open(authUrl, '_blank');
    
    updateAuthStatus(`Redirecting to ${service}...`, 'info');
  } catch (error) {
    console.error(`OAuth ${service} error:`, error);
    updateAuthStatus(`Failed to connect to ${service}. Please try again.`, 'error', true);
  }
}

// Show connected services status
function showConnectedServices(services) {
  const statusRow = document.getElementById('status-row');
  if (!statusRow) return;
  
  statusRow.innerHTML = '';
  statusRow.classList.remove('hidden');
  
  services.forEach(service => {
    const serviceSpan = document.createElement('span');
    serviceSpan.className = 'flex items-center gap-1 text-sm text-white/80';
    serviceSpan.innerHTML = `
      <svg class="h-4 w-4 text-green-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" fill="none"/>
        <path d='M16 8l-5.333 5.333L8 12' stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      ${service.charAt(0).toUpperCase() + service.slice(1)}
    `;
    statusRow.appendChild(serviceSpan);
  });
}

// Handle WhatsApp verification code request
async function handleWhatsAppSubmit() {
  if (!iti.isValidNumber()) {
    updateAuthStatus('Please enter a valid phone number.', 'error');
    return;
  }
  const whatsappNumber = iti.getNumber(); // E.164 format
  updateAuthStatus('Generating verification code...', 'info');
  waVerifyBtn.disabled = true;

  try {
    // Send verification code to WhatsApp (generates code and sends in one step)
    updateAuthStatus('Sending code to your WhatsApp...', 'info');
    const sendRes = await fetch(`http://localhost:3000/api/whatsapp/send-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ waId: whatsappNumber })
    });
    if (!sendRes.ok) throw new Error('Failed to send verification message.');
    
    const { code, tempUserId } = await sendRes.json();

    // Store code and number for verification step
    await chrome.storage.local.set({ verificationCode: code, tempUserId, numberToVerify: whatsappNumber });

    // Show the code input field
    codeWrap.style.display = 'block';
    codeWrap.classList.remove('hidden');
    updateAuthStatus('Code sent! Please enter it below.', 'success');
  } catch (error) {
    updateAuthStatus(error.message, 'error');
    waVerifyBtn.disabled = false;
  }
}

// Handle WhatsApp code verification
async function handleVerificationSubmit() {
  const enteredCode = waCodeInput.value.trim();
  const { verificationCode, numberToVerify } = await chrome.storage.local.get(['verificationCode', 'numberToVerify']);

  if (enteredCode !== verificationCode) {
    updateAuthStatus('Invalid code. Please try again.', 'error');
    return;
  }

  updateAuthStatus('Verifying your number...', 'info');

  try {
    const verifyRes = await fetch(`http://localhost:3000/api/whatsapp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: enteredCode, waId: numberToVerify })
    });
    if (!verifyRes.ok) {
      const errData = await verifyRes.json();
      throw new Error(errData.error || 'Verification failed.');
    }
    const { userId } = await verifyRes.json();
    await chrome.storage.local.set({ userId, whatsAppNumber: numberToVerify });
    await chrome.storage.local.remove(['verificationCode', 'tempUserId', 'numberToVerify']);
    updateAuthStatus('Verification successful! You can now connect services.', 'success');
    codeWrap.style.display = 'none';
    codeWrap.classList.add('hidden');
    waVerifyBtn.textContent = "Connected";
    waVerifyBtn.classList.add('success');
    waVerifyBtn.disabled = true;
  } catch (error) {
    updateAuthStatus(error.message, 'error');
  }
}

// Update the status message for user feedback
function updateAuthStatus(message, type = 'info', autoHide = false) {
  authStatus.textContent = message;
  authStatus.className = `status status-${type}`;
  
  // Auto-hide error messages after 5 seconds
  if (autoHide && type === 'error') {
    setTimeout(() => {
      authStatus.textContent = '';
      authStatus.className = 'status';
    }, 5000);
  }
} 