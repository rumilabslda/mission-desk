import type { ContextMenuParams, MenuItemConstructorOptions } from 'electron';
import { t } from '../../shared/i18n';

/** The right-click menu of a text field in an app's page; empty anywhere else in the page. */
export function fieldMenuItems(p: { isEditable: boolean; editFlags: Pick<ContextMenuParams['editFlags'], 'canUndo' | 'canRedo' | 'canCut' | 'canCopy' | 'canPaste' | 'canSelectAll'> }): MenuItemConstructorOptions[] {
  if (!p.isEditable) return [];
  const can = p.editFlags;
  return [
    { role: 'undo', label: t('main.menu.undo'), enabled: can.canUndo },
    { role: 'redo', label: t('main.menu.redo'), enabled: can.canRedo },
    { type: 'separator' },
    { role: 'cut', label: t('main.menu.cut'), enabled: can.canCut },
    { role: 'copy', label: t('main.menu.copy'), enabled: can.canCopy },
    { role: 'paste', label: t('main.menu.paste'), enabled: can.canPaste },
    { role: 'selectAll', label: t('main.menu.selectAll'), enabled: can.canSelectAll },
  ];
}
