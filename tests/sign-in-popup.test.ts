import { appWindowOptions, signInPopupOptions } from '../src/main/links/popup';

// A window the service's page opens and draws into itself (Slack's huddle window: the call's video).
describe("a service's own window", () => {
  const parent = { id: 'main' };
  const session = { id: 'persist:acc-1' };

  test('takes the size and place the page asks for (no fixed size)', () => {
    const o = appWindowOptions(parent, session);
    expect(o).not.toHaveProperty('width');
    expect(o).not.toHaveProperty('height');
  });

  test("is over Mission Desk, in the account's own session (where calls may use the camera), sandboxed", () => {
    const o = appWindowOptions(parent, session);
    expect(o.parent).toBe(parent);
    expect(o.fullscreenable).toBe(false); // as a sign-in popup: no full-screen space of its own
    expect(o.webPreferences).toEqual({ session, contextIsolation: true, sandbox: true });
  });
});

// "Sign in with Google" (or Apple, Microsoft…) opens a small popup in the app's own session.
describe('sign-in popup window', () => {
  const parent = { id: 'main' };
  const session = { id: 'persist:acc-1' };

  test("never gets a full-screen space of its own (with Mission Desk full screen, closing it left the screen black)", () => {
    expect(signInPopupOptions(parent, session).fullscreenable).toBe(false);
  });

  test("is a small window over Mission Desk, in the app's own session, sandboxed", () => {
    const o = signInPopupOptions(parent, session);
    expect(o.parent).toBe(parent);
    expect(o.width).toBe(520);
    expect(o.height).toBe(680);
    expect(o.webPreferences).toEqual({ session, contextIsolation: true, sandbox: true });
  });
});
