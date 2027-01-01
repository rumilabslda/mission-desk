import type { UpdateEvent, UpdateMode } from '../../shared/updates';
import type { UpdateFiles } from './signature';

/** A new version was found: it is downloaded (or announced, for a .deb) only if Rumi Labs signed it. */
export async function handleAvailable(
  info: UpdateFiles,
  io: { mode: UpdateMode; verify(info: UpdateFiles): Promise<boolean>; apply(e: UpdateEvent): void; download(): Promise<unknown> },
): Promise<void> {
  const { version } = info;
  if (io.mode === 'auto') io.apply({ type: 'available', version }); // busy from here, so no other check starts
  try {
    if (!(await io.verify(info))) return io.apply({ type: 'unverified', version });
    if (io.mode === 'auto') await io.download();
    else io.apply({ type: 'available', version });
  } catch (e) {
    io.apply({ type: 'error', message: (e as Error)?.message ?? 'error' });
  }
}
