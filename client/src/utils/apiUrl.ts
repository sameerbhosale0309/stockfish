export function getApiUrl(path: string): string {
  const rawBase =
    typeof import.meta !== 'undefined'
      ? (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
          ?.VITE_API_URL
      : undefined;
  const base = rawBase?.trim().replace(/\/+$/, '') || '';
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${normalizedPath}` : normalizedPath;
}
