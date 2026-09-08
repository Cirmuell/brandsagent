import { describe, it, expect, beforeEach, vi } from "vitest";
import { loadFontInBrowser } from "../utils/fontLoader";

describe("loadFontInBrowser", () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML = "";
  });

  it("safely ignores undefined, empty, or standard system fonts", async () => {
    await loadFontInBrowser(undefined);
    await loadFontInBrowser("");
    await loadFontInBrowser("Helvetica");
    await loadFontInBrowser("Arial");
    await loadFontInBrowser("sans-serif");
    expect(document.head.querySelectorAll("link")).toHaveLength(0);
  });

  it("injects Google Font link tag when no custom URL is provided", async () => {
    await loadFontInBrowser("Cinzel Decorative");
    const link = document.getElementById("google-font-cinzel-decorative") as HTMLLinkElement;
    expect(link).toBeTruthy();
    expect(link.rel).toBe("stylesheet");
    expect(link.href).toContain("family=Cinzel+Decorative");
  });

  it("does not duplicate Google Font link tag if already present", async () => {
    await loadFontInBrowser("Cinzel Decorative");
    await loadFontInBrowser("Cinzel Decorative");
    const links = document.querySelectorAll("#google-font-cinzel-decorative");
    expect(links).toHaveLength(1);
  });

  it("loads custom font via FontFace API when explicitUrl is provided", async () => {
    const mockAdd = vi.fn();
    const mockForEach = vi.fn();
    (document as any).fonts = {
      forEach: mockForEach,
      add: mockAdd,
    };

    const mockLoad = vi.fn().mockResolvedValue({ family: "BrandLuxuryCustom" });
    (window as any).FontFace = vi.fn().mockImplementation((name, source) => ({
      family: name,
      source,
      load: mockLoad,
    }));

    await loadFontInBrowser("BrandLuxuryCustom", "https://storage.example.com/custom.ttf");

    expect(window.FontFace).toHaveBeenCalledWith(
      "BrandLuxuryCustom",
      "url(https://storage.example.com/custom.ttf)"
    );
    expect(mockLoad).toHaveBeenCalled();
    expect(mockAdd).toHaveBeenCalled();
  });

  it("loads custom font from localStorage if previously stored", async () => {
    localStorage.setItem("custom_font_BrandLocalCustom", "https://storage.example.com/local.ttf");

    const mockAdd = vi.fn();
    (document as any).fonts = {
      forEach: vi.fn(),
      add: mockAdd,
    };

    const mockLoad = vi.fn().mockResolvedValue({ family: "BrandLocalCustom" });
    (window as any).FontFace = vi.fn().mockImplementation((name, source) => ({
      family: name,
      source,
      load: mockLoad,
    }));

    await loadFontInBrowser("BrandLocalCustom");

    expect(window.FontFace).toHaveBeenCalledWith(
      "BrandLocalCustom",
      "url(https://storage.example.com/local.ttf)"
    );
    expect(mockAdd).toHaveBeenCalled();
  });
});
