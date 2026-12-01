// test/context-index.spec.js
// Exercises the content script (src/content/content-index.js).
// `futterman.min.js` is a generated artifact, so it is mapped to a stub via
// jest.config.js moduleNameMapper and `global.futterman` is supplied per test.
describe('content-index.js', () => {
  let content;
  let mockHorde;
  let messageListener;

  beforeEach(() => {
    jest.resetModules();

    mockHorde = { stop: jest.fn(), unleash: jest.fn() };

    global.futterman = {
      species: {
        clicker: jest.fn(() => ({ type: 'clicker' })),
        toucher: jest.fn(() => ({ type: 'toucher' }))
      },
      mogwais: {
        fps: jest.fn(() => ({ type: 'fps' }))
      },
      strategies: {
        distribution: jest.fn(() => ({ type: 'distribution' })),
        bySpecies: jest.fn(() => ({ type: 'bySpecies' }))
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

  it('logs that futterman.min.js was loaded on import', () => {
    expect(console.log).toHaveBeenCalledWith('Futterman.min.js loaded');
  });

  it('registers a runtime message listener on import', () => {
    expect(global.chrome.runtime.onMessage.addListener).toHaveBeenCalledWith(expect.any(Function));
    expect(typeof messageListener).toBe('function');
  });

  it('builds species, mogwais and strategies from the supplied config', () => {
    content.startGremlins(30, {
      species: ['clicker', 'toucher'],
      mogwais: ['fps'],
      strategies: ['bySpecies']
    });

    expect(global.futterman.species.clicker).toHaveBeenCalled();
    expect(global.futterman.species.toucher).toHaveBeenCalled();
    expect(global.futterman.mogwais.fps).toHaveBeenCalled();
    expect(global.futterman.strategies.bySpecies).toHaveBeenCalledWith({ delay: 100 });
    expect(global.futterman.createHorde).toHaveBeenCalledWith({
      species: [{ type: 'clicker' }, { type: 'toucher' }],
      mogwais: [{ type: 'fps' }],
      strategies: [{ type: 'bySpecies' }]
    });
    expect(mockHorde.unleash).toHaveBeenCalled();
    expect(console.log).toHaveBeenCalledWith('Starting Futterman horde on webpage with duration:', 30);
    expect(console.log).toHaveBeenCalledWith('Futterman horde started');
  });

  it('omits species and mogwais and defaults to distribution when config is empty', () => {
    content.startGremlins(5);

    expect(global.futterman.strategies.distribution).toHaveBeenCalledWith({ delay: 100 });
    // No species/mogwais keys so futterman falls back to its defaults (all).
    expect(global.futterman.createHorde).toHaveBeenCalledWith({
      strategies: [{ type: 'distribution' }]
    });
    expect(mockHorde.unleash).toHaveBeenCalled();
  });

  it('absent config ⇒ default full horde (no species/mogwais keys)', () => {
    content.startGremlins(5);

    const callArg = global.futterman.createHorde.mock.calls[0][0];
    expect(callArg).not.toHaveProperty('species');
    expect(callArg).not.toHaveProperty('mogwais');
    expect(callArg.strategies).toEqual([{ type: 'distribution' }]);
  });

  it('all groups empty ⇒ default full horde (no species/mogwais keys)', () => {
    content.startGremlins(5, { species: [], mogwais: [], strategies: [] });

    const callArg = global.futterman.createHorde.mock.calls[0][0];
    expect(callArg).not.toHaveProperty('species');
    expect(callArg).not.toHaveProperty('mogwais');
    expect(callArg.strategies).toEqual([{ type: 'distribution' }]);
  });

  it('filters unknown species, mogwais and strategy names', () => {
    content.startGremlins(5, {
      species: ['clicker', 'unknown'],
      mogwais: ['unknown'],
      strategies: ['unknown']
    });

    expect(global.futterman.createHorde).toHaveBeenCalledWith({
      species: [{ type: 'clicker' }],
      strategies: [{ type: 'distribution' }]
    });
  });

  it('stops a running horde and clears the attack timeout', () => {
    content.startGremlins(10);
    const hordeToStop = mockHorde;

    content.stopGremlins();

    expect(hordeToStop.stop).toHaveBeenCalled();
    expect(console.log).toHaveBeenCalledWith('Futterman horde stopped');
    expect(global.chrome.runtime.sendMessage).toHaveBeenCalledWith({ command: 'updateToggleButtonText', attacking: false });
    expect(global.chrome.runtime.sendMessage).toHaveBeenCalledWith({ command: 'reloadExtension' });
  });

  it('auto-stops the horde after the duration and notifies the toggle button', () => {
    jest.useFakeTimers();

    content.startGremlins(1, { species: ['clicker'] });
    jest.advanceTimersByTime(1000);

    expect(mockHorde.stop).toHaveBeenCalled();
    expect(global.chrome.runtime.sendMessage).toHaveBeenCalledWith({ command: 'updateToggleButtonText', attacking: false });
  });

  it('configures a horde from config and unleashes it', () => {
    content.configureStrategy({ species: ['clicker'], strategies: ['bySpecies'] });

    expect(global.futterman.createHorde).toHaveBeenCalledWith({
      species: [{ type: 'clicker' }],
      strategies: [{ type: 'bySpecies' }]
    });
    expect(mockHorde.unleash).toHaveBeenCalled();
    expect(console.log).toHaveBeenCalledWith('Futterman horde configured and started');
  });

  it('stops an existing horde before configuring a new one', () => {
    content.startGremlins(10);
    const previousHorde = mockHorde;
    const newHorde = { stop: jest.fn(), unleash: jest.fn() };
    global.futterman.createHorde = jest.fn(() => newHorde);

    content.configureStrategy({ strategies: ['distribution'] });

    expect(previousHorde.stop).toHaveBeenCalled();
    expect(newHorde.unleash).toHaveBeenCalled();
  });

  it('routes incoming startGremlins messages with their config to startGremlins', () => {
    messageListener({ command: 'startGremlins', attackDuration: 15, config: { species: ['clicker'] } });

    expect(global.futterman.createHorde).toHaveBeenCalled();
    expect(console.log).toHaveBeenCalledWith('Starting Futterman horde on webpage with duration:', 15);
  });

  it('routes incoming configureStrategy messages with their config to configureStrategy', () => {
    messageListener({ command: 'configureStrategy', config: { strategies: ['bySpecies'] } });

    expect(console.log).toHaveBeenCalledWith('Futterman horde configured and started');
    expect(global.futterman.strategies.bySpecies).toHaveBeenCalledWith({ delay: 100 });
  });

  it('routes incoming stopGremlins messages to stopGremlins', () => {
    messageListener({ command: 'stopGremlins' });

    expect(global.chrome.runtime.sendMessage).toHaveBeenCalledWith({ command: 'reloadExtension' });
  });
});