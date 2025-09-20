// Background service worker for Secretary AI extension

// Installation handler
chrome.runtime.onInstalled.addListener((details) => {
  console.log('Secretary AI extension installed/updated');
  
  if (details.reason === 'install') {
    // Open welcome page on first install
    chrome.tabs.create({
      url: 'https://secretary.ai/welcome'
    });
  }
});

// Listen for OAuth callback URLs
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    // Check for OAuth success callbacks
    if (tab.url.includes('secretary.ai/oauth') && 
        (tab.url.includes('google/callback') || tab.url.includes('microsoft/callback'))) {
      
      // Notify popup of successful OAuth
      chrome.runtime.sendMessage({
        type: 'oauth_success',
        url: tab.url
      });
      
      // Close the OAuth tab after a short delay
      setTimeout(() => {
        chrome.tabs.remove(tabId);
      }, 3000);
    }
  }
});

// Handle extension icon click
chrome.action.onClicked.addListener((tab) => {
  // This will open the popup (default behavior)
  // Can add custom logic here if needed
});

// Message handling from content scripts or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'get_storage':
      chrome.storage.local.get(message.keys).then(sendResponse);
      return true; // Indicates async response
      
    case 'set_storage':
      chrome.storage.local.set(message.data).then(() => {
        sendResponse({ success: true });
      });
      return true;
      
    case 'clear_storage':
      chrome.storage.local.clear().then(() => {
        sendResponse({ success: true });
      });
      return true;
      
    default:
      console.log('Unknown message type:', message.type);
  }
});

// Periodic cleanup of expired data
chrome.alarms.create('cleanup', { periodInMinutes: 60 });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'cleanup') {
    cleanupExpiredData();
  }
});

async function cleanupExpiredData() {
  try {
    const data = await chrome.storage.local.get(['linkCodeExpiry', 'linkCode']);
    
    if (data.linkCodeExpiry) {
      const expiry = new Date(data.linkCodeExpiry);
      if (expiry <= new Date()) {
        // Remove expired link code
        await chrome.storage.local.remove(['linkCode', 'linkCodeExpiry']);
        console.log('Cleaned up expired link code');
      }
    }
  } catch (error) {
    console.error('Cleanup error:', error);
  }
}