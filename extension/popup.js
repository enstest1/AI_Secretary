// Configuration
const API_BASE_URL = 'https://api.secretary.ai';

// State management
let currentUser = null;
let linkCodeTimer = null;
let linkCodeExpiry = null;

// DOM elements
const elements = {
  loading: document.getElementById('loading'),
  error: document.getElementById('error'),
  success: document.getElementById('success'),
  errorMessage: document.getElementById('error-message'),
  successMessage: document.getElementById('success-message'),
  linkCodeSection: document.getElementById('link-code-section'),
  userDashboard: document.getElementById('user-dashboard'),
  linkCode: document.getElementById('link-code'),
  timer: document.getElementById('timer'),
  refreshCode: document.getElementById('refresh-code'),
  userWaId: document.getElementById('user-wa-id'),
  userLinkedDate: document.getElementById('user-linked-date'),
  userTimezone: document.getElementById('user-timezone'),
  googleStatus: document.getElementById('google-status'),
  microsoftStatus: document.getElementById('microsoft-status'),
  googleText: document.getElementById('google-text'),
  microsoftText: document.getElementById('microsoft-text'),
  connectGoogle: document.getElementById('connect-google'),
  connectMicrosoft: document.getElementById('connect-microsoft'),
  sendSummary: document.getElementById('send-summary'),
  disconnectAccount: document.getElementById('disconnect-account'),
  timezoneSelect: document.getElementById('timezone-select'),
  saveSettings: document.getElementById('save-settings'),
};

// Utility functions
function showElement(element) {
  element?.classList.remove('hidden');
}

function hideElement(element) {
  element?.classList.add('hidden');
}

function showError(message) {
  elements.errorMessage.textContent = message;
  showElement(elements.error);
  setTimeout(() => hideElement(elements.error), 5000);
}

function showSuccess(message) {
  elements.successMessage.textContent = message;
  showElement(elements.success);
  setTimeout(() => hideElement(elements.success), 3000);
}

async function apiCall(endpoint, options = {}) {
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });

    if (!response.ok) {
      throw new Error(`API call failed: ${response.status} ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('API call error:', error);
    throw error;
  }
}

// Link code management
async function generateLinkCode() {
  try {
    const data = await apiCall('/api/link-code', { method: 'POST' });
    
    elements.linkCode.textContent = data.linkCode;
    linkCodeExpiry = new Date(Date.now() + data.expiresIn * 1000);
    
    // Store in chrome storage for persistence
    await chrome.storage.local.set({
      linkCode: data.linkCode,
      linkCodeExpiry: linkCodeExpiry.toISOString(),
    });
    
    startTimer();
    showSuccess('New link code generated!');
  } catch (error) {
    showError('Failed to generate link code. Please try again.');
  }
}

function startTimer() {
  if (linkCodeTimer) {
    clearInterval(linkCodeTimer);
  }

  linkCodeTimer = setInterval(() => {
    if (!linkCodeExpiry) return;

    const now = new Date();
    const timeLeft = linkCodeExpiry - now;

    if (timeLeft <= 0) {
      elements.timer.textContent = 'Code expired';
      clearInterval(linkCodeTimer);
      elements.linkCode.textContent = '------';
      return;
    }

    const minutes = Math.floor(timeLeft / 60000);
    const seconds = Math.floor((timeLeft % 60000) / 1000);
    elements.timer.textContent = `Expires in: ${minutes}:${seconds.toString().padStart(2, '0')}`;
  }, 1000);
}

// User management
async function checkUserStatus() {
  try {
    // Try to get stored WhatsApp ID
    const stored = await chrome.storage.local.get(['whatsappId']);
    
    if (!stored.whatsappId) {
      showLinkCodeSection();
      return;
    }

    const data = await apiCall(`/api/user/${stored.whatsappId}/status`);
    
    if (data.linked) {
      currentUser = data.user;
      await loadUserDashboard();
    } else {
      showLinkCodeSection();
    }
  } catch (error) {
    console.error('Error checking user status:', error);
    showLinkCodeSection();
  }
}

function showLinkCodeSection() {
  hideElement(elements.loading);
  hideElement(elements.userDashboard);
  showElement(elements.linkCodeSection);
  
  // Check for existing link code
  chrome.storage.local.get(['linkCode', 'linkCodeExpiry']).then((stored) => {
    if (stored.linkCode && stored.linkCodeExpiry) {
      const expiry = new Date(stored.linkCodeExpiry);
      if (expiry > new Date()) {
        elements.linkCode.textContent = stored.linkCode;
        linkCodeExpiry = expiry;
        startTimer();
        return;
      }
    }
    
    // Generate new code if none exists or expired
    generateLinkCode();
  });
}

async function loadUserDashboard() {
  hideElement(elements.loading);
  hideElement(elements.linkCodeSection);
  showElement(elements.userDashboard);
  
  // Update user info
  elements.userWaId.textContent = currentUser.waId.replace(/^(\d{1,3})/, '$1***');
  elements.userLinkedDate.textContent = new Date(currentUser.linkedSince).toLocaleDateString();
  elements.userTimezone.textContent = currentUser.timezone;
  elements.timezoneSelect.value = currentUser.timezone;
  
  // Check connection status
  await updateConnectionStatus();
}

async function updateConnectionStatus() {
  try {
    const data = await apiCall(`/oauth/status/${currentUser.id}`);
    
    // Update Google status
    if (data.connections.google) {
      elements.googleStatus.className = 'connection connected';
      elements.googleText.textContent = 'Connected';
      elements.connectGoogle.textContent = 'Disconnect Google';
    } else {
      elements.googleStatus.className = 'connection disconnected';
      elements.googleText.textContent = 'Not Connected';
      elements.connectGoogle.textContent = 'Connect Google Calendar';
    }
    
    // Update Microsoft status
    if (data.connections.microsoft) {
      elements.microsoftStatus.className = 'connection connected';
      elements.microsoftText.textContent = 'Connected';
      elements.connectMicrosoft.textContent = 'Disconnect OneDrive';
    } else {
      elements.microsoftStatus.className = 'connection disconnected';
      elements.microsoftText.textContent = 'Not Connected';
      elements.connectMicrosoft.textContent = 'Connect OneDrive';
    }
  } catch (error) {
    showError('Failed to check connection status');
  }
}

// OAuth handlers
async function handleGoogleConnection() {
  try {
    if (elements.connectGoogle.textContent.includes('Disconnect')) {
      await apiCall(`/oauth/google/disconnect/${currentUser.id}`, { method: 'POST' });
      showSuccess('Google Calendar disconnected');
    } else {
      const data = await apiCall(`/oauth/google/init/${currentUser.id}`);
      chrome.tabs.create({ url: data.authUrl });
    }
    
    setTimeout(() => updateConnectionStatus(), 2000);
  } catch (error) {
    showError('Failed to manage Google Calendar connection');
  }
}

async function handleMicrosoftConnection() {
  try {
    if (elements.connectMicrosoft.textContent.includes('Disconnect')) {
      await apiCall(`/oauth/microsoft/disconnect/${currentUser.id}`, { method: 'POST' });
      showSuccess('OneDrive disconnected');
    } else {
      const data = await apiCall(`/oauth/microsoft/init/${currentUser.id}`);
      chrome.tabs.create({ url: data.authUrl });
    }
    
    setTimeout(() => updateConnectionStatus(), 2000);
  } catch (error) {
    showError('Failed to manage OneDrive connection');
  }
}

// Settings handlers
async function saveSettings() {
  try {
    const timezone = elements.timezoneSelect.value;
    
    await apiCall(`/api/user/${currentUser.id}/settings`, {
      method: 'PUT',
      body: JSON.stringify({ timezone }),
    });
    
    currentUser.timezone = timezone;
    elements.userTimezone.textContent = timezone;
    showSuccess('Settings saved successfully!');
  } catch (error) {
    showError('Failed to save settings');
  }
}

async function sendManualSummary() {
  try {
    elements.sendSummary.disabled = true;
    elements.sendSummary.textContent = 'Sending...';
    
    await apiCall(`/api/user/${currentUser.id}/summary`, { method: 'POST' });
    showSuccess('Daily summary sent to WhatsApp!');
  } catch (error) {
    showError('Failed to send summary');
  } finally {
    elements.sendSummary.disabled = false;
    elements.sendSummary.textContent = 'Send Daily Summary';
  }
}

async function disconnectAccount() {
  if (!confirm('Are you sure you want to disconnect your account? This will delete all your data.')) {
    return;
  }
  
  try {
    await apiCall(`/api/user/${currentUser.id}`, { method: 'DELETE' });
    await chrome.storage.local.clear();
    
    currentUser = null;
    showSuccess('Account disconnected successfully');
    setTimeout(() => {
      showLinkCodeSection();
    }, 2000);
  } catch (error) {
    showError('Failed to disconnect account');
  }
}

// Event listeners
elements.refreshCode?.addEventListener('click', generateLinkCode);
elements.connectGoogle?.addEventListener('click', handleGoogleConnection);
elements.connectMicrosoft?.addEventListener('click', handleMicrosoftConnection);
elements.saveSettings?.addEventListener('click', saveSettings);
elements.sendSummary?.addEventListener('click', sendManualSummary);
elements.disconnectAccount?.addEventListener('click', disconnectAccount);

// Listen for successful OAuth completion
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'oauth_success') {
    setTimeout(() => updateConnectionStatus(), 1000);
  }
});

// Check for WhatsApp ID input
function promptForWhatsAppId() {
  const waId = prompt('Enter your WhatsApp number (with country code, no + or spaces):');
  if (waId && /^\d{10,15}$/.test(waId)) {
    chrome.storage.local.set({ whatsappId: waId });
    return waId;
  }
  return null;
}

// Initialization
document.addEventListener('DOMContentLoaded', async () => {
  try {
    // Check if user has provided WhatsApp ID
    const stored = await chrome.storage.local.get(['whatsappId']);
    
    if (!stored.whatsappId) {
      const waId = promptForWhatsAppId();
      if (!waId) {
        showError('WhatsApp number is required to use Secretary AI');
        return;
      }
    }
    
    await checkUserStatus();
  } catch (error) {
    console.error('Initialization error:', error);
    showError('Failed to initialize extension');
    hideElement(elements.loading);
  }
});