import { describe, expect, it } from "vitest";
import {
  hasMakerAccount,
  isValidEmail,
  isValidLinkedinUrl,
  isValidXHandle,
  makerAccountToPayload,
  normalizeXHandle,
  validateMakerAccount,
  emptyMakerAccountValues,
} from "@/lib/makerAccount";

describe("makerAccount validation", () => {
  it("accepts X handles with or without @", () => {
    expect(isValidXHandle("@viberush")).toBe(true);
    expect(isValidXHandle("viberush")).toBe(true);
    expect(isValidXHandle("bad handle")).toBe(false);
    expect(normalizeXHandle("viberush")).toBe("@viberush");
  });

  it("accepts LinkedIn profile URLs only", () => {
    expect(isValidLinkedinUrl("https://www.linkedin.com/in/jane-doe")).toBe(true);
    expect(isValidLinkedinUrl("https://linkedin.com/in/jane_doe/")).toBe(true);
    expect(isValidLinkedinUrl("https://linkedin.com/company/acme")).toBe(false);
    expect(isValidLinkedinUrl("not-a-url")).toBe(false);
  });

  it("accepts emails", () => {
    expect(isValidEmail("you@example.com")).toBe(true);
    expect(isValidEmail("bad")).toBe(false);
  });

  it("requires at least one channel", () => {
    const errors = validateMakerAccount(emptyMakerAccountValues());
    expect(errors.general).toBeTruthy();
  });

  it("validates only selected channels", () => {
    const errors = validateMakerAccount({
      ...emptyMakerAccountValues(),
      useX: true,
      makerXHandle: "@@",
    });
    expect(errors.makerXHandle).toBeTruthy();
  });

  it("builds payload from selected channels", () => {
    const payload = makerAccountToPayload({
      useX: true,
      useLinkedin: false,
      useEmail: true,
      makerXHandle: "maker",
      makerLinkedinUrl: "https://linkedin.com/in/x",
      makerEmail: "Maker@Example.COM",
    });
    expect(payload).toEqual({
      makerXHandle: "@maker",
      makerLinkedinUrl: undefined,
      makerEmail: "maker@example.com",
    });
  });

  it("detects whether a maker account is present", () => {
    expect(hasMakerAccount({ makerXHandle: "@a" })).toBe(true);
    expect(hasMakerAccount({ makerEmail: "a@b.co" })).toBe(true);
    expect(hasMakerAccount({})).toBe(false);
  });
});
