export function makePassPayload(token: string): string {
  return 'stayhaven:booking:' + token;
}

export function extractPassToken(payload: string): string | null {
  const match = /^stayhaven:booking:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(payload.trim());
  return match ? match[1] : null;
}
