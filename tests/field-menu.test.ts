import { describe, expect, it } from 'vitest';
import { fieldMenuItems } from '../src/main/menu/field-menu-items';

const flags = { canUndo: true, canRedo: false, canCut: true, canCopy: true, canPaste: true, canSelectAll: true };

describe('fieldMenuItems', () => {
  it('gives a text field the editing commands', () => {
    const roles = fieldMenuItems({ isEditable: true, editFlags: flags }).map((i) => i.role ?? i.type);
    expect(roles).toEqual(['undo', 'redo', 'separator', 'cut', 'copy', 'paste', 'selectAll']);
  });

  it('greys out what the field cannot do now', () => {
    const items = fieldMenuItems({ isEditable: true, editFlags: { ...flags, canCut: false, canCopy: false } });
    const enabled = Object.fromEntries(items.filter((i) => i.role).map((i) => [i.role, i.enabled]));
    expect(enabled).toEqual({ undo: true, redo: false, cut: false, copy: false, paste: true, selectAll: true });
  });

  it('has nothing to show outside a text field', () => {
    expect(fieldMenuItems({ isEditable: false, editFlags: flags })).toEqual([]);
  });
});
