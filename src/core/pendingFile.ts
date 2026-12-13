/**
 * Hands a dropped file from one page to the next without putting it in a URL or storage.
 * Lives in memory only: a page reload loses it, which is the intent.
 */
let pending: File | null = null;

export const pendingFile = {
  set(file: File) { pending = file; },
  /** Returns the file once, then forgets it. */
  take(): File | null {
    const f = pending;
    pending = null;
    return f;
  },
};
