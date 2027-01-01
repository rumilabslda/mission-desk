/** What a control on a page is, read right before it is pressed (see describeScript). */
export interface PressTarget {
  role: string;
  /** The name get_elements shows. */
  name: string;
  /** Every short label on it and on a button or link around it. */
  labels: string[];
  /** For a link to another site: its host. */
  leavesTo: string | null;
  /** A link with a plain address on the same site (no "?…", which can act just by being opened). */
  opensPage: boolean;
}

/** Where the control is: a mail app, another app Mission Desk knows, or any other site (a custom app, a link tab). */
export type PressPlace = 'mail' | 'app' | 'web';

/**
 * Buttons that send a message or email, in the languages people use (the assistant never presses
 * them): anywhere in the name, so "Send (⌘Enter)", "Schedule send" and "Senden" all count.
 */
const SEND_NAME =
  /(^|[^\p{L}])(send|senden|absenden|versenden|envoyer|enviar|envia|invia|inviare|verzenden|versturen|verstuur|skicka|sende|wyślij|odeslat|odoslať|küldés|gönder|lähetä|отправить|надіслати|submit|post|publish|publicar|publier|veröffentlichen)($|[^\p{L}])|送信|发送|傳送|보내기|schedule send|programar (envío|envio)/iu;

const names = (list: string): Set<string> => new Set(list.split('|').map((s) => s.trim()));

/**
 * Buttons that only move around or start a draft, in the apps Mission Desk knows. The whole name must
 * match: "Close account" doesn't. Left out on purpose: words that also mean "save" or "continue" in
 * some language (Refresh: Atualizar, Aktualisieren; Next: Weiter, Avanti).
 */
const HARMLESS = names(
  'compose|new message|new mail|new email|search|back|go back|close|next|previous|older|newer|today|show more|show less|see more|see less|load more|more|expand|expand all|collapse|collapse all|menu|main menu|minimize|inbox|' +
    'escrever|compor|nova mensagem|novo email|novo e-mail|pesquisar|procurar|voltar|retroceder|fechar|seguinte|próximo|próxima|anterior|mais antigas|mais recentes|hoje|mostrar mais|mostrar menos|ver mais|ver menos|carregar mais|mais|expandir|expandir tudo|recolher|menu principal|minimizar|caixa de entrada|' +
    'redactar|nuevo mensaje|nuevo correo|buscar|atrás|volver|cerrar|siguiente|hoy|mostrar más|ver más|más|contraer|bandeja de entrada|' +
    'nouveau message|rechercher|retour|fermer|suivant|précédent|aujourd’hui|aujourd\'hui|afficher plus|voir plus|plus|développer|réduire|boîte de réception|' +
    'schreiben|neue nachricht|neue e-mail|suchen|zurück|schließen|nächste|vorherige|älter|neuer|heute|mehr anzeigen|mehr|weniger anzeigen|maximieren|einklappen|minimieren|posteingang|' +
    'scrivi|nuovo messaggio|cerca|indietro|chiudi|successivo|precedente|oggi|mostra altro|altro|espandi|comprimi|posta in arrivo|' +
    'opstellen|nieuw bericht|zoeken|terug|sluiten|volgende|vorige|vandaag|meer weergeven|meer|uitvouwen|samenvouwen|postvak in',
);

/** In a mail app these open a draft; in a comment box the same button posts it. */
const MAIL_DRAFT = names(
  'reply|reply all|reply to all|forward|responder|responder a todos|encaminhar|reencaminhar|reenviar|répondre|répondre à tous|transférer|antworten|allen antworten|weiterleiten|rispondi|rispondi a tutti|inoltra|beantwoorden|allen beantwoorden|doorsturen',
);

/** Words that make a control an action ("Approve request", "Unsubscribe"), not a page to open. */
const ACTION_WORD =
  /(^|[^\p{L}])(archive|trash|spam|mark|move|save|restore|subscribe|disconnect|revoke|merge|deploy|logout|arquivar|guardar|salvar|mover|lixo|restaurar|subscrever|desligar|revogar|marcar|archivar|papelera|suscribirse|revocar|archiver|enregistrer|déplacer|corbeille|restaurer|s’abonner|révoquer|archivieren|speichern|verschieben|papierkorb|wiederherstellen|abonnieren|widerrufen|archivia|salva|sposta|cestino|ripristina|iscriviti|revoca|archiveren|opslaan|verplaatsen|prullenbak|herstellen|abonneren|intrekken|delete|remove|unsubscribe|approve|accept|confirm|decline|reject|pay|buy|checkout|purchase|transfer|authorize|authorise|allow|grant|verify|activate|cancel|sign out|log out|share|invite|block|eliminar|apagar|excluir|remover|cancelar|aprovar|aceitar|confirmar|recusar|rejeitar|pagar|comprar|encomendar|transferir|autorizar|permitir|verificar|ativar|terminar sessão|sair|partilhar|compartilhar|convidar|denunciar|bloquear|borrar|quitar|aprobar|aceptar|rechazar|activar|cerrar sesión|compartir|invitar|supprimer|retirer|se désabonner|approuver|accepter|confirmer|refuser|payer|acheter|commander|autoriser|vérifier|activer|annuler|se déconnecter|partager|inviter|signaler|bloquer|löschen|entfernen|abbestellen|abmelden|genehmigen|annehmen|akzeptieren|bestätigen|ablehnen|bezahlen|zahlen|kaufen|bestellen|überweisen|erlauben|aktivieren|stornieren|kündigen|teilen|einladen|melden|blockieren|elimina|rimuovi|annulla|approva|accetta|conferma|rifiuta|paga|acquista|ordina|trasferisci|autorizza|consenti|verifica|attiva|esci|condividi|invita|segnala|blocca|verwijderen|afmelden|goedkeuren|accepteren|bevestigen|weigeren|betalen|kopen|overmaken|toestaan|verifiëren|activeren|annuleren|uitloggen|delen|uitnodigen|rapporteren|blokkeren)($|[^\p{L}])/iu;

/** "Next (⌘→)", "Show more…" → "next", "show more". */
const plain = (name: string): string =>
  name
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/[\s.…:›»]+$/, '')
    .trim()
    .toLowerCase();

/**
 * Whether the in-app assistant may press a control: 'never' (it sends, or has no name and could),
 * 'ok' (moves around, opens a page or starts a draft), or 'ask' the user, for everything else. An
 * email may try to steer the assistant to a button, so a button nobody listed is never simply pressed.
 */
export function pressPolicy(t: PressTarget, where: PressPlace): 'never' | 'ask' | 'ok' {
  if (t.role === 'textbox' || t.role === 'searchbox') return 'ok';
  const labels = [t.name, ...t.labels].filter((l) => l.trim());
  if (labels.some((l) => SEND_NAME.test(l))) return 'never';
  if (!labels.length && t.role !== 'combobox') return 'never';
  if (t.leavesTo) return 'ask';
  if (t.role === 'combobox' || t.role === 'tab') return 'ok';
  if (labels.some((l) => ACTION_WORD.test(l))) return 'ask';
  // A mail list's subjects are links without an address.
  if (t.role === 'link' && (t.opensPage || where === 'mail')) return 'ok';
  const name = plain(t.name);
  return (where !== 'web' && HARMLESS.has(name)) || (where === 'mail' && MAIL_DRAFT.has(name)) ? 'ok' : 'ask';
}
