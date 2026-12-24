import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ChevronDown, ChevronRight, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { supabase } from "@/lib/supabase";
import { fireConfetti } from "@/lib/confetti";
import { getProductIconUrl } from "@/lib/iconUtils";
import { cn } from "@/lib/utils";
import {
  buildCreateProductPayload,
  validateShipForm,
  type ShipFormErrors,
} from "@/lib/shipValidation";
import type { DbProduct } from "@/types/database";
import { dbProductToProduct } from "@/types/database";

function StepBadge({ n }: { n: number }) {
  return (
    <span
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white"
      aria-hidden
    >
      {n}
    </span>
  );
}

type QuickShipFormProps = {
  /** Extra class on the outer wrapper */
  className?: string;
  /** Fired after a successful ship (optional; form still shows success UI) */
  onShipped?: (productId: string) => void;
};

export function QuickShipForm({ className, onShipped }: QuickShipFormProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [makerEmail, setMakerEmail] = useState("");
  const [makerSns, setMakerSns] = useState("");
  const [url, setUrl] = useState("");
  const [makerName, setMakerName] = useState("");
  const [showOptional, setShowOptional] = useState(false);
  const [errors, setErrors] = useState<ShipFormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [shipped, setShipped] = useState(false);
  const [shippedProductId, setShippedProductId] = useState<string | null>(null);

  const reset = () => {
    setName("");
    setDescription("");
    setMakerEmail("");
    setMakerSns("");
    setUrl("");
    setMakerName("");
    setShowOptional(false);
    setErrors({});
    setShipped(false);
    setShippedProductId(null);
    setSubmitting(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const input = { name, description, makerEmail, makerSns, url, makerName };
    const next = validateShipForm(input);
    setErrors(next);
    if (next.url || next.makerName) setShowOptional(true);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      const iconUrl = getProductIconUrl(name.trim());
      const payload = buildCreateProductPayload(input, iconUrl);

      const { data, error } = await supabase.rpc("create_product_with_contact", payload);

      if (error) throw error;

      const row = (Array.isArray(data) ? data[0] : data) as DbProduct | null;
      if (!row?.id) {
        throw new Error("Ship failed. Please try again in a moment.");
      }

      // Ensure frontend product shape is valid even when user_id is null
      dbProductToProduct(row);

      fireConfetti();
      setShipped(true);
      setShippedProductId(row.id);
      onShipped?.(row.id);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Ship failed. Please try again in a moment.";
      setErrors({ name: message });
    } finally {
      setSubmitting(false);
    }
  };

  if (shipped) {
    return (
      <div
        className={cn(
          "rounded-2xl border border-border bg-card p-6 sm:p-8 text-center space-y-4",
          className,
        )}
      >
        <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto" aria-hidden />
        <h3 className="text-xl font-bold text-foreground">Shipped! 🎉</h3>
        <p className="text-sm text-muted-foreground">
          Your app is now live on VibeRush. You can add more details later.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button variant="outline" type="button" onClick={reset}>
            Ship another
          </Button>
          {shippedProductId && (
            <Button asChild className="gap-1">
              <Link to={`/product/${shippedProductId}`}>
                View your app <ChevronRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form
      className={cn("space-y-5", className)}
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="space-y-5">
        <div>
          <label
            htmlFor="ship-name"
            className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground"
          >
            <StepBadge n={1} />
            App or AI Skill Name
            <span className="text-xs font-normal text-muted-foreground">(Required)</span>
          </label>
          <Input
            id="ship-name"
            type="text"
            value={name}
            maxLength={120}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((p) => ({ ...p, name: undefined }));
            }}
            placeholder="e.g. VibeFlow"
            className="bg-background"
          />
          {errors.name && (
            <p className="mt-2 text-sm text-destructive" role="alert">
              {errors.name}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="ship-description"
            className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground"
          >
            <StepBadge n={2} />
            Description
            <span className="text-xs font-normal text-muted-foreground">(Required)</span>
          </label>
          <Textarea
            id="ship-description"
            value={description}
            maxLength={2000}
            onChange={(e) => {
              setDescription(e.target.value);
              setErrors((p) => ({ ...p, description: undefined }));
            }}
            placeholder="What does your app do, in one line?"
            rows={3}
            className="bg-background resize-none"
          />
          {errors.description && (
            <p className="mt-2 text-sm text-destructive" role="alert">
              {errors.description}
            </p>
          )}
        </div>

        <fieldset className="rounded-2xl border border-border bg-card/40 p-4 sm:p-5">
          <legend className="sr-only">
            Contact (At least 1 required · Both OK · Private)
          </legend>
          <div className="mb-1 flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
            <StepBadge n={3} />
            Contact
            <span className="text-xs font-normal text-muted-foreground">
              (At least 1 required · Both OK · Private)
            </span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Enter your email, SNS account, or both. Never shown publicly — used only for team
            follow-up.
          </p>
          {errors.contact && (
            <p className="mt-2 text-sm text-destructive" role="alert">
              {errors.contact}
            </p>
          )}
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ship-maker-email"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Email
              </label>
              <Input
                id="ship-maker-email"
                type="email"
                value={makerEmail}
                maxLength={254}
                autoComplete="email"
                onChange={(e) => {
                  setMakerEmail(e.target.value);
                  setErrors((p) => ({
                    ...p,
                    contact: undefined,
                    makerEmail: undefined,
                  }));
                }}
                placeholder="e.g. you@example.com"
                className="bg-background"
              />
              {errors.makerEmail && (
                <p className="mt-2 text-sm text-destructive" role="alert">
                  {errors.makerEmail}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="ship-maker-sns"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                SNS Account
              </label>
              <Input
                id="ship-maker-sns"
                type="text"
                value={makerSns}
                maxLength={200}
                onChange={(e) => {
                  setMakerSns(e.target.value);
                  setErrors((p) => ({
                    ...p,
                    contact: undefined,
                    makerSns: undefined,
                  }));
                }}
                placeholder="e.g. @handle or https://x.com/..."
                className="bg-background"
              />
              <p className="mt-1.5 text-xs text-muted-foreground">
                X @handle or any reachable profile URL (X, LinkedIn, etc.).
              </p>
              {errors.makerSns && (
                <p className="mt-2 text-sm text-destructive" role="alert">
                  {errors.makerSns}
                </p>
              )}
            </div>
          </div>
        </fieldset>
      </div>

      <Collapsible open={showOptional} onOpenChange={setShowOptional}>
        <div
          className={cn(
            "overflow-hidden rounded-xl border border-slate-300 bg-slate-100/80 transition-colors",
            showOptional && "bg-slate-50",
          )}
        >
          <CollapsibleTrigger
            type="button"
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-200/70"
            aria-expanded={showOptional}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-semibold text-slate-800">
                Add URL & Maker Name
              </span>
              <span className="inline-flex shrink-0 items-center rounded-full border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-600">
                Optional
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-slate-700">
              {showOptional ? "Close" : "Open"}
              {showOptional ? (
                <ChevronUp className="h-4 w-4" aria-hidden />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden />
              )}
            </span>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="space-y-4 border-t border-slate-300 px-4 pb-4 pt-4">
              <div>
                <label
                  htmlFor="ship-url"
                  className="mb-2 block text-sm font-medium text-foreground"
                >
                  App or Skill URL
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    (Optional)
                  </span>
                </label>
                <Input
                  id="ship-url"
                  type="url"
                  value={url}
                  maxLength={500}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    setErrors((p) => ({ ...p, url: undefined }));
                  }}
                  placeholder="https://example.com"
                  className="bg-background"
                />
                {errors.url && (
                  <p className="mt-2 text-sm text-destructive" role="alert">
                    {errors.url}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="ship-maker-name"
                  className="mb-2 block text-sm font-medium text-foreground"
                >
                  Maker Name
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    (Optional)
                  </span>
                </label>
                <Input
                  id="ship-maker-name"
                  type="text"
                  value={makerName}
                  maxLength={80}
                  onChange={(e) => {
                    setMakerName(e.target.value);
                    setErrors((p) => ({ ...p, makerName: undefined }));
                  }}
                  placeholder="e.g. Jane Doe"
                  className="bg-background"
                />
                {errors.makerName && (
                  <p className="mt-2 text-sm text-destructive" role="alert">
                    {errors.makerName}
                  </p>
                )}
              </div>
            </div>
          </CollapsibleContent>
        </div>
      </Collapsible>

      <Button
        type="submit"
        disabled={submitting}
        className="w-full h-12 text-sm font-semibold"
        size="lg"
      >
        {submitting ? "Shipping..." : "Ship Your App"}
      </Button>
    </form>
  );
}
