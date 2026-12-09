// Loading state with no DOM. Callers paint the UI.
export function createLoader() {
  let label = '';
  let value = 0;
  let status = 'idle';
  let message = '';

  function clamp(t) {
    const n = Number(t);
    if (!Number.isFinite(n)) return value;
    return Math.min(1, Math.max(0, n));
  }

  return {
    start(next) {
      label = next == null ? '' : String(next);
      value = 0;
      status = 'loading';
      message = '';
    },
    progress(t) {
      if (status !== 'loading') return;
      value = clamp(t);
    },
    done() {
      if (status === 'failed') return;
      value = 1;
      status = 'done';
      message = '';
    },
    fail(reason) {
      status = 'failed';
      message = reason == null ? '' : String(reason);
    },
  };
}
