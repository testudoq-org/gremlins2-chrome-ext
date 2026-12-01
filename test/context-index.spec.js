// test/context-index.spec.js
// Exercises the content script (src/content/content-index.js).
// `gremlins.min.js` is a generated artifact, so it is mapped to a stub via
// jest.config.js moduleNameMapper and `global.gremlins` is supplied per test.
describe('content-index.js', () => {
  let content;
  let mockHorde;
  let messageListener;

  beforeEach(() => {
    jest.resetModules();

    mockHorde = { stop: jest.fn(), unleash: jest.fn() };

    global.gremlins = {
      strategies: {
        timeLimit: jest.fn(() => ({ type: 'timeLimit' })),
        distribution: jest.fn(() => ({ type: 'distribution' }))
      },
      createHorde: jest.fn(() => mockHorde)
    };

    messageListener = undefined;
    global.chrome = {
      runtime: {
        onMessage: {
          addListener: jest.fn((fn) => { messageListener = fn; })
        },
        sendMessage: jest.fn()
      }
    };

    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});

    content = require('../src/content/content-index');
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('logs that gremlins.min.js was loaded on import', () => {
    expect(console.log).toHaveBeenCalledWith('Gremlins.min.js loaded');
  });

  it('registers a runtime message listener on import', () => {
    expect(global.chrome.runtime.onMessage.addListener).toHaveBeenCalledWith(expect.any(Function));
    expect(typeof messageListener).toBe('function');
  });

  it('starts a horde with a timeLimit strategy for the given duration', () => {
    content.startGremlins(30);

    expect(global.gremlins.strategies.timeLimit).toHaveBeenCalledWith({ milliseconds: 30000 });
    expect(global.gremlins.createHorde).toHaveBeenCalledWith({
      strategies: [{ type: 'timeLimit' }]
    });
    expect(mockHorde.unleash).toHaveBeenCalled();
    expect(console.log).toHaveBeenCalledWith('Starting Gremlins.js horde on webpage with duration:', 30);
    expect(console.log).toHaveBeenCalledWith('Gremlins.js horde started');
  });

  it('falls back to the distribution strategy when timeLimit is unavailable', () => {
    delete global.gremlins.strategies.timeLimit;

    content.startGremlins(5);

    expect(console.warn).toHaveBeenCalledWith('timeLimit strategy is not available. Using default strategies.');
    expect(global.gremlins.strategies.distribution).toHaveBeenCalledWith({ delay: 100 });
    expect(mockHorde.unleash).toHaveBeenCalled();
  });

  it('stops a running horde and clears the attack timeout', () => {
    content.startGremlins(10);
    const hordeToStop = mockHorde;

    content.stopGremlins();

    expect(hordeToStop.stop).toHaveBeenCalled();
    expect(console.log).toHaveBeenCalledWith('Gremlins.js horde stopped');
    expect(global.chrome.runtime.sendMessage).toHaveBeenCalledWith({ command: 'updateToggleButtonText', attacking: false });
    expect(global.chrome.runtime.sendMessage).toHaveBeenCalledWith({ command: 'reloadExtension' });
  });

  it('auto-stops the horde after the duration and notifies the toggle button', () => {
    jest.useFakeTimers();

    content.startGremlins(1);
    jest.advanceTimersByTime(1000);

    expect(mockHorde.stop).toHaveBeenCalled();
    expect(global.chrome.runtime.sendMessage).toHaveBeenCalledWith({ command: 'updateToggleButtonText', attacking: false });
  });

  it('configures a known strategy using the matching factory with a delay', () => {
    content.configureStrategy('distribution');

    expect(global.gremlins.strategies.distribution).toHaveBeenCalledWith({ delay: 100 });
    expect(global.gremlins.createHorde).toHaveBeenCalledWith({
      strategies: [{ type: 'distribution' }]
    });
    expect(mockHorde.unleash).toHaveBeenCalled();
    expect(console.log).toHaveBeenCalledWith('Gremlins.js distribution strategy configured and started');
  });

  it('stops an existing horde before configuring a new strategy', () => {
    content.startGremlins(10);
    const previousHorde = mockHorde;
    const newHorde = { stop: jest.fn(), unleash: jest.fn() };
    global.gremlins.createHorde = jest.fn(() => newHorde);

    content.configureStrategy('distribution');

    expect(previousHorde.stop).toHaveBeenCalled();
    expect(newHorde.unleash).toHaveBeenCalled();
  });

  it('falls back to distribution for an unknown strategy', () => {
    content.configureStrategy('clicker');

    expect(global.gremlins.strategies.distribution).toHaveBeenCalledWith({ delay: 100 });
    expect(console.log).toHaveBeenCalledWith('Gremlins.js clicker strategy configured and started');
  });

  it('routes incoming startGremlins messages to startGremlins', () => {
    messageListener({ command: 'startGremlins', attackDuration: 15 });

    expect(global.gremlins.createHorde).toHaveBeenCalled();
    expect(console.log).toHaveBeenCalledWith('Starting Gremlins.js horde on webpage with duration:', 15);
  });

  it('routes incoming configureStrategy messages to configureStrategy', () => {
    messageListener({ command: 'configureStrategy', strategy: 'distribution' });

    expect(console.log).toHaveBeenCalledWith('Gremlins.js distribution strategy configured and started');
  });

  it('routes incoming stopGremlins messages to stopGremlins', () => {
    messageListener({ command: 'stopGremlins' });

    expect(global.chrome.runtime.sendMessage).toHaveBeenCalledWith({ command: 'reloadExtension' });
  });
});