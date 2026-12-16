import { Mail, Linkedin, Lock } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { MakerAccountErrors, MakerAccountValues } from "@/lib/makerAccount";

const XIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

interface MakerAccountFieldsProps {
  values: MakerAccountValues;
  errors?: MakerAccountErrors;
  onChange: (next: MakerAccountValues) => void;
  idPrefix?: string;
  compact?: boolean;
}

export function MakerAccountFields({
  values,
  errors = {},
  onChange,
  idPrefix = "maker",
  compact = false,
}: MakerAccountFieldsProps) {
  const patch = (partial: Partial<MakerAccountValues>) =>
    onChange({ ...values, ...partial });

  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      <div>
        <p className="text-sm font-medium text-foreground">Maker account *</p>
        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
          How we reach you about this SHIP (follow-ups, image tips, etc.). Choose one or more —
          not a display name. X and LinkedIn are public; email stays private.
        </p>
      </div>

      {errors.general && (
        <p className="text-xs text-destructive" role="alert">
          {errors.general}
        </p>
      )}

      {/* X */}
      <div className="rounded-lg border border-border bg-background/60 p-3 space-y-2">
        <div className="flex items-start gap-3">
          <Checkbox
            id={`${idPrefix}-use-x`}
            checked={values.useX}
            onCheckedChange={(checked) => patch({ useX: checked === true })}
            className="mt-0.5"
          />
          <div className="flex-1 min-w-0 space-y-2">
            <Label
              htmlFor={`${idPrefix}-use-x`}
              className="flex items-center gap-2 text-sm font-medium cursor-pointer"
            >
              <XIcon className="h-3.5 w-3.5" />
              X handle
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground font-normal">
                Public
              </span>
            </Label>
            {values.useX && (
              <>
                <Input
                  id={`${idPrefix}-x`}
                  value={values.makerXHandle}
                  onChange={(e) => patch({ makerXHandle: e.target.value })}
                  placeholder="@yourname"
                  autoComplete="username"
                  className="bg-secondary border-transparent focus:border-border"
                />
                {errors.makerXHandle && (
                  <p className="text-xs text-destructive">{errors.makerXHandle}</p>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* LinkedIn */}
      <div className="rounded-lg border border-border bg-background/60 p-3 space-y-2">
        <div className="flex items-start gap-3">
          <Checkbox
            id={`${idPrefix}-use-linkedin`}
            checked={values.useLinkedin}
            onCheckedChange={(checked) => patch({ useLinkedin: checked === true })}
            className="mt-0.5"
          />
          <div className="flex-1 min-w-0 space-y-2">
            <Label
              htmlFor={`${idPrefix}-use-linkedin`}
              className="flex items-center gap-2 text-sm font-medium cursor-pointer"
            >
              <Linkedin className="h-3.5 w-3.5" />
              LinkedIn profile URL
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground font-normal">
                Public
              </span>
            </Label>
            {values.useLinkedin && (
              <>
                <Input
                  id={`${idPrefix}-linkedin`}
                  value={values.makerLinkedinUrl}
                  onChange={(e) => patch({ makerLinkedinUrl: e.target.value })}
                  placeholder="https://www.linkedin.com/in/yourname"
                  autoComplete="url"
                  className="bg-secondary border-transparent focus:border-border"
                />
                {errors.makerLinkedinUrl && (
                  <p className="text-xs text-destructive">{errors.makerLinkedinUrl}</p>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Email */}
      <div className="rounded-lg border border-border bg-background/60 p-3 space-y-2">
        <div className="flex items-start gap-3">
          <Checkbox
            id={`${idPrefix}-use-email`}
            checked={values.useEmail}
            onCheckedChange={(checked) => patch({ useEmail: checked === true })}
            className="mt-0.5"
          />
          <div className="flex-1 min-w-0 space-y-2">
            <Label
              htmlFor={`${idPrefix}-use-email`}
              className="flex items-center gap-2 text-sm font-medium cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5" />
              Email address
              <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground font-normal">
                <Lock className="h-3 w-3" />
                Private
              </span>
            </Label>
            {values.useEmail && (
              <>
                <Input
                  id={`${idPrefix}-email`}
                  type="email"
                  value={values.makerEmail}
                  onChange={(e) => patch({ makerEmail: e.target.value })}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="bg-secondary border-transparent focus:border-border"
                />
                <p className="text-[11px] text-muted-foreground">
                  Only you and VibeRush admins can see this. Never shown on public pages.
                </p>
                {errors.makerEmail && (
                  <p className="text-xs text-destructive">{errors.makerEmail}</p>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
