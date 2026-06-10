export function extractDomain(url: string): string {
  try {
    const { hostname } = new URL(url);
    const parts = hostname.split('.');
    if (parts.length <= 2) return hostname;
    const tld = parts.slice(-2).join('.');
    if (parts.length > 2 && parts[parts.length - 2].length <= 3) {
      return parts.slice(-3).join('.');
    }
    return tld;
  } catch {
    return 'unknown';
  }
}

export function domainToPattern(domain: string): string {
  return `https://[*.]${domain}/*`;
}

export function isWhitelisted(domain: string, whitelist: string[]): boolean {
  return whitelist.some(
    (entry) => domain === entry || domain.endsWith(`.${entry}`),
  );
}
