/**
 * Client-side validation for the anonymous 3-field SHIP form.
 * Contact details are stored only in the private product_maker_contacts table.
 */

export type ShipFormInput = {
  name?: string;
  description?: string;
  makerEmail?: string;
  makerSns?: string;
  url?: string;
  makerName?: string;
};

export type ShipFormErrors = {
  name?: string;
  description?: string;
  contact?: string;
  makerEmail?: string;
  makerSns?: string;
  url?: string;
  makerName?: string;
};

/** RPC payload shape for create_product_with_contact */
export type CreateProductWithContactPayload = {
  p_name: string;
  p_description: string;
  p_maker_email: string | null;
  p_maker_sns: string | null;
  p_url: string;
  p_maker_name: string | null;
  p_icon_url: string | null;
};

/** Matches server-side CHECK: ^[^@\s]+@[^@\s]+\.[^@\s]+$ */
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const MAX_NAME_LENGTH = 120;
export const MAX_DESCRIPTION_LENGTH = 2000;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_SNS_LENGTH = 200;
export const MAX_URL_LENGTH = 500;
export const MAX_MAKER_NAME_LENGTH = 80;

export function normalizeOptional(value?: string | null): string {
  if (value == null) return "";
  return value.trim();
}

export function isValidEmail(email: string): boolean {
  if (email === "") return false;
  if (email.length > MAX_EMAIL_LENGTH) return false;
  return EMAIL_RE.test(email);
}

export function isValidHttpUrl(url: string): boolean {
  if (url === "") return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validate the 3 required fields + optional URL / maker name.
 * Contact: at least one of email or SNS (both OK — not mutually exclusive).
 */
export function validateShipForm(input: ShipFormInput): ShipFormErrors {
  const name = normalizeOptional(input.name);
  const description = normalizeOptional(input.description);
  const email = normalizeOptional(input.makerEmail);
  const sns = normalizeOptional(input.makerSns);
  const url = normalizeOptional(input.url);
  const makerName = normalizeOptional(input.makerName);
  const errors: ShipFormErrors = {};

  if (name === "") {
    errors.name = "App or AI Skill Name is required.";
  } else if (name.length > MAX_NAME_LENGTH) {
    errors.name = `Name must be ${MAX_NAME_LENGTH} characters or fewer.`;
  }

  if (description === "") {
    errors.description = "Description is required.";
  } else if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`;
  }

  if (email === "" && sns === "") {
    errors.contact =
      "Enter at least one contact: email, SNS account, or both.";
  } else {
    if (email !== "" && !isValidEmail(email)) {
      errors.makerEmail = "Please enter a valid email address.";
    }
    if (sns !== "" && sns.length > MAX_SNS_LENGTH) {
      errors.makerSns = `SNS account must be ${MAX_SNS_LENGTH} characters or fewer.`;
    }
  }

  if (url !== "") {
    if (url.length > MAX_URL_LENGTH) {
      errors.url = `URL must be ${MAX_URL_LENGTH} characters or fewer.`;
    } else if (!isValidHttpUrl(url)) {
      errors.url = "URL must start with http:// or https://.";
    }
  }

  if (makerName !== "" && makerName.length > MAX_MAKER_NAME_LENGTH) {
    errors.makerName = `Maker name must be ${MAX_MAKER_NAME_LENGTH} characters or fewer.`;
  }

  return errors;
}

/**
 * Build the RPC payload. Both email and SNS are passed when provided
 * (not mutually exclusive — both are saved).
 */
export function buildCreateProductPayload(
  input: ShipFormInput,
  iconUrl?: string | null,
): CreateProductWithContactPayload {
  const name = normalizeOptional(input.name);
  const description = normalizeOptional(input.description);
  const email = normalizeOptional(input.makerEmail);
  const sns = normalizeOptional(input.makerSns);
  const url = normalizeOptional(input.url);
  const makerName = normalizeOptional(input.makerName);
  const icon = normalizeOptional(iconUrl);

  return {
    p_name: name,
    p_description: description,
    p_maker_email: email === "" ? null : email,
    p_maker_sns: sns === "" ? null : sns,
    p_url: url,
    p_maker_name: makerName === "" ? null : makerName,
    p_icon_url: icon === "" ? null : icon,
  };
}

/** Field names that must never appear in public product responses */
export const PRIVATE_CONTACT_FIELD_NAMES = [
  "maker_email",
  "maker_sns",
  "makerEmail",
  "makerSns",
] as const;

export function productHasPrivateContactFields(
  product: Record<string, unknown>,
): boolean {
  return PRIVATE_CONTACT_FIELD_NAMES.some((key) =>
    Object.prototype.hasOwnProperty.call(product, key),
  );
}
