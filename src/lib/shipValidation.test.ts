import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildCreateProductPayload,
  isValidEmail,
  isValidHttpUrl,
  MAX_DESCRIPTION_LENGTH,
  MAX_NAME_LENGTH,
  MAX_SNS_LENGTH,
  PRIVATE_CONTACT_FIELD_NAMES,
  productHasPrivateContactFields,
  validateShipForm,
} from "./shipValidation";

describe("validateShipForm", () => {
  const validBase = {
    name: "VibeFlow",
    description: "What does your app do, in one line?",
    makerEmail: "you@example.com",
    makerSns: "",
  };

  it("rejects missing name", () => {
    const errors = validateShipForm({ ...validBase, name: "  " });
    expect(errors.name).toBeDefined();
    expect(errors.description).toBeUndefined();
  });

  it("rejects missing description", () => {
    const errors = validateShipForm({ ...validBase, description: "" });
    expect(errors.description).toBeDefined();
  });

  it("rejects when both contacts are empty", () => {
    const errors = validateShipForm({
      ...validBase,
      makerEmail: "",
      makerSns: "  ",
    });
    expect(errors.contact).toMatch(/at least one contact/i);
    expect(errors.makerEmail).toBeUndefined();
    expect(errors.makerSns).toBeUndefined();
  });

  it("accepts email only", () => {
    expect(
      validateShipForm({
        ...validBase,
        makerEmail: "maker@example.com",
        makerSns: "",
      }),
    ).toEqual({});
  });

  it("accepts SNS only", () => {
    expect(
      validateShipForm({
        ...validBase,
        makerEmail: "",
        makerSns: "@handle",
      }),
    ).toEqual({});
    expect(
      validateShipForm({
        ...validBase,
        makerEmail: " ",
        makerSns: "https://www.linkedin.com/in/example",
      }),
    ).toEqual({});
  });

  it("accepts both email and SNS (not mutually exclusive)", () => {
    expect(
      validateShipForm({
        ...validBase,
        makerEmail: "maker@example.com",
        makerSns: "@handle",
      }),
    ).toEqual({});
  });

  it("rejects invalid email format", () => {
    const errors = validateShipForm({
      ...validBase,
      makerEmail: "not-an-email",
      makerSns: "",
    });
    expect(errors.makerEmail).toMatch(/valid email/i);
    expect(errors.contact).toBeUndefined();
  });

  it("rejects invalid URL scheme", () => {
    const errors = validateShipForm({
      ...validBase,
      url: "javascript:alert(1)",
    });
    expect(errors.url).toMatch(/http:\/\/ or https:\/\//i);
  });

  it("rejects non-http URL schemes", () => {
    const errors = validateShipForm({
      ...validBase,
      url: "ftp://example.com",
    });
    expect(errors.url).toBeDefined();
  });

  it("accepts optional URL and maker name omitted", () => {
    expect(
      validateShipForm({
        ...validBase,
        url: "",
        makerName: "",
      }),
    ).toEqual({});
  });

  it("accepts optional URL and maker name when provided", () => {
    expect(
      validateShipForm({
        ...validBase,
        url: "https://example.com",
        makerName: "Jane Doe",
      }),
    ).toEqual({});
  });

  it("rejects name that is too long", () => {
    const errors = validateShipForm({
      ...validBase,
      name: "x".repeat(MAX_NAME_LENGTH + 1),
    });
    expect(errors.name).toContain(String(MAX_NAME_LENGTH));
  });

  it("rejects description that is too long", () => {
    const errors = validateShipForm({
      ...validBase,
      description: "x".repeat(MAX_DESCRIPTION_LENGTH + 1),
    });
    expect(errors.description).toContain(String(MAX_DESCRIPTION_LENGTH));
  });

  it("rejects SNS that is too long", () => {
    const errors = validateShipForm({
      ...validBase,
      makerEmail: "",
      makerSns: "x".repeat(MAX_SNS_LENGTH + 1),
    });
    expect(errors.makerSns).toContain(String(MAX_SNS_LENGTH));
  });
});

describe("buildCreateProductPayload", () => {
  it("passes both p_maker_email and p_maker_sns when both are provided", () => {
    const payload = buildCreateProductPayload({
      name: "VibeFlow",
      description: "A flow app",
      makerEmail: "maker@example.com",
      makerSns: "@handle",
      url: "https://example.com",
      makerName: "Jane Doe",
    });

    expect(payload.p_maker_email).toBe("maker@example.com");
    expect(payload.p_maker_sns).toBe("@handle");
    expect(payload.p_name).toBe("VibeFlow");
    expect(payload.p_description).toBe("A flow app");
    expect(payload.p_url).toBe("https://example.com");
    expect(payload.p_maker_name).toBe("Jane Doe");
  });

  it("nulls empty optional contact fields without dropping the other", () => {
    expect(
      buildCreateProductPayload({
        name: "A",
        description: "B",
        makerEmail: "a@b.co",
        makerSns: "",
      }).p_maker_sns,
    ).toBeNull();

    expect(
      buildCreateProductPayload({
        name: "A",
        description: "B",
        makerEmail: "",
        makerSns: "@x",
      }).p_maker_email,
    ).toBeNull();
  });
});

describe("isValidEmail / isValidHttpUrl", () => {
  it("accepts common email formats", () => {
    expect(isValidEmail("a@b.co")).toBe(true);
    expect(isValidEmail("first.last+tag@mail.example.com")).toBe(true);
  });

  it("rejects invalid emails", () => {
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail("plain")).toBe(false);
    expect(isValidEmail("@nodomain")).toBe(false);
    expect(isValidEmail("a@b")).toBe(false);
  });

  it("accepts http(s) URLs only", () => {
    expect(isValidHttpUrl("https://example.com")).toBe(true);
    expect(isValidHttpUrl("http://example.com/path")).toBe(true);
    expect(isValidHttpUrl("")).toBe(true);
    expect(isValidHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isValidHttpUrl("not-a-url")).toBe(false);
  });
});

describe("private contact fields must not leak into public products", () => {
  it("detects private contact keys", () => {
    expect(
      productHasPrivateContactFields({
        id: "1",
        maker_email: "leak@example.com",
      }),
    ).toBe(true);
    expect(
      productHasPrivateContactFields({
        id: "1",
        name: "safe",
      }),
    ).toBe(false);
    for (const key of PRIVATE_CONTACT_FIELD_NAMES) {
      expect(key.toLowerCase()).toMatch(/email|sns/);
    }
  });

  it("QuickShipForm calls create_product_with_contact with both contact params", () => {
    const source = readFileSync(
      join(import.meta.dirname, "../components/QuickShipForm.tsx"),
      "utf8",
    );
    expect(source).toContain('rpc("create_product_with_contact"');
    expect(source).toContain("buildCreateProductPayload");
    expect(source).not.toMatch(/contact_email\s*:/);
    // Form UI is required 3 fields only — no optional URL/Maker accordion
    expect(source).not.toContain("Add URL & Maker Name");
    expect(source).not.toContain("Collapsible");
    expect(source).toContain("SHIP →");
  });

  it("App routes /ship and /ship-guide to ShipGuide", () => {
    const source = readFileSync(
      join(import.meta.dirname, "../App.tsx"),
      "utf8",
    );
    expect(source).toContain('path="/ship"');
    expect(source).toContain('path="/ship-guide"');
    expect(source).toContain("element={<ShipGuide />}");
    expect(source).not.toMatch(/from ["'].*\/pages\/Ship["']/);
  });
});

describe("migration privacy & dual-contact INSERT", () => {
  const sql = readFileSync(
    join(
      import.meta.dirname,
      "../../supabase/migrations/20261225000000_product_maker_contacts.sql",
    ),
    "utf8",
  );

  it("enables RLS and revokes direct access from anon/authenticated/public", () => {
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.product_maker_contacts");
    expect(sql).toContain("ENABLE ROW LEVEL SECURITY");
    expect(sql).toContain(
      "REVOKE ALL ON TABLE public.product_maker_contacts FROM anon, authenticated, public",
    );
    expect(sql).toContain("SECURITY DEFINER");
    expect(sql).toContain("create_product_with_contact");
    expect(sql).toContain("ALTER COLUMN user_id DROP NOT NULL");
    expect(sql).toContain("contact_email");
    expect(sql).toContain("''");
  });

  it("RPC inserts both maker_email and maker_sns (OR required, not XOR)", () => {
    expect(sql).toContain("maker_email text");
    expect(sql).toContain("maker_sns text");
    expect(sql).toMatch(
      /nullif\(btrim\(coalesce\(maker_email, ''\)\), ''\) IS NOT NULL\s*OR\s*nullif\(btrim\(coalesce\(maker_sns, ''\)\), ''\) IS NOT NULL/,
    );
    expect(sql).not.toMatch(/XOR|exactly one/i);
    expect(sql).toContain(
      "INSERT INTO public.product_maker_contacts (product_id, maker_email, maker_sns)",
    );
    expect(sql).toContain("VALUES (v_row.id, v_email, v_sns)");
    expect(sql).toContain("user_id");
    expect(sql).toContain("auth.uid()");
    // Never store private email on public.products
    expect(sql).toMatch(/contact_email,\s*\n\s*icon_url/);
    expect(sql).toMatch(/'',\s*\n\s*v_icon_url/);
  });

  it("grants EXECUTE to anon and authenticated only", () => {
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.create_product_with_contact FROM PUBLIC",
    );
    expect(sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.create_product_with_contact TO anon, authenticated",
    );
  });
});
