import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { normalizeEmail } from "@/lib/makerAccount";

const makerEmailKey = (productId: string) => ["maker-email", productId] as const;

/**
 * Loads private maker_email for a product.
 * RLS allows only the product owner and admin — anon/public get nothing.
 */
export function useMakerEmail(productId: string | undefined, enabled = true) {
  const { user } = useAuth();

  return useQuery({
    queryKey: makerEmailKey(productId ?? ""),
    enabled: !!productId && !!user && enabled,
    queryFn: async (): Promise<string | null> => {
      if (!productId) return null;
      const { data, error } = await supabase
        .from("product_maker_emails")
        .select("maker_email")
        .eq("product_id", productId)
        .maybeSingle();

      // Missing table / RLS denial should not crash the UI before migration is applied
      if (error) {
        if (error.code === "42P01" || error.code === "PGRST205") return null;
        // Permission / no row
        if (error.code === "42501" || error.code === "PGRST301") return null;
        throw error;
      }
      return data?.maker_email ?? null;
    },
  });
}

/** Batch-load private emails for admin screens (owner/admin only via RLS). */
export function useMakerEmailsForProducts(productIds: string[], enabled = true) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["maker-emails-batch", productIds.slice().sort().join(",")],
    enabled: enabled && !!user && productIds.length > 0,
    queryFn: async (): Promise<Record<string, string>> => {
      const { data, error } = await supabase
        .from("product_maker_emails")
        .select("product_id, maker_email")
        .in("product_id", productIds);

      if (error) {
        if (error.code === "42P01" || error.code === "PGRST205") return {};
        throw error;
      }

      const map: Record<string, string> = {};
      for (const row of data ?? []) {
        map[row.product_id] = row.maker_email;
      }
      return map;
    },
  });
}

export function useUpsertMakerEmail() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      productId,
      makerEmail,
    }: {
      productId: string;
      makerEmail: string | null;
    }) => {
      const normalized = makerEmail ? normalizeEmail(makerEmail) : "";

      if (!normalized) {
        const { error } = await supabase
          .from("product_maker_emails")
          .delete()
          .eq("product_id", productId);
        if (error) throw error;
        return null;
      }

      const { error } = await supabase.from("product_maker_emails").upsert(
        {
          product_id: productId,
          maker_email: normalized,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "product_id" }
      );
      if (error) throw error;
      return normalized;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: makerEmailKey(variables.productId) });
      queryClient.invalidateQueries({ queryKey: ["maker-emails-batch"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Could not save email",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

/** Which of the current user's products still need a maker account. */
export function useProductsMissingMakerAccount() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["products-missing-maker-account", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<{ id: string; name: string }[]> => {
      if (!user) return [];

      const { data: products, error } = await supabase
        .from("products")
        .select("id, name, maker_x_handle, maker_linkedin_url")
        .or(`user_id.eq.${user.id},owner_id.eq.${user.id}`)
        .or("status.is.null,status.neq.removed");

      if (error) throw error;
      if (!products?.length) return [];

      const ids = products.map((p) => p.id);
      const { data: emails, error: emailError } = await supabase
        .from("product_maker_emails")
        .select("product_id")
        .in("product_id", ids);

      // Before migration: treat as missing only when public fields empty and email table unavailable
      const emailSet = new Set(
        emailError ? [] : (emails ?? []).map((e) => e.product_id)
      );

      return products
        .filter(
          (p) =>
            !p.maker_x_handle &&
            !p.maker_linkedin_url &&
            !emailSet.has(p.id)
        )
        .map((p) => ({ id: p.id, name: p.name }));
    },
  });
}
