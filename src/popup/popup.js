// popup.js
let attacking = false;
const logMessages = []; // Array to store log messages

// Override console methods to capture logs
['log', 'warn', 'error'].forEach(method => {
  const originalMethod = console[method];
  console[method] = function (...args) {
    logMessages.push({ type: method, message: args.join(' ') });
    originalMethod.apply(console, args);
  };
});


document.addEventListener('DOMContentLoaded', function () {
  // Reload the underlying tab
  reloadActiveTab();

  const attackDurationElement = document.getElementById('attackDuration');
  if (attackDurationElement) {
    attackDurationElement.value = '15'; // Default attack duration
  } else {
    console.error('Attack duration element not found.');
  }

  const gremlinsButton = document.getElementById('gremlinsButton');
  if (gremlinsButton) {
    gremlinsButton.addEventListener('click', toggleGremlins);
  } else {
    console.error('Gremlins button not found.');
  }

  // Add event listener for export logs button
  const exportLogsButton = document.getElementById('exportLogsButton');
  if (exportLogsButton) {
    exportLogsButton.addEventListener('click', exportLogs);
  } else {
    console.error('Export Logs button not found.');
  }

  // Update the button text on load
  updateButtonText();

  // Wire the strategy configuration form.
  const gremlinForm = document.getElementById('gremlin-form');
  if (gremlinForm) {
    gremlinForm.addEventListener('submit', handleStrategySubmit);
  } else {
    console.error('Gremlin form not found.');
  }

});

function reloadActiveTab() {
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (tabs.length > 0) {
      chrome.tabs.reload(tabs[0].id);
    } else {
      console.error('No active tabs found.');
    }
  });
}

// Read the checked option ids for a given checkbox group.
function collectGroup(name) {
  return Array.from(document.querySelectorAll(`input[name="${name}"]:checked`))
    .map((input) => input.id)
    .filter(Boolean);
}

// Build the horde configuration from the current form selections.
function collectConfig() {
  return {
    species: collectGroup('species'),
    mogwais: collectGroup('mogwais'),
    strategies: collectGroup('strategy')
  };
}

function toggleGremlins() {
  if (attacking) {
    stopGremlins();
  } else {
    launchGremlins();
  }
}

// Send a command to the active tab and handle the response uniformly.
function sendCommand(tabId, message, successLabel, attackingState) {
  chrome.tabs.sendMessage(tabId, message, function (response) {
    if (chrome.runtime.lastError) {
      console.warn(chrome.runtime.lastError.message);
      return;
    }
    console.log(successLabel, response);
    attacking = attackingState;
    updateButtonText();
  });
}

function launchGremlins(attackDuration) {
  const attackDurationElement = document.getElementById('attackDuration');
  const duration = attackDuration !== undefined
    ? attackDuration
    : (attackDurationElement ? parseInt(attackDurationElement.value, 10) : 15);
  const config = collectConfig();

  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (tabs.length === 0) {
      console.error('No active tabs found');
      return;
    }
    const tab = tabs[0];

    // Inject the content script
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.bundle.js']
    }, () => {
      // Check if the script was injected successfully
      if (chrome.runtime.lastError) {
        console.error('Script injection failed: ', chrome.runtime.lastError.message);
        return;
      }

      // Send the message to start Gremlins after script injection
      sendCommand(tab.id, { command: 'startGremlins', attackDuration: duration, config }, 'Gremlins started:', true);
    });
  });
}

// Alias kept for callers/tests that reference startGremlins directly.
function startGremlins(attackDuration) {
  launchGremlins(attackDuration);
}

// Read the selected strategy from the form and apply it.
function handleStrategySubmit(event) {
  event.preventDefault();
  configureStrategy();
}

// Configure a strategy on the active tab from the current form selections.
function configureStrategy() {
  const config = collectConfig();

  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (tabs.length === 0) {
      console.error('No active tabs found');
      return;
    }
    const tab = tabs[0];

    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.bundle.js']
    }, () => {
      if (chrome.runtime.lastError) {
        console.error('Script injection failed: ', chrome.runtime.lastError.message);
        return;
      }

      sendCommand(tab.id, { command: 'configureStrategy', config }, 'Gremlins configured:', true);
    });
  });
}


function stopGremlins() {
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (tabs.length === 0) {
      console.warn('No active tabs found');
      return;
    }
    const tab = tabs[0];

    sendCommand(tab.id, { command: 'stopGremlins' }, 'Gremlins stopped:', false);
  });
}


function updateButtonText() {
  const gremlinsButton = document.getElementById('gremlinsButton');
  if (gremlinsButton) {
    gremlinsButton.textContent = attacking ? 'Stop Gremlins' : 'Start Gremlins';
  } else {
    console.error('Gremlins button not found.');
  }
}

// Add event listener for message from context script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.command === 'updateToggleButtonText') {
    attacking = message.attacking;
    updateButtonText();
  }
});

// Function to export logs
function exportLogs() {
  const logString = logMessages.map(log => `[${log.type.toUpperCase()}] ${log.message}`).join('\n');
  const blob = new Blob([logString], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'gremlins-log.txt';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

// Export functions for testing or use in other modules
export {
  toggleGremlins,
  launchGremlins,
  startGremlins,
  configureStrategy,
  stopGremlins,
  updateButtonText,
  exportLogs,
  collectConfig
};