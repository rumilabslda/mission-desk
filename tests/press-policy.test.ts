import { pressPolicy, type PressTarget } from '../src/main/claude/press-policy';

const button = (name: string, extra: Partial<PressTarget> = {}): PressTarget => ({ role: 'button', name, labels: [name], leavesTo: null, ...extra });

describe('what the in-app assistant may press', () => {
  test('anything that sends is never pressed, whichever label says so', () => {
    for (const name of ['Send', 'Enviar', 'Schedule send', 'Senden (⌘Enter)', '送信', 'Publish', 'Submit']) expect(pressPolicy(button(name), true), name).toBe('never');
    expect(pressPolicy(button('Done', { labels: ['Done', 'Send'] }), true)).toBe('never'); // its tooltip, or the button around it
    expect(pressPolicy(button('', { labels: [] }), true)).toBe('never'); // an icon could be Send
  });
  test('a button with consequences, or one nobody listed, asks the user', () => {
    for (const name of ['Confirm', 'Confirmar', 'Yes', 'OK', 'Accept', 'Pay', 'Delete', 'Eliminar', 'Share', 'Approve', 'Mandar', 'Start call', 'Archive', 'Cancel', 'Whatever']) {
      expect(pressPolicy(button(name), true), name).toBe('ask');
    }
    for (const role of ['menuitem', 'checkbox', 'radio', 'switch', 'option', 'made-up']) expect(pressPolicy(button('Everyone', { role }), true), role).toBe('ask');
  });
  test('plain navigation and starting a draft need no question', () => {
    for (const name of ['Compose', 'Search', 'Back', 'Close', 'Older', 'Next', 'Show more', 'Escrever', 'Pesquisar', 'Fechar', 'Schließen', 'Rechercher', 'Next (⌘→)', 'Show more…']) {
      expect(pressPolicy(button(name), false), name).toBe('ok');
    }
    for (const role of ['textbox', 'searchbox', 'combobox', 'tab']) expect(pressPolicy(button('To', { role }), false), role).toBe('ok');
    expect(pressPolicy(button('Send a message', { role: 'textbox' }), false)).toBe('ok'); // a message box, not a button
  });
  test('a harmless word inside a longer name is not enough', () => {
    for (const name of ['Close account', 'Search and delete', 'Next: pay']) expect(pressPolicy(button(name), true), name).toBe('ask');
  });
  test('Reply and Forward open a draft in mail, but may post elsewhere', () => {
    for (const name of ['Reply', 'Reply all', 'Forward', 'Responder', 'Responder a todos', 'Encaminhar', 'Antworten']) {
      expect(pressPolicy(button(name), true), name).toBe('ok');
      expect(pressPolicy(button(name), false), name).toBe('ask');
    }
  });
  test('links open pages of the same site; a link that leaves it, or names an action, asks', () => {
    const link = (name: string, leavesTo: string | null = null): PressTarget => button(name, { role: 'link', leavesTo });
    expect(pressPolicy(link('Inbox 3 unread'), true)).toBe('ok');
    expect(pressPolicy(link('Quarterly report'), true)).toBe('ok');
    expect(pressPolicy(link('Quarterly report', 'evil.example'), true)).toBe('ask');
    for (const name of ['Delete forever', 'Unsubscribe', 'Approve request', 'Eliminar', 'Pagar fatura', 'Confirm your address', 'Cancelar subscrição']) expect(pressPolicy(link(name), true), name).toBe('ask');
  });
});
