export const DEFAULT_SETTINGS = {
  dairyName: 'Shiva Dairy Asalatganj',
  ownerPhone: '9120523867',
  ownerPin: '1234',
  address: 'Asalatganj, Rasulabad, Kanpur Dehat',
  whatsappWebhookUrl: '',
  whatsappApiToken: '',
};

export function getTodayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60 * 1000);
  return local.toISOString().split('T')[0];
}

export function getCurrentTimeFormatted() {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function getAutoShift() {
  const hour = new Date().getHours();
  return hour < 13 ? 'Morning' : 'Evening';
}
