const chains = new Map<string, Promise<void>>();

/** Serialize vault writes for one garment so ingest and UI edits cannot clobber meta.json. */
export async function withVaultLock<T>(
  key: string,
  fn: () => Promise<T>,
): Promise<T> {
  const previous = chains.get(key) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const next = previous.catch(() => undefined).then(() => gate);
  chains.set(key, next);

  await previous.catch(() => undefined);
  try {
    return await fn();
  } finally {
    release();
    if (chains.get(key) === next) {
      chains.delete(key);
    }
  }
}
