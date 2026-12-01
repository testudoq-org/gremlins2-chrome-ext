// content-index.js (content.bundle.js)
// The manifest loads futterman.min.js as a standalone content script in the same
// isolated world, which sets the global `window.futterman`. The popup reloads the
// tab before injecting content.bundle.js, so the global is guaranteed to exist.
// Dropping the import avoids bundling a second ~288 KB copy of the engine.

console.log('Futterman.min.js loaded');

let horde = null;
let attackTimeout = null;

// Build a futterman horde configuration from the popup-supplied name arrays.
// Species and mogwais are only set when the caller actually selected some, so
// that an omitted group falls back to futterman's default (all species and
// mogwais). Strategies default to distribution when none are requested.
//
// IMPORTANT: omitting empty groups is required to keep the config-less
// context-menu launch working — background-index.js sends
// { command:'startGremlins', attackDuration:15 } with no config, and an
// explicit empty species: [] would produce an empty, no-op horde.
function buildConfig(config) {
  const options = {};

  if (config && Array.isArray(config.species)) {
    const species = config.species
      .map((name) => (futterman.species[name] ? futterman.species[name]() : undefined))
      .filter(Boolean);
    if (species.length > 0) {
      options.species = species;
    }
  }

  if (config && Array.isArray(config.mogwais)) {
    const mogwais = config.mogwais
      .map((name) => (futterman.mogwais[name] ? futterman.mogwais[name]() : undefined))
      .filter(Boolean);
    if (mogwais.length > 0) {
      options.mogwais = mogwais;
    }
  }

  const strategyNames =
    config && Array.isArray(config.strategies) && config.strategies.length > 0
      ? config.strategies
      : ['distribution'];

  const strategies = strategyNames
    .map((name) => (futterman.strategies[name] ? futterman.strategies[name]({ delay: 100 }) : undefined))
    .filter(Boolean);

  options.strategies =
    strategies.length > 0 ? strategies : [futterman.strategies.distribution({ delay: 100 })];

  return options;
}

// Start a Futterman horde with a specified attack duration (seconds). Duration
// is enforced purely by a timeout that stops the horde; futterman has no
// timeLimit strategy.
function startGremlins(attackDuration, config) {
  console.log('Starting Futterman horde on webpage with duration:', attackDuration);

  const milliseconds = attackDuration * 1000; // Convert seconds to milliseconds

  if (attackTimeout) {
    clearTimeout(attackTimeout);
    attackTimeout = null;
  }

  if (horde) {
    horde.stop();
    horde = null;
  }

  horde = futterman.createHorde(buildConfig(config));
  horde.unleash();

  attackTimeout = setTimeout(() => {
    stopGremlins();
    chrome.runtime.sendMessage({ command: 'updateToggleButtonText', attacking: false });
  }, milliseconds);

  console.log('Futterman horde started');
}

// Configure and start a horde from the supplied config, replacing any running
// horde. No attack duration is applied.
function configureStrategy(config) {
  if (attackTimeout) {
    clearTimeout(attackTimeout);
    attackTimeout = null;
  }

  if (horde) {
    horde.stop();
    horde = null;
  }

  horde = futterman.createHorde(buildConfig(config));
  horde.unleash();

  console.log('Futterman horde configured and started');
}

// Function to stop the Futterman horde
function stopGremlins() {
  if (horde) {
    horde.stop();
    horde = null;
    console.log('Futterman horde stopped');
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
    startGremlins(message.attackDuration, message.config);
  } else if (message.command === 'configureStrategy') {
    configureStrategy(message.config);
  } else if (message.command === 'stopGremlins') {
    stopGremlins();
  }
});

// Export functions for testing or use in other modules
export { startGremlins, stopGremlins, configureStrategy };