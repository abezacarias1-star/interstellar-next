import { describe, it, expect } from "vitest";

// upload-transcript.server.ts starts with `import "server-only"`, which throws
// when imported outside an RSC bundle. The `server-only` resolve alias in
// vitest.config.ts maps it to a no-op stub so these pure helpers are testable.
import { normalizeGpa, parseTranscriptGpa } from "@/lib/upload-transcript.server";

describe("normalizeGpa", () => {
  describe("valid GPAs", () => {
    it("formats a plain decimal to two places", () => {
      expect(normalizeGpa("3.8")).toBe("3.80");
    });

    it("formats an integer GPA", () => {
      expect(normalizeGpa("4")).toBe("4.00");
    });

    it("rounds to two decimals", () => {
      expect(normalizeGpa("3.756")).toBe("3.76");
    });

    it("accepts the 4.0 value", () => {
      expect(normalizeGpa("4.0")).toBe("4.00");
    });

    it("accepts the 5.0 upper boundary (weighted scale)", () => {
      expect(normalizeGpa("5.0")).toBe("5.00");
      expect(normalizeGpa("5")).toBe("5.00");
    });
  });

  describe("weird string formatting", () => {
    it("trims surrounding whitespace", () => {
      expect(normalizeGpa("  3.5  ")).toBe("3.50");
    });

    it("ignores a label prefix", () => {
      expect(normalizeGpa("GPA: 3.92")).toBe("3.92");
    });

    it("takes the GPA and ignores a /4.0 scale suffix", () => {
      expect(normalizeGpa("3.92 / 4.0")).toBe("3.92");
      expect(normalizeGpa("3.92/4.0")).toBe("3.92");
    });

    it("ignores trailing honors text", () => {
      expect(normalizeGpa("4.0 (cum laude)")).toBe("4.00");
    });
  });

  describe("rejected values", () => {
    it("rejects GPAs over 5.0", () => {
      expect(normalizeGpa("5.1")).toBeNull();
      expect(normalizeGpa("6.0")).toBeNull();
      expect(normalizeGpa("10")).toBeNull();
    });

    it("rejects negative numbers", () => {
      expect(normalizeGpa("-3.5")).toBeNull();
      expect(normalizeGpa("-0.1")).toBeNull();
      expect(normalizeGpa("  -4.0  ")).toBeNull();
    });

    it("rejects a unicode-minus negative", () => {
      expect(normalizeGpa("−3.5")).toBeNull();
    });

    it("rejects zero", () => {
      expect(normalizeGpa("0")).toBeNull();
      expect(normalizeGpa("0.0")).toBeNull();
    });

    it("rejects empty / whitespace-only input", () => {
      expect(normalizeGpa("")).toBeNull();
      expect(normalizeGpa("   ")).toBeNull();
    });

    it("rejects strings with no numeric token", () => {
      expect(normalizeGpa("N/A")).toBeNull();
      expect(normalizeGpa("Dean's List")).toBeNull();
    });
  });
});

describe("parseTranscriptGpa", () => {
  describe("valid <data> blocks", () => {
    it("extracts a string gpa", () => {
      expect(
        parseTranscriptGpa('<data>{"gpa":"3.85","scale":"4.0","found":true}</data>'),
      ).toBe("3.85");
    });

    it("extracts a numeric gpa", () => {
      expect(parseTranscriptGpa('<data>{"gpa":3.7,"found":true}</data>')).toBe("3.70");
    });

    it("ignores preamble and trailing prose around the block", () => {
      const reply =
        "Sure — here is what I found.\n" +
        '<data>{"gpa":"3.9","found":true}</data>\n' +
        "Let me know if you need anything else!";
      expect(parseTranscriptGpa(reply)).toBe("3.90");
    });

    it("matches the <data> tag case-insensitively", () => {
      expect(parseTranscriptGpa('<DATA>{"gpa":"3.5"}</DATA>')).toBe("3.50");
    });

    it('treats a missing "found" key as found', () => {
      expect(parseTranscriptGpa('<data>{"gpa":"3.2"}</data>')).toBe("3.20");
    });

    it("normalizes a messily-formatted gpa value inside the block", () => {
      expect(
        parseTranscriptGpa('<data>{"gpa":"GPA 3.92 / 4.0","found":true}</data>'),
      ).toBe("3.92");
    });
  });

  describe("null results", () => {
    it("returns null when found is false", () => {
      expect(parseTranscriptGpa('<data>{"gpa":"3.9","found":false}</data>')).toBeNull();
    });

    it("returns null when there is no <data> block", () => {
      expect(
        parseTranscriptGpa("I could not find a cumulative GPA on this transcript."),
      ).toBeNull();
    });

    it("returns null for empty input", () => {
      expect(parseTranscriptGpa("")).toBeNull();
    });

    it("returns null for malformed JSON", () => {
      expect(parseTranscriptGpa("<data>{gpa: 3.8}</data>")).toBeNull();
    });

    it("returns null when the gpa key is absent", () => {
      expect(parseTranscriptGpa('<data>{"found":true}</data>')).toBeNull();
    });

    it("returns null when gpa is null", () => {
      expect(parseTranscriptGpa('<data>{"gpa":null,"found":true}</data>')).toBeNull();
    });

    it("returns null when the JSON is a bare string, not an object", () => {
      expect(parseTranscriptGpa('<data>"3.8"</data>')).toBeNull();
    });

    it("rejects an out-of-range gpa inside a valid block", () => {
      expect(parseTranscriptGpa('<data>{"gpa":"6.0","found":true}</data>')).toBeNull();
    });

    it("rejects a negative gpa inside a valid block", () => {
      expect(parseTranscriptGpa('<data>{"gpa":"-3.0","found":true}</data>')).toBeNull();
    });
  });
});
