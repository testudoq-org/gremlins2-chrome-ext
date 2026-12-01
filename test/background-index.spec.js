// test/background-index.spec.js
import './jest.setup'; // Ensure jest setup is imported
import {
  setupContextMenus,
  handleContextMenuClick,
  handleRuntimeMessages
} from '../src/background/background-index'; // Adjust the path as necessary

describe('background-index', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Set up mock implementations for the Chrome API functions used in the tests
    chrome.runtime.onInstalled.addListener = jest.fn();
    chrome.contextMenus.create = jest.fn();
    chrome.contextMenus.onClicked.addListener = jest.fn();
    chrome.runtime.onMessage.addListener = jest.fn();
    chrome.scripting.executeScript = jest.fn((options, callback) => {
      if (typeof callback === 'function') callback();
    });
    chrome.tabs.create = jest.fn();
    chrome.tabs.query = jest.fn((queryInfo, callback) => callback([{ id: 1 }]));
    chrome.tabs.sendMessage = jest.fn();
  });

  test('creates context menu items on installation', () => {
    setupContextMenus();

    expect(chrome.contextMenus.create).toHaveBeenCalledTimes(3);
    expect(chrome.contextMenus.create).toHaveBeenNthCalledWith(1, {
      id: 'launch-gremlins',
      title: 'Launch Full Gremlin Horde',
      contexts: ['all']
    });
    expect(chrome.contextMenus.create).toHaveBeenNthCalledWith(2, {
      id: 'open-popup',
      title: 'Configure Gremlins',
      contexts: ['all']
    });
    expect(chrome.contextMenus.create).toHaveBeenNthCalledWith(3, {
      id: 'stop-gremlins',
      title: 'Stop Gremlins',
      contexts: ['all']
    });
  });

  test('handles context menu item clicks correctly', () => {
    const executeScriptMock = chrome.scripting.executeScript;
    const tabsCreateMock = chrome.tabs.create;
    const tabsQueryMock = chrome.tabs.query;
    const tabsSendMessageMock = chrome.tabs.sendMessage;

    const tab = { id: 1 };

    handleContextMenuClick({ menuItemId: 'launch-gremlins' }, tab);
    expect(executeScriptMock).toHaveBeenCalledWith({
      target: { tabId: tab.id },
      files: ['content.bundle.js']
    }, expect.any(Function));
    // The start command is sent from inside the injection callback.
    expect(tabsSendMessageMock).toHaveBeenCalledWith(tab.id, { command: 'startGremlins', attackDuration: 15 });

    handleContextMenuClick({ menuItemId: 'open-popup' });
    expect(tabsCreateMock).toHaveBeenCalledWith({
      url: chrome.runtime.getURL('popup.html')
    });

    tabsQueryMock.mockImplementation((queryInfo, callback) => {
      callback([tab]);
    });

    handleContextMenuClick({ menuItemId: 'stop-gremlins' });
    expect(tabsQueryMock).toHaveBeenCalled();
    expect(tabsSendMessageMock).toHaveBeenCalledWith(tab.id, { command: 'stopGremlins' });
  });

  test('handles runtime messages correctly', () => {
    const executeScriptMock = chrome.scripting.executeScript;
    const tabsQueryMock = chrome.tabs.query;
    const tabsSendMessageMock = chrome.tabs.sendMessage;

    const tab = { id: 1 };
    tabsQueryMock.mockImplementation((queryInfo, callback) => {
      callback([tab]);
    });

    handleRuntimeMessages({ command: 'startGremlins' });
    expect(executeScriptMock).toHaveBeenCalledWith(
      {
        target: { tabId: tab.id },
        files: ['content.bundle.js'],
        runAt: 'document_start'
      },
      expect.any(Function)
    );
    expect(tabsSendMessageMock).toHaveBeenCalledWith(tab.id, { command: 'startGremlins' });

    handleRuntimeMessages({ command: 'configureStrategy' });
    expect(executeScriptMock).toHaveBeenCalledWith(
      {
        target: { tabId: tab.id },
        files: ['content.bundle.js'],
        runAt: 'document_start'
      },
      expect.any(Function)
    );
    expect(tabsSendMessageMock).toHaveBeenCalledWith(tab.id, { command: 'configureStrategy' });

    handleRuntimeMessages({ command: 'stopGremlins' });
    expect(executeScriptMock).toHaveBeenCalledWith(
      {
        target: { tabId: tab.id },
        files: ['content.bundle.js'],
        runAt: 'document_start'
      },
      expect.any(Function)
    );
    expect(tabsSendMessageMock).toHaveBeenCalledWith(tab.id, { command: 'stopGremlins' });
  });

  test('reloads the extension on reloadExtension message', () => {
    chrome.runtime.reload = jest.fn();

    handleRuntimeMessages({ command: 'reloadExtension' });

    expect(chrome.runtime.reload).toHaveBeenCalled();
  });

  test('forwards updateToggleButtonText to the active tab', () => {
    const tabsQueryMock = chrome.tabs.query;
    const tabsSendMessageMock = chrome.tabs.sendMessage;
    const tab = { id: 1 };
    tabsQueryMock.mockImplementation((queryInfo, callback) => callback([tab]));

    const message = { command: 'updateToggleButtonText', attacking: false };
    handleRuntimeMessages(message);

    expect(tabsSendMessageMock).toHaveBeenCalledWith(tab.id, message);
  });

  test('does nothing when no active tab is found for a forwarded command', () => {
    const executeScriptMock = chrome.scripting.executeScript;
    chrome.tabs.query.mockImplementation((queryInfo, callback) => callback([]));

    handleRuntimeMessages({ command: 'startGremlins' });

    expect(executeScriptMock).not.toHaveBeenCalled();
  });

  test('logs an error for an unknown runtime command', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    handleRuntimeMessages({ command: 'nonsense' });

    expect(consoleError).toHaveBeenCalledWith('Unknown message command:', 'nonsense');
    consoleError.mockRestore();
  });

  test('logs an error for an unknown context menu item', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    handleContextMenuClick({ menuItemId: 'nonsense' });

    expect(consoleError).toHaveBeenCalledWith('Unknown menu item clicked:', 'nonsense');
    consoleError.mockRestore();
  });

  test('does not send a stop message when no active tab is found', () => {
    const tabsSendMessageMock = chrome.tabs.sendMessage;
    chrome.tabs.query.mockImplementation((queryInfo, callback) => callback([]));

    handleContextMenuClick({ menuItemId: 'stop-gremlins' });

    expect(tabsSendMessageMock).not.toHaveBeenCalled();
  });

  test('wires the install, click and message listeners on load', () => {
    jest.resetModules();

    const onInstalled = jest.fn();
    const onClicked = jest.fn();
    const onMessage = jest.fn();
    chrome.runtime.onInstalled.addListener = onInstalled;
    chrome.contextMenus.onClicked.addListener = onClicked;
    chrome.runtime.onMessage.addListener = onMessage;
    chrome.runtime.reload = jest.fn();

    require('../src/background/background-index');

    expect(onInstalled).toHaveBeenCalledWith(expect.any(Function));
    expect(onClicked).toHaveBeenCalledWith(expect.any(Function));
    expect(onMessage).toHaveBeenCalledWith(expect.any(Function));

    // Invoke the registered listeners to cover their wiring.
    onInstalled.mock.calls[0][0]();
    expect(chrome.contextMenus.create).toHaveBeenCalledTimes(3);

    onClicked.mock.calls[0][0]({ menuItemId: 'open-popup' });
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      url: chrome.runtime.getURL('popup.html')
    });

    onMessage.mock.calls[0][0]({ command: 'reloadExtension' });
    expect(chrome.runtime.reload).toHaveBeenCalled();
  });
});
