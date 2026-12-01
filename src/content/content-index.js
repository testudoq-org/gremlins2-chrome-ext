// content-index.js (content.bundle.js)
import './gremlins.min.js'; // Adjust the path if necessary

console.log('Gremlins.min.js loaded');

let horde = null;
let attackTimeout = null;

// Map a strategy name to a gremlins strategy, falling back to distribution
// when the requested strategy has no matching factory.
function buildStrategies(strategy) {
  const strategyFactory = strategy ? gremlins.strategies[strategy] : undefined;

  if (typeof strategyFactory === 'function') {
    return [strategyFactory({ delay: 100 })];
  }

  return [gremlins.strategies.distribution({ delay: 100 })];
}

// Function to start Gremlins.js horde with a specified attack duration
function startGremlins(attackDuration) {
  console.log('Starting Gremlins.js horde on webpage with duration:', attackDuration);

  const milliseconds = attackDuration * 1000; // Convert seconds to milliseconds

  if (attackTimeout) {
    clearTimeout(attackTimeout);
  }

  const strategies = [];
  if (gremlins.strategies.timeLimit) {
    strategies.push(gremlins.strategies.timeLimit({ milliseconds }));
  } else {
    console.warn('timeLimit strategy is not available. Using default strategies.');
    strategies.push(gremlins.strategies.distribution({ delay: 100 }));
  }

  horde = gremlins.createHorde({ strategies });
  horde.unleash();

  attackTimeout = setTimeout(() => {
    stopGremlins();
    chrome.runtime.sendMessage({ command: 'updateToggleButtonText', attacking: false });
  }, milliseconds);

  console.log('Gremlins.js horde started');
}

// Configure and start a specific strategy, replacing any running horde.
function configureStrategy(strategy) {
  if (attackTimeout) {
    clearTimeout(attackTimeout);
    attackTimeout = null;
  }

  if (horde) {
    horde.stop();
    horde = null;
  }

  const strategies = buildStrategies(strategy);

  horde = gremlins.createHorde({ strategies });
  horde.unleash();

  console.log(`Gremlins.js ${strategy} strategy configured and started`);
}

// Function to stop Gremlins.js horde
function stopGremlins() {
  if (horde) {
    horde.stop();
    horde = null;
    console.log('Gremlins.js horde stopped');
  }

  if (attackTimeout) {
    clearTimeout(attackTimeout);
    attackTimeout = null;
  }

  chrome.runtime.sendMessage({ command: 'updateToggleButtonText', attacking: false });
  chrome.runtime.sendMessage({ command: 'reloadExtension' });

}

// Listen for messages from background or popup scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.command === 'startGremlins') {
    startGremlins(message.attackDuration);
  } else if (message.command === 'configureStrategy') {
    configureStrategy(message.strategy);
  } else if (message.command === 'stopGremlins') {
    stopGremlins();
  }
});

// Export functions for testing or use in other modules
export { startGremlins, stopGremlins, configureStrategy };