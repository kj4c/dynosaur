export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startExportsWatcher } = await import("./lib/vault/watcher");
    await startExportsWatcher();
  }
}
