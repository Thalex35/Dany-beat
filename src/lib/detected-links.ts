export type HttpUrlMatch = {
  url: string;
  start: number;
  end: number;
};

const URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;
const TRAILING_PUNCTUATION = /[.,;:!?)}\]]+$/;

function isPrivateIpv4(hostname: string) {
  const octets = hostname.split(".").map(Number);
  if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet > 255)) {
    return false;
  }
  const [first, second] = octets;
  if (first === undefined || second === undefined) return false;
  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    (first === 100 && second >= 64 && second <= 127) ||
    first >= 224
  );
}

export function classifyHttpUrl(url: string): "safe" | "warn" | "blocked" {
  const parsed = new URL(url);
  const hostname = parsed.hostname.toLowerCase();
  const mappedIpv4 = hostname.match(/^\[::ffff:(\d{1,3}(?:\.\d{1,3}){3})\]$/)?.[1];
  if (
    parsed.username ||
    parsed.password ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    (mappedIpv4 ? isPrivateIpv4(mappedIpv4) : isPrivateIpv4(hostname)) ||
    hostname === "[::]" ||
    hostname === "[::1]" ||
    /^\[f[cd]/.test(hostname) ||
    /^\[fe[89ab]/.test(hostname)
  ) {
    return "blocked";
  }
  if (
    hostname.startsWith("xn--") ||
    hostname.includes(".xn--") ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) ||
    hostname.startsWith("[")
  ) {
    return "warn";
  }
  return "safe";
}

export function findHttpUrls(text: string): HttpUrlMatch[] {
  const matches: HttpUrlMatch[] = [];
  for (const match of text.matchAll(URL_PATTERN)) {
    const url = match[0].replace(TRAILING_PUNCTUATION, "");
    if (!url) continue;

    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") continue;
      const start = match.index ?? 0;
      matches.push({ url, start, end: start + url.length });
    } catch {
      continue;
    }
  }
  return matches;
}
