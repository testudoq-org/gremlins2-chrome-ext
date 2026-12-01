# Right-Click Start Gremlins Flow

## Event Sequence

1. **Context Menu Registration** (`background-index.js`)
   - On extension installation, creates context menu item:
   ```javascript
   chrome.contextMenus.create({
     id: 'launch-gremlins',
     title: 'Launch Full Gremlin Horde',
     contexts: ['all']
   });
   ```

2. **Context Menu Click Handler** (`background-index.js`)
   - When user right-clicks and selects "Launch Full Gremlin Horde":
   - Triggers `chrome.contextMenus.onClicked` listener
   - For 'launch-gremlins' ID:
     - Injects the content script, then sends a message with the 15 second
       default duration (no explicit config, so the engine uses its defaults —
       all species and mogwais, distribution strategy):
     ```javascript
     chrome.tabs.sendMessage(tab.id, {
       command: 'startGremlins',
       attackDuration: 15
     });
     ```

3. **Content Script Message Handler** (`content-index.js`)
   - Receives message via `chrome.runtime.onMessage` listener
   - When command is 'startGremlins':
     - Calls `startGremlins(message.attackDuration, message.config)`

4. **Horde Creation** (`content-index.js`)
   - Inside `startGremlins` function:
     1. Converts duration to milliseconds
     2. Clears any existing attack timeout and stops any running horde
     3. Builds the horde config from the popup-supplied name arrays via
        `buildConfig(config)` (species/mogwais/strategies). Empty groups are
        omitted so futterman falls back to its defaults; strategies default to
        distribution.
     4. Creates and unleashes the horde:
        ```javascript
        horde = futterman.createHorde(buildConfig(config));
        horde.unleash();
        ```

5. **Attack Timeout Setup** (`content-index.js`)
   - Sets timeout to stop the horde after the specified duration. futterman.js
     has no `timeLimit` strategy, so duration is enforced purely by the timeout:
     ```javascript
     attackTimeout = setTimeout(() => {
       stopGremlins();
       chrome.runtime.sendMessage({
         command: 'updateToggleButtonText',
         attacking: false
       });
     }, milliseconds);
     ```

6. **Auto-Stop Sequence** (`content-index.js`)
   - When timeout triggers:
     1. Calls `stopGremlins()`
     2. Stops the horde if active
     3. Clears timeout
     4. Updates UI state via messages
     5. Reloads extension

## Key Variables

- `horde`: Stores the active horde instance
- `attackTimeout`: Manages the timer for auto-stopping the attack
- `attackDuration`: Default 15 seconds for context menu launch