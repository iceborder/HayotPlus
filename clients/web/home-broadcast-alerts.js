const hourlyMs = 3_600_000;
const dailyLimit = 3;
const ledgerKey = 'hayot-foreground-alerts';

export function activeApprovedBroadcasts(alerts, now) {
  return (alerts ?? []).filter(alert => alert?.state === 'approved' && alert.synthetic === false
    && typeof alert.original_text === 'string' && alert.original_text.trim()
    && alert.id != null && Date.parse(alert.valid_until) > now);
}

export function selectForegroundAlert(alerts, now, ledger) {
  const localDate = new Date(now + 5 * hourlyMs);
  const day = localDate.toISOString().slice(0, 10);
  const hour = localDate.getUTCHours();
  const delivered = ledger?.day === day && Array.isArray(ledger.delivered) ? ledger.delivered : [];
  if (hour < 7 || hour >= 22 || delivered.length >= dailyLimit) return null;
  const eligible = activeApprovedBroadcasts(alerts, now);
  const latest = eligible.find(alert => !delivered.includes(String(alert.id)));
  if (!latest) return null;
  return { alert: latest, nextLedger: { day, delivered: [...delivered, String(latest.id)] } };
}

export function readAlertLedger() {
  try { return JSON.parse(localStorage.getItem(ledgerKey)); } catch { return null; }
}

export function writeAlertLedger(value) {
  try { localStorage.setItem(ledgerKey, JSON.stringify(value)); } catch { /* In-memory deduplication still applies. */ }
}
