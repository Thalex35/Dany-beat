import { describe, expect, it } from "vitest";

import { classifyHttpUrl, findHttpUrls } from "@/lib/detected-links";

describe("findHttpUrls", () => {
  it("finds multiple HTTP(S) links and excludes surrounding punctuation", () => {
    expect(findHttpUrls("Voir https://example.com/a, puis http://example.org!")).toEqual([
      { url: "https://example.com/a", start: 5, end: 26 },
      { url: "http://example.org", start: 33, end: 51 },
    ]);
  });

  it("does not turn unsupported or malformed protocols into links", () => {
    expect(findHttpUrls("javascript:alert(1) ftp://example.com http://")).toEqual([]);
  });

  it("blocks local and credential-bearing destinations and flags unusual domains", () => {
    expect(classifyHttpUrl("http://127.0.0.1/admin")).toBe("blocked");
    expect(classifyHttpUrl("https://user:pass@example.com")).toBe("blocked");
    expect(classifyHttpUrl("https://xn--e1afmkfd.example")).toBe("warn");
    expect(classifyHttpUrl("https://example.com")).toBe("safe");
  });
});
