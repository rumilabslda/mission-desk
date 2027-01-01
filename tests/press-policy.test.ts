import { pressPolicy, type PressPlace, type PressTarget } from '../src/main/claude/press-policy';

const button = (name: string, extra: Partial<PressTarget> = {}): PressTarget => ({ role: 'button', name, labels: [name], leavesTo: null, opensPage: false, ...extra });
const link = (name: string, extra: Partial<PressTarget> = {}): PressTarget => button(name, { role: 'link', opensPage: true, ...extra });
const EVERYWHERE: PressPlace[] = ['mail', 'app', 'web'];

describe('what the in-app assistant may press', () => {
  test('anything that sends is never pressed, whichever label says so', () => {
    for (const name of ['Send', 'Enviar', 'Schedule send', 'Senden (⌘Enter)', '送信', 'Publish', 'Submit']) expect(pressPolicy(button(name), 'mail'), name).toBe('never');
    expect(pressPolicy(button('Done', { labels: ['Done', 'Send'] }), 'mail')).toBe('never'); // its tooltip, or the button around it
    expect(pressPolicy(button('', { labels: [] }), 'mail')).toBe('never'); // an icon could be Send
  });
  test('a button with consequences, or one nobody listed, asks the user', () => {
    for (const name of ['Confirm', 'Confirmar', 'Yes', 'OK', 'Accept', 'Pay', 'Delete', 'Eliminar', 'Share', 'Approve', 'Mandar', 'Start call', 'Archive', 'Cancel', 'Whatever']) {
      expect(pressPolicy(button(name), 'mail'), name).toBe('ask');
    }
    for (const role of ['menuitem', 'checkbox', 'radio', 'switch', 'option', 'made-up']) expect(pressPolicy(button('Everyone', { role }), 'mail'), role).toBe('ask');
  });
  test('words that can also mean "save changes" or "continue" ask', () => {
    for (const name of ['Atualizar', 'Actualizar', 'Actualiser', 'Aktualisieren', 'Aggiorna', 'Weiter', 'Avanti', 'Refresh']) expect(pressPolicy(button(name), 'app'), name).toBe('ask');
  });
  test('plain navigation and starting a draft need no question in the apps Mission Desk knows', () => {
    for (const name of ['Compose', 'Search', 'Back', 'Close', 'Older', 'Next', 'Show more', 'Escrever', 'Pesquisar', 'Fechar', 'Schließen', 'Rechercher', 'Next (⌘→)', 'Show more…']) {
      expect(pressPolicy(button(name), 'app'), name).toBe('ok');
      expect(pressPolicy(button(name), 'web'), name).toBe('ask'); // on any other site, "Close" may close a ticket
    }
    for (const where of EVERYWHERE) {
      for (const role of ['textbox', 'searchbox', 'combobox', 'tab']) expect(pressPolicy(button('To', { role }), where), role).toBe('ok');
      expect(pressPolicy(button('Send a message', { role: 'textbox' }), where)).toBe('ok'); // a message box, not a button
    }
  });
  test('a harmless name does not hide another label on the same button, nor a longer name', () => {
    expect(pressPolicy(button('Close', { labels: ['Close', 'Delete account'] }), 'app')).toBe('ask');
    for (const name of ['Close account', 'Search and delete', 'Next: pay']) expect(pressPolicy(button(name), 'app'), name).toBe('ask');
  });
  test('Reply and Forward open a draft in mail, but may post elsewhere', () => {
    for (const name of ['Reply', 'Reply all', 'Forward', 'Responder', 'Responder a todos', 'Encaminhar', 'Antworten']) {
      expect(pressPolicy(button(name), 'mail'), name).toBe('ok');
      expect(pressPolicy(button(name), 'app'), name).toBe('ask');
    }
  });
  test('a link that opens a page of the same site is fine; one that leaves it, or names an action, asks', () => {
    for (const where of EVERYWHERE) {
      expect(pressPolicy(link('Inbox 3 unread'), where)).toBe('ok');
      expect(pressPolicy(link('Quarterly report'), where)).toBe('ok');
      expect(pressPolicy(link('Quarterly report', { leavesTo: 'evil.example' }), where)).toBe('ask');
      for (const name of ['Delete forever', 'Unsubscribe', 'Approve request', 'Eliminar', 'Pagar fatura', 'Confirm your address', 'Cancelar subscrição', 'Archive', 'Arquivar', 'Move to trash', 'Empty trash', 'Report spam', 'Mark as read', 'Disconnect', 'Revoke', 'Merge', 'Deploy', 'Restore', 'Save', 'Guardar', 'Subscribe', 'Logout']) {
        expect(pressPolicy(link(name), where), name).toBe('ask');
      }
    }
  });
  test('a "link" that runs something instead of opening a page asks, except mail subjects', () => {
    const acts = link('Usuń', { opensPage: false });
    expect(pressPolicy(acts, 'web')).toBe('ask');
    expect(pressPolicy(acts, 'app')).toBe('ask');
    expect(pressPolicy(link('Quarterly report', { opensPage: false }), 'mail')).toBe('ok'); // Gmail's subjects have no address
  });
});
