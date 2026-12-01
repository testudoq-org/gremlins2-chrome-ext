// test/popup.spec.js
// Exercises the popup script (src/popup/popup.js) against a jsdom document and
// a controllable chrome mock. popup.js wraps console methods on import, so the
// originals are restored after each test to avoid nested wrappers.
describe('popup.js', () => {
  const originalConsole = { log: console.log, warn: console.warn, error: console.error };

  let chromeMock;
  let popup;
  let domContentLoaded;

  const buildChrome = () => ({
    tabs: {
      query: jest.fn((queryInfo, callback) => callback([{ id: 1 }])),
      sendMessage: jest.fn((tabId, message, callback) => {
        if (typeof callback === 'function') callback({ ok: true });
      }),
      reload: jest.fn(),
      create: jest.fn()
    },
    scripting: {
      executeScript: jest.fn((options, callback) => {
        if (typeof callback === 'function') callback();
      })
    },
    runtime: {
      onMessage: { addListener: jest.fn() },
      lastError: null,
      getURL: jest.fn((path) => `chrome-extension://extension-id/${path}`),
      reload: jest.fn()
    }
  });

  beforeEach(() => {
    jest.resetModules();

    chromeMock = buildChrome();
    global.chrome = chromeMock;

    document.body.innerHTML = `
      <input id="attackDuration" value="15" />
      <button id="gremlinsButton">Start Gremlins</button>
      <button id="exportLogsButton">Export Logs</button>
    `;

    // Capture the DOMContentLoaded handler registered by popup.js.
    domContentLoaded = undefined;
    jest.spyOn(document, 'addEventListener').mockImplementation((type, handler) => {
      if (type === 'DOMContentLoaded') domContentLoaded = handler;
    });

    popup = require('../src/popup/popup');

    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    console.log = originalConsole.log;
    console.warn = originalConsole.warn;
    console.error = originalConsole.error;
    jest.restoreAllMocks();
  });

  it('registers a runtime message listener on import', () => {
    expect(chromeMock.runtime.onMessage.addListener).toHaveBeenCalledWith(expect.any(Function));
  });

  it('sets the default attack duration and wires buttons on DOMContentLoaded', () => {
    expect(typeof domContentLoaded).toBe('function');

    domContentLoaded();

    expect(document.getElementById('attackDuration').value).toBe('15');
    expect(chromeMock.tabs.reload).toHaveBeenCalledWith(1);
    expect(chromeMock.runtime.onMessage.addListener).toHaveBeenCalledTimes(2);
  });

  it('updateButtonText reflects the attacking state', () => {
    popup.updateButtonText();
    expect(document.getElementById('gremlinsButton').textContent).toBe('Start Gremlins');
  });

  it('launchGremlins injects the content script and starts the horde', () => {
    popup.launchGremlins();

    expect(chromeMock.tabs.query).toHaveBeenCalledWith({ active: true, currentWindow: true }, expect.any(Function));
    expect(chromeMock.scripting.executeScript).toHaveBeenCalledWith({
      target: { tabId: 1 },
      files: ['content.bundle.js']
    }, expect.any(Function));
    expect(chromeMock.tabs.sendMessage).toHaveBeenCalledWith(1, {
      command: 'startGremlins',
      attackDuration: 15
    }, expect.any(Function));
    expect(document.getElementById('gremlinsButton').textContent).toBe('Stop Gremlins');
  });

  it('launchGremlins honours an explicit duration argument', () => {
    popup.launchGremlins(45);

    expect(chromeMock.tabs.sendMessage).toHaveBeenCalledWith(1, {
      command: 'startGremlins',
      attackDuration: 45
    }, expect.any(Function));
  });

  it('launchGremlins reports when no active tab is found', () => {
    chromeMock.tabs.query.mockImplementation((queryInfo, callback) => callback([]));

    popup.launchGremlins();

    expect(console.error).toHaveBeenCalledWith('No active tabs found');
    expect(chromeMock.scripting.executeScript).not.toHaveBeenCalled();
  });

  it('launchGremlins reports a script injection failure', () => {
    chromeMock.runtime.lastError = { message: 'injection boom' };

    popup.launchGremlins();

    expect(console.error).toHaveBeenCalledWith('Script injection failed: ', 'injection boom');
    expect(chromeMock.tabs.sendMessage).not.toHaveBeenCalled();
  });

  it('launchGremlins warns when the start response carries a lastError', () => {
    chromeMock.tabs.sendMessage.mockImplementation((tabId, message, callback) => {
      chromeMock.runtime.lastError = { message: 'send boom' };
      if (typeof callback === 'function') callback();
    });

    popup.launchGremlins();

    expect(console.warn).toHaveBeenCalledWith('send boom');
  });

  it('startGremlins is an alias for launchGremlins', () => {
    popup.startGremlins(20);

    expect(chromeMock.tabs.sendMessage).toHaveBeenCalledWith(1, {
      command: 'startGremlins',
      attackDuration: 20
    }, expect.any(Function));
  });

  it('configureAttack injects the content script and sends the attack type', () => {
    popup.configureAttack('clicker');

    expect(chromeMock.scripting.executeScript).toHaveBeenCalledWith({
      target: { tabId: 1 },
      files: ['content.bundle.js']
    }, expect.any(Function));
    expect(chromeMock.tabs.sendMessage).toHaveBeenCalledWith(1, {
      command: 'configureAttack',
      attackType: 'clicker'
    }, expect.any(Function));
    expect(document.getElementById('gremlinsButton').textContent).toBe('Stop Gremlins');
  });

  it('configureAttack reports when no active tab is found', () => {
    chromeMock.tabs.query.mockImplementation((queryInfo, callback) => callback([]));

    popup.configureAttack('clicker');

    expect(console.error).toHaveBeenCalledWith('No active tabs found');
  });

  it('configureAttack reports a script injection failure', () => {
    chromeMock.runtime.lastError = { message: 'injection boom' };

    popup.configureAttack('clicker');

    expect(console.error).toHaveBeenCalledWith('Script injection failed: ', 'injection boom');
  });

  it('configureAttack warns when the response carries a lastError', () => {
    chromeMock.tabs.sendMessage.mockImplementation((tabId, message, callback) => {
      chromeMock.runtime.lastError = { message: 'send boom' };
      if (typeof callback === 'function') callback();
    });

    popup.configureAttack('clicker');

    expect(console.warn).toHaveBeenCalledWith('send boom');
  });

  it('stopGremlins sends the stop command and resets the button', () => {
    popup.stopGremlins();

    expect(chromeMock.tabs.sendMessage).toHaveBeenCalledWith(1, { command: 'stopGremlins' }, expect.any(Function));
    expect(document.getElementById('gremlinsButton').textContent).toBe('Start Gremlins');
  });

  it('stopGremlins warns when no active tab is found', () => {
    chromeMock.tabs.query.mockImplementation((queryInfo, callback) => callback([]));

    popup.stopGremlins();

    expect(console.warn).toHaveBeenCalledWith('No active tabs found');
  });

  it('stopGremlins warns when the response carries a lastError', () => {
    chromeMock.tabs.sendMessage.mockImplementation((tabId, message, callback) => {
      chromeMock.runtime.lastError = { message: 'stop boom' };
      if (typeof callback === 'function') callback();
    });

    popup.stopGremlins();

    expect(console.warn).toHaveBeenCalledWith('stop boom');
  });

  it('toggleGremlins launches when idle and stops when attacking', () => {
    popup.toggleGremlins();
    expect(chromeMock.tabs.sendMessage).toHaveBeenCalledWith(1, {
      command: 'startGremlins',
      attackDuration: 15
    }, expect.any(Function));

    chromeMock.tabs.sendMessage.mockClear();
    popup.toggleGremlins();
    expect(chromeMock.tabs.sendMessage).toHaveBeenCalledWith(1, { command: 'stopGremlins' }, expect.any(Function));
  });

  it('responds to updateToggleButtonText runtime messages', () => {
    const listener = chromeMock.runtime.onMessage.addListener.mock.calls[0][0];

    listener({ command: 'updateToggleButtonText', attacking: true });

    expect(document.getElementById('gremlinsButton').textContent).toBe('Stop Gremlins');
  });

  it('exportLogs builds a downloadable text blob', () => {
    const createObjectURL = jest.fn(() => 'blob:mock-url');
    global.URL.createObjectURL = createObjectURL;
    global.URL.revokeObjectURL = jest.fn();

    const originalCreateElement = document.createElement.bind(document);
    const clickSpy = jest.fn();
    jest.spyOn(document, 'createElement').mockImplementation((tag) => {
      const element = originalCreateElement(tag);
      if (tag === 'a') element.click = clickSpy;
      return element;
    });

    popup.exportLogs();

    expect(createObjectURL).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
  });
});