import { describe, expect, it } from "vitest";

import {
  parseUploadedResumeData,
  stripDataPreamble,
} from "@/lib/upload-resume";

describe("parseUploadedResumeData", () => {
  it("extracts a complete <data> block into a partial ResumeData", () => {
    const reply = [
      "Extracting your contact info, education, experience, and skills…",
      `<data>${JSON.stringify({
        fullName: "Jane Cosmonaut",
        email: "jane@example.com",
        phone: "555-0100",
        skills: ["TypeScript", "Postgres", "Next.js"],
        experience: [
          {
            title: "Software Intern",
            company: "NovaSoft",
            location: "Remote",
            dates: "Summer 2024",
            bullets: [
              "Shipped a billing migration touching 10M rows",
              "Reduced p95 latency by 40%",
            ],
          },
        ],
        projects: [
          {
            name: "InternStellar",
            dates: "2024",
            description: "Career platform for college interns.",
          },
        ],
      })}</data>`,
    ].join("\n");

    const out = parseUploadedResumeData(reply);

    expect(out).not.toBeNull();
    expect(out?.fullName).toBe("Jane Cosmonaut");
    expect(out?.email).toBe("jane@example.com");
    expect(out?.skills).toEqual(["TypeScript", "Postgres", "Next.js"]);
    expect(out?.experience).toHaveLength(1);
    expect(out?.experience?.[0]).toMatchObject({
      title: "Software Intern",
      company: "NovaSoft",
      bullets: [
        "Shipped a billing migration touching 10M rows",
        "Reduced p95 latency by 40%",
      ],
    });
    expect(out?.projects?.[0]?.name).toBe("InternStellar");
  });

  it("ignores empty-string scalars but keeps populated ones", () => {
    const reply = `<data>${JSON.stringify({
      fullName: "Jane",
      email: "",
      phone: "   ",
      summary: "Software engineer with 3 years experience.",
    })}</data>`;
    const out = parseUploadedResumeData(reply);
    expect(out?.fullName).toBe("Jane");
    expect(out?.summary).toBe("Software engineer with 3 years experience.");
    expect(out).not.toHaveProperty("email");
    expect(out).not.toHaveProperty("phone");
  });

  it("filters out experience entries missing both title and company", () => {
    const reply = `<data>${JSON.stringify({
      experience: [
        { title: "", company: "", location: "", dates: "", bullets: [] },
        { title: "Lead", company: "Acme", bullets: ["Did stuff"] },
      ],
    })}</data>`;
    const out = parseUploadedResumeData(reply);
    expect(out?.experience).toHaveLength(1);
    expect(out?.experience?.[0]?.title).toBe("Lead");
  });

  it("filters out projects with no name", () => {
    const reply = `<data>${JSON.stringify({
      projects: [
        { name: "", dates: "2024", description: "..." },
        { name: "Real Project", dates: "", description: "Did it" },
      ],
    })}</data>`;
    const out = parseUploadedResumeData(reply);
    expect(out?.projects).toHaveLength(1);
    expect(out?.projects?.[0]?.name).toBe("Real Project");
  });

  it("returns null for missing or malformed data block", () => {
    expect(parseUploadedResumeData("")).toBeNull();
    expect(parseUploadedResumeData("Some preamble, no block here.")).toBeNull();
    expect(parseUploadedResumeData("<data>not json</data>")).toBeNull();
    expect(parseUploadedResumeData("<data>[\"array root\"]</data>")).toBeNull();
  });

  it("handles case-insensitive <DATA> tags from a wonky model", () => {
    const reply = `<DATA>${JSON.stringify({ fullName: "Jane" })}</DATA>`;
    expect(parseUploadedResumeData(reply)?.fullName).toBe("Jane");
  });

  it("rejects non-string skill entries silently", () => {
    const reply = `<data>${JSON.stringify({
      skills: ["TypeScript", 42, null, "Postgres"],
    })}</data>`;
    expect(parseUploadedResumeData(reply)?.skills).toEqual([
      "TypeScript",
      "Postgres",
    ]);
  });
});

describe("stripDataPreamble", () => {
  it("returns the text before the <data> tag, trimmed", () => {
    const text =
      "Extracting your contact info…\n<data>{\"fullName\":\"Jane\"}</data>";
    expect(stripDataPreamble(text)).toBe("Extracting your contact info…");
  });

  it("returns the full input when no <data> tag is present", () => {
    expect(stripDataPreamble("Still streaming the preamble")).toBe(
      "Still streaming the preamble",
    );
  });

  it("returns empty for empty input", () => {
    expect(stripDataPreamble("")).toBe("");
  });

  it("is case-insensitive on the opening tag", () => {
    expect(stripDataPreamble("Hello <DATA>{}</DATA>")).toBe("Hello");
  });
});
