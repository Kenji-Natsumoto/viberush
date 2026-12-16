import { Link } from "react-router-dom";
import { UserRound, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useProductsMissingMakerAccount } from "@/hooks/useMakerEmail";
import { useAuth } from "@/contexts/AuthContext";

/**
 * In-app only prompt for logged-in makers whose listings lack a maker account.
 * Does not send email or external messages.
 */
export function MakerAccountPrompt() {
  const { user } = useAuth();
  const { data: missing = [], isLoading } = useProductsMissingMakerAccount();
  const [dismissed, setDismissed] = useState(false);

  if (!user || isLoading || dismissed || missing.length === 0) return null;

  const first = missing[0];
  const more = missing.length - 1;

  return (
    <div className="border-b border-amber-500/30 bg-amber-500/10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <UserRound className="h-5 w-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
              Add your maker account
            </p>
            <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-0.5 leading-relaxed">
              We need at least one contact (X, LinkedIn, or private email) so follow-ups go to the
              right maker.
              {more > 0
                ? ` ${missing.length} of your SHIPs still need this.`
                : ` Start with “${first.name}”.`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          <Button asChild size="sm" className="h-8">
            <Link to={`/more-detail?product=${first.id}&tab=links`}>Add maker account</Link>
          </Button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1.5 rounded-md text-amber-800/70 hover:text-amber-900 dark:text-amber-300/70 dark:hover:text-amber-200"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
