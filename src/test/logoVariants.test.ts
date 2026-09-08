import { describe, it, expect } from "vitest";
import { getVariantInfo, parseAndSortVariants, chunkVariants } from "../utils/logoVariants";

describe("logoVariants utility", () => {
  it("returns standard metadata for known variant keys", () => {
    const primary = getVariantInfo("primary");
    expect(primary.label).toBe("Primary Logo");
    expect(primary.order).toBe(1);

    const submark = getVariantInfo("submark");
    expect(submark.label).toBe("Submark");
    expect(submark.order).toBe(3);

    const favicon = getVariantInfo("favicon");
    expect(favicon.label).toBe("Favicon / Icon");
  });

  it("handles custom or unformatted keys gracefully", () => {
    const custom = getVariantInfo("monochrome_mark");
    expect(custom.label).toBe("Monochrome Mark");
    expect(custom.order).toBe(99);

    const custom2 = getVariantInfo("horizontal");
    expect(custom2.label).toBe("Horizontal Logo");
  });

  it("filters out empty or invalid variant URLs and sorts by official hierarchy", () => {
    const rawVariants = {
      favicon: "https://example.com/fav.png",
      stacked: "https://example.com/stacked.png",
      invalidEmpty: "   ",
      primary: "https://example.com/primary.png",
      secondary: "https://example.com/secondary.png",
    };

    const parsed = parseAndSortVariants(rawVariants);
    expect(parsed).toHaveLength(4);
    expect(parsed.map(p => p.key)).toEqual(["primary", "secondary", "stacked", "favicon"]);
    expect(parsed[0].label).toBe("Primary Logo");
    expect(parsed[3].label).toBe("Favicon / Icon");
  });

  it("handles null or empty inputs", () => {
    expect(parseAndSortVariants(null)).toEqual([]);
    expect(parseAndSortVariants(undefined)).toEqual([]);
    expect(parseAndSortVariants({})).toEqual([]);
  });

  it("chunks variants into requested page sizes", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const chunked = chunkVariants(items, 6);
    expect(chunked).toHaveLength(2);
    expect(chunked[0]).toHaveLength(6);
    expect(chunked[1]).toHaveLength(2);
  });
});
