export type MakerAccountChannel = "x" | "linkedin" | "email";

export interface MakerAccountValues {
  useX: boolean;
  useLinkedin: boolean;
  useEmail: boolean;
  makerXHandle: string;
  makerLinkedinUrl: string;
  makerEmail: string;
}

export type MakerAccountErrors = Partial<
  Record<"general" | "makerXHandle" | "makerLinkedinUrl" | "makerEmail", string>
>;

const X_HANDLE_RE = /^@?[A-Za-z0-9_]{1,15}$/;
const LINKEDIN_URL_RE =
  /^https?:\/\/([a-z0-9-]+\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+\/?(\?.*)?$/i;
const EMAIL_RE = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;

export function normalizeXHandle(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const withoutAt = trimmed.replace(/^@/, "");
  return withoutAt ? `@${withoutAt}` : "";
}

export function normalizeLinkedinUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(www\.)?linkedin\.com\//i.test(trimmed)) return `https://${trimmed}`;
  return trimmed;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidXHandle(raw: string): boolean {
  return X_HANDLE_RE.test(raw.trim());
}

export function isValidLinkedinUrl(raw: string): boolean {
  return LINKEDIN_URL_RE.test(normalizeLinkedinUrl(raw));
}

export function isValidEmail(raw: string): boolean {
  return EMAIL_RE.test(normalizeEmail(raw));
}

export function xHandleToProfileUrl(handle: string): string {
  const normalized = normalizeXHandle(handle);
  return `https://x.com/${normalized.replace(/^@/, "")}`;
}

/** True when the listing has at least one maker contact channel set. */
export function hasMakerAccount(input: {
  makerXHandle?: string | null;
  makerLinkedinUrl?: string | null;
  makerEmail?: string | null;
}): boolean {
  return Boolean(
    (input.makerXHandle && input.makerXHandle.trim()) ||
      (input.makerLinkedinUrl && input.makerLinkedinUrl.trim()) ||
      (input.makerEmail && input.makerEmail.trim())
  );
}

export function emptyMakerAccountValues(): MakerAccountValues {
  return {
    useX: false,
    useLinkedin: false,
    useEmail: false,
    makerXHandle: "",
    makerLinkedinUrl: "",
    makerEmail: "",
  };
}

export function validateMakerAccount(values: MakerAccountValues): MakerAccountErrors {
  const errors: MakerAccountErrors = {};
  const { useX, useLinkedin, useEmail } = values;

  if (!useX && !useLinkedin && !useEmail) {
    errors.general = "Select at least one maker account (X, LinkedIn, or email).";
    return errors;
  }

  if (useX) {
    if (!values.makerXHandle.trim()) {
      errors.makerXHandle = "Enter your X handle (e.g. @name).";
    } else if (!isValidXHandle(values.makerXHandle)) {
      errors.makerXHandle = "Use a valid X handle like @name (letters, numbers, underscore).";
    }
  }

  if (useLinkedin) {
    if (!values.makerLinkedinUrl.trim()) {
      errors.makerLinkedinUrl = "Enter your LinkedIn profile URL.";
    } else if (!isValidLinkedinUrl(values.makerLinkedinUrl)) {
      errors.makerLinkedinUrl =
        "Use a LinkedIn profile URL like https://www.linkedin.com/in/yourname";
    }
  }

  if (useEmail) {
    if (!values.makerEmail.trim()) {
      errors.makerEmail = "Enter your email address.";
    } else if (!isValidEmail(values.makerEmail)) {
      errors.makerEmail = "Enter a valid email address.";
    }
  }

  return errors;
}

export function makerAccountToPayload(values: MakerAccountValues): {
  makerXHandle?: string;
  makerLinkedinUrl?: string;
  makerEmail?: string;
} {
  return {
    makerXHandle: values.useX ? normalizeXHandle(values.makerXHandle) : undefined,
    makerLinkedinUrl: values.useLinkedin
      ? normalizeLinkedinUrl(values.makerLinkedinUrl)
      : undefined,
    makerEmail: values.useEmail ? normalizeEmail(values.makerEmail) : undefined,
  };
}
