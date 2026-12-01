export async function restorePayload(payload, { saveLedger, saveExtras, previousExtras } = {}) {
  if (!payload || !Array.isArray(payload.people) || typeof saveLedger !== 'function') return false;

  const hasExtras = payload.extras !== undefined && payload.extras !== null;
  if (hasExtras && typeof saveExtras !== 'function') return false;

  let extrasSaved = false;
  try {
    if (hasExtras) {
      extrasSaved = await saveExtras(payload.extras);
      if (!extrasSaved) return false;
    }

    const ledgerSaved = await saveLedger(payload.people);
    if (ledgerSaved) return true;

    if (extrasSaved && typeof saveExtras === 'function' && previousExtras !== undefined) {
      try { await saveExtras(previousExtras); } catch { /* best-effort rollback */ }
    }
    return false;
  } catch {
    if (extrasSaved && typeof saveExtras === 'function' && previousExtras !== undefined) {
      try { await saveExtras(previousExtras); } catch { /* best-effort rollback */ }
    }
    return false;
  }
}
