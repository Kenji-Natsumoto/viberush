import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  const [errors, setErrors] = useState<ShipFormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [shipped, setShipped] = useState(false);
  const [shippedProductId, setShippedProductId] = useState<string | null>(null);

  const reset = () => {
    setName("");
    setDescription("");
    setMakerEmail("");
    setMakerSns("");
    setErrors({});
    setShipped(false);
    setShippedProductId(null);
    setSubmitting(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const input = { name, description, makerEmail, makerSns };
    const next = validateShipForm(input);
    setErrors(next);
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
      <Card className={cn("border border-border bg-muted/30", className)}>
        <CardContent className="p-6 sm:p-8 text-center space-y-4">
          <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto" aria-hidden />
          <h3 className="text-xl font-bold text-foreground">Shipped! 🎉</h3>
          <p className="text-sm text-muted-foreground">
            Your proof is now live on VibeRush. Add more details or ship another one.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button variant="outline" type="button" onClick={reset}>
              Ship another
            </Button>
            {shippedProductId && (
              <Button asChild className="gap-1">
                <Link to={`/product/${shippedProductId}`}>
                  View your SHIP <ChevronRight className="h-4 w-4" />
                </Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("border border-border bg-muted/60", className)}>
      <CardContent className="p-6 sm:p-8">
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <div>
            <label
              htmlFor="ship-name"
              className="mb-1.5 flex items-center gap-2 text-sm font-medium text-foreground"
            >
              <StepBadge n={1} />
              Product Name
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
              className="bg-background border-border"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-destructive" role="alert">
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="ship-description"
              className="mb-1.5 flex items-center gap-2 text-sm font-medium text-foreground"
            >
              <StepBadge n={2} />
              Description
              <span className="text-xs font-normal text-muted-foreground">(Required)</span>
            </label>
            <p className="text-xs text-amber-600 dark:text-amber-400 font-medium mb-2 bg-amber-500/10 border border-amber-500/20 rounded-md px-3 py-2">
              ✏️ Keep it short and simple — describe what your product does in plain English, as if
              explaining it to a friend.
            </p>
            <Textarea
              id="ship-description"
              value={description}
              maxLength={2000}
              onChange={(e) => {
                setDescription(e.target.value);
                setErrors((p) => ({ ...p, description: undefined }));
              }}
              placeholder="What does your app do?"
              rows={3}
              className="bg-background border-border resize-none"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-destructive" role="alert">
                {errors.description}
              </p>
            )}
          </div>

          <fieldset className="rounded-xl border border-border bg-background/60 p-4">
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
              <p className="mt-2 text-xs text-destructive" role="alert">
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
                  className="bg-background border-border"
                />
                {errors.makerEmail && (
                  <p className="mt-1 text-xs text-destructive" role="alert">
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
                  className="bg-background border-border"
                />
                <p className="mt-1.5 text-xs text-muted-foreground">
                  X @handle or any reachable profile URL (X, LinkedIn, etc.).
                </p>
                {errors.makerSns && (
                  <p className="mt-1 text-xs text-destructive" role="alert">
                    {errors.makerSns}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          <div className="pt-2">
            <Button type="submit" disabled={submitting} className="gap-2">
              {submitting ? "Shipping..." : "SHIP →"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
