// background-index.js (background.js)

// Create the context menu items available from the right-click menu.
function setupContextMenus() {
  chrome.contextMenus.create({
    id: 'launch-gremlins',
    title: 'Launch Full Gremlin Horde',
    contexts: ['all']
  });

  chrome.contextMenus.create({
    id: 'open-popup',
    title: 'Configure Gremlins',
    contexts: ['all']
  });

  chrome.contextMenus.create({
    id: 'stop-gremlins',
    title: 'Stop Gremlins',
    contexts: ['all']
  });
}

// Inject the content script into the active tab and forward a command to it.
function injectAndSend(tabId, message) {
  chrome.scripting.executeScript({
    target: { tabId },
    files: ['content.bundle.js'],
    runAt: 'document_start'
  }, () => {
    // Send only after the content script has been injected to avoid the race
    // where the message arrives before the listener is registered.
    chrome.tabs.sendMessage(tabId, message);
  });
}

// Handle a context menu item click.
function handleContextMenuClick(info, tab) {
  switch (info.menuItemId) {
    case 'launch-gremlins':
      // Default attack duration is 15 seconds for context menu launch.
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.bundle.js']
      }, () => {
        // Send the start command only once the content script is injected.
        chrome.tabs.sendMessage(tab.id, { command: 'startGremlins', attackDuration: 15 });
      });
      break;

    case 'open-popup':
      chrome.tabs.create({
        url: chrome.runtime.getURL('popup.html')
      });
      break;

    case 'stop-gremlins':
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs.length > 0) {
          chrome.tabs.sendMessage(tabs[0].id, { command: 'stopGremlins' });
        }
      });
      break;

    default:
      console.error('Unknown menu item clicked:', info.menuItemId);
  }
}

// Handle runtime messages that should be forwarded to the active tab.
function handleRuntimeMessages(message) {
  switch (message.command) {
    case 'startGremlins':
    case 'configureStrategy':
    case 'stopGremlins':
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs.length === 0) {
          return;
        }
        injectAndSend(tabs[0].id, message);
      });
      break;

    case 'reloadExtension':
      chrome.runtime.reload();
      break;

    case 'updateToggleButtonText':
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs.length > 0) {
          chrome.tabs.sendMessage(tabs[0].id, message);
        }
      });
      break;

    default:
      console.error('Unknown message command:', message.command);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  setupContextMenus();
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  handleContextMenuClick(info, tab);
});

chrome.runtime.onMessage.addListener((message) => {
  handleRuntimeMessages(message);
});

export { setupContextMenus, handleContextMenuClick, handleRuntimeMessages };