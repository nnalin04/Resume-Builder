export function buildBonacaTarget(baseUrl, requestUrl) {
  const prefix = '/api/bonaca/';
  const [path, query] = requestUrl.split('?');
  if (!path.startsWith(prefix)) {
    throw new Error('Invalid Bonaca proxy path');
  }

  const upstreamPath = path.slice(prefix.length);
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  return `${normalizedBase}/${upstreamPath}${query ? `?${query}` : ''}`;
}
