import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { getVibeSource } from '@/hooks/useUTMTracking';
import { 
  DbProduct, 
  Product, 
  CreateProductInput, 
  UpdateProductInput,
  dbProductToProduct 
} from '@/types/database';
import { useToast } from '@/hooks/use-toast';
import { getProductIconUrl } from '@/lib/iconUtils';

const PRODUCTS_KEY = ['products'];

// Last successful product list, kept in localStorage so a slow/failed fetch
// (e.g. Supabase API latency) shows the previous data instead of an empty feed.
const PRODUCTS_CACHE_KEY = 'vr:products-cache:v1';
const PRODUCTS_FETCH_TIMEOUT_MS = 20000;
const PRODUCTS_ERROR_REFETCH_MS = 15000;

function readProductsCache(): { rows: DbProduct[]; at: number } | undefined {
  try {
    const raw = localStorage.getItem(PRODUCTS_CACHE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.rows) || typeof parsed?.at !== 'number') return undefined;
    return parsed;
  } catch {
    return undefined;
  }
}

function writeProductsCache(rows: DbProduct[]) {
  try {
    localStorage.setItem(PRODUCTS_CACHE_KEY, JSON.stringify({ rows, at: Date.now() }));
  } catch {
    // Storage full or blocked — the cache is a convenience only
  }
}

export function useProducts() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch all products
  const {
    data: products = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: PRODUCTS_KEY,
    queryFn: async (): Promise<Product[]> => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), PRODUCTS_FETCH_TIMEOUT_MS);

      try {
        const { data, error } = await supabase
          .from('products')
          .select('*')
          .or('status.is.null,status.neq.removed')
          .order('created_at', { ascending: false })
          .abortSignal(controller.signal);

        if (error) throw error;
        const rows = data as DbProduct[];
        writeProductsCache(rows);
        return rows.map((p) => dbProductToProduct(p));
      } finally {
        clearTimeout(timeout);
      }
    },
    // Seed from the last successful fetch; marked with its original time so it
    // is treated as stale and refetched in the background right away.
    initialData: () => readProductsCache()?.rows.map((p) => dbProductToProduct(p)),
    initialDataUpdatedAt: () => readProductsCache()?.at,
    // While the last fetch failed, keep retrying in the background.
    refetchInterval: (query) =>
      query.state.status === 'error' ? PRODUCTS_ERROR_REFETCH_MS : false,
    networkMode: 'always',
  });

  // Set up real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel('products-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'products',
        },
        (payload) => {
          console.log('Realtime update:', payload);
          // Refetch to get the latest data
          queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return { products, isLoading, error, refetch };
}

export function useProduct(productId: string | undefined) {
  return useQuery({
    queryKey: ['product', productId],
    queryFn: async (): Promise<Product | null> => {
      if (!productId) return null;
      
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('id', productId)
        .maybeSingle();

      if (error) throw error;
      if (!data) return null;

      const dbProduct = data as DbProduct;
      let fallbackAvatar: string | undefined;

      // Avatar fallback logic — scoped to avoid showing submitter's avatar for proxy products
      if (!dbProduct.proxy_avatar_url) {
        if (dbProduct.proxy_creator_name) {
          // Proxy submission: only check owner_id profile (transferred ownership) or sibling products
          // Do NOT use user_id (the submitter/curator) — that would show the wrong avatar
          if (dbProduct.owner_id) {
            const { data: ownerProfile } = await supabase
              .from('maker_profiles')
              .select('avatar_url')
              .eq('id', dbProduct.owner_id)
              .maybeSingle();
            if (ownerProfile?.avatar_url) {
              fallbackAvatar = ownerProfile.avatar_url;
            }
          }
          if (!fallbackAvatar) {
            // Look for avatar from sibling products by same creator
            const { data: sibling } = await supabase
              .from('products')
              .select('proxy_avatar_url')
              .ilike('proxy_creator_name', dbProduct.proxy_creator_name)
              .not('proxy_avatar_url', 'is', null)
              .limit(1)
              .maybeSingle();
            if (sibling?.proxy_avatar_url) {
              fallbackAvatar = sibling.proxy_avatar_url;
            }
          }
        } else {
          // Non-proxy (direct submission): use user_id's maker profile avatar
          const profileUserId = dbProduct.owner_id || dbProduct.user_id;
          const { data: profile } = await supabase
            .from('maker_profiles')
            .select('avatar_url')
            .eq('id', profileUserId)
            .maybeSingle();
          if (profile?.avatar_url) {
            fallbackAvatar = profile.avatar_url;
          }
        }
      }

      return dbProductToProduct(dbProduct, fallbackAvatar);
    },
    enabled: !!productId,
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (input: CreateProductInput) => {
      if (!user) throw new Error('Must be logged in to create a product');

      const { data, error } = await supabase
        .from('products')
        .insert({
          name: input.name,
          description: input.description,
          proxy_creator_name: input.proxyCreatorName || null,
          user_id: user.id,
          // Optional fields - only set if provided
          tagline: input.tagline || '',
          url: input.url || '',
          icon_url: input.iconUrl || getProductIconUrl(input.name),
          banner_url: input.bannerUrl || '',
          demo_url: input.demoUrl || '',
          video_url: input.videoUrl || '',
          ai_prompt: input.aiPrompt || '',
          tools_used: input.tools || [],
          time_to_build: input.timeToBuild || '1 hour',
          contact_email: input.contactEmail || '',
          x_url: input.xUrl || '',
          linkedin_url: input.linkedinUrl || '',
          maker_x_handle: input.makerXHandle || null,
          maker_linkedin_url: input.makerLinkedinUrl || null,
          github_url: input.githubUrl || '',
          proxy_avatar_url: input.proxyAvatarUrl || '',
        })
        .select()
        .single();

      if (error) throw error;

      // Private email lives in a separate table so public product SELECT never returns it
      if (input.makerEmail) {
        const { error: emailError } = await supabase.from('product_maker_emails').upsert(
          {
            product_id: data.id,
            maker_email: input.makerEmail,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'product_id' }
        );
        if (emailError) throw emailError;
      }

      return dbProductToProduct(data as DbProduct);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY });
      queryClient.invalidateQueries({ queryKey: ['products-missing-maker-account'] });
      toast({
        title: "Shipped! 🎉",
        description: "Your proof is now live on VibeRush!",
      });
    },
    onError: (error: Error) => {
      console.error('Create product error:', error);
      toast({
        title: "Submission Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async ({ id, ...input }: UpdateProductInput & { id: string }) => {
      if (!user) throw new Error('Must be logged in to edit a product');

      const updateData: Record<string, unknown> = {};
      
      if (input.name !== undefined) updateData.name = input.name;
      if (input.tagline !== undefined) updateData.tagline = input.tagline;
      if (input.description !== undefined) updateData.description = input.description;
      if (input.url !== undefined) updateData.url = input.url;
      if (input.iconUrl !== undefined) updateData.icon_url = input.iconUrl;
      if (input.bannerUrl !== undefined) updateData.banner_url = input.bannerUrl || null;
      if (input.demoUrl !== undefined) updateData.demo_url = input.demoUrl || null;
      if (input.videoUrl !== undefined) updateData.video_url = input.videoUrl || null;
      if (input.aiPrompt !== undefined) updateData.ai_prompt = input.aiPrompt || null;
      if (input.tools !== undefined) updateData.tools_used = input.tools;
      if (input.category !== undefined) updateData.category = input.category;
      if (input.timeToBuild !== undefined) updateData.time_to_build = input.timeToBuild;
      if (input.contactEmail !== undefined) updateData.contact_email = input.contactEmail;
      if (input.xUrl !== undefined) updateData.x_url = input.xUrl || null;
      if (input.linkedinUrl !== undefined) updateData.linkedin_url = input.linkedinUrl || null;
      if (input.makerXHandle !== undefined) updateData.maker_x_handle = input.makerXHandle || null;
      if (input.makerLinkedinUrl !== undefined) {
        updateData.maker_linkedin_url = input.makerLinkedinUrl || null;
      }
      if (input.githubUrl !== undefined) updateData.github_url = input.githubUrl || null;
      if (input.proxyCreatorName !== undefined) updateData.proxy_creator_name = input.proxyCreatorName || null;
      if (input.proxyAvatarUrl !== undefined) updateData.proxy_avatar_url = input.proxyAvatarUrl || null;

      // makerEmail is never written to products — handled after the public update
      const hasPublicUpdate = Object.keys(updateData).length > 0;

      if (hasPublicUpdate) {
        // Try update as original submitter (user_id) first
        const { error, count } = await supabase
          .from('products')
          .update(updateData, { count: 'exact' })
          .eq('id', id)
          .eq('user_id', user.id);

        if (error) throw error;

        // If 0 rows updated, try as verified owner (owner_id)
        if (typeof count === 'number' && count === 0) {
          const { error: ownerError, count: ownerCount } = await supabase
            .from('products')
            .update(updateData, { count: 'exact' })
            .eq('id', id)
            .eq('owner_id', user.id);

          if (ownerError) throw ownerError;

          if (typeof ownerCount === 'number' && ownerCount === 0) {
            // Check why it failed
            const { data: ownerRow, error: ownerErr } = await supabase
              .from('products')
              .select('user_id, owner_id, claim_status')
              .eq('id', id)
              .maybeSingle();

            if (ownerErr) throw ownerErr;
            if (!ownerRow) throw new Error('Product not found');

            console.log('[VibeRush Debug] Update failed:', { userId: user.id, product: ownerRow });

            if (ownerRow.user_id !== user.id && ownerRow.owner_id !== user.id) {
              throw new Error("You're logged in with a different account than the owner of this app.");
            }

            throw new Error(
              'Your Supabase RLS policy is blocking UPDATE on products. Please ensure an UPDATE policy allows owner_id or user_id match.'
            );
          }
        }
      }

      if (input.makerEmail !== undefined) {
        if (input.makerEmail) {
          const { error: emailError } = await supabase.from('product_maker_emails').upsert(
            {
              product_id: id,
              maker_email: input.makerEmail,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'product_id' }
          );
          if (emailError) throw emailError;
        } else {
          const { error: emailError } = await supabase
            .from('product_maker_emails')
            .delete()
            .eq('product_id', id);
          if (emailError) throw emailError;
        }
      }

      return { id };
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY });
      queryClient.invalidateQueries({ queryKey: ['product', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['my-products'] });
      queryClient.invalidateQueries({ queryKey: ['maker-email', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['maker-emails-batch'] });
      queryClient.invalidateQueries({ queryKey: ['products-missing-maker-account'] });
      toast({
        title: "Changes Saved! ✨",
        description: "Your app has been updated successfully.",
      });
    },
    onError: (error: Error) => {
      console.error('Update product error:', error);
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useUserVotes() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['user-votes', user?.id],
    queryFn: async (): Promise<Set<string>> => {
      if (!user) return new Set();

      const { data, error } = await supabase
        .from('votes')
        .select('product_id')
        .eq('user_id', user.id);

      if (error) throw error;
      return new Set((data || []).map((v) => v.product_id));
    },
    enabled: !!user,
  });
}

export function useToggleVote() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ productId, hasVoted }: { productId: string; hasVoted: boolean }) => {
      if (!user) throw new Error('Must be logged in to vote');

      if (hasVoted) {
        // Remove vote
        const { error, count } = await supabase
          .from('votes')
          .delete({ count: 'exact' })
          .eq('product_id', productId)
          .eq('user_id', user.id);
        if (error) throw error;

        // With RLS, PostgREST may return 204 even when 0 rows were affected.
        // If count is 0, the row still exists but DELETE is blocked (missing/incorrect RLS policy).
        if (typeof count === 'number' && count === 0) {
          throw new Error(
            "Couldn't remove your vote. Supabase RLS may be blocking DELETE on the votes table (expected policy: FOR DELETE USING (auth.uid() = user_id))."
          );
        }
      } else {
        // Add vote
        const { error } = await supabase
          .from('votes')
          .insert({ product_id: productId, user_id: user.id });
        if (error) throw error;
      }
      
      return { productId, hasVoted };
    },
    onMutate: async ({ productId, hasVoted }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: PRODUCTS_KEY });
      await queryClient.cancelQueries({ queryKey: ['user-votes', user?.id] });

      // Snapshot previous values
      const previousProducts = queryClient.getQueryData<Product[]>(PRODUCTS_KEY);
      const previousUserVotes = queryClient.getQueryData<Set<string>>(['user-votes', user?.id]);

      // Optimistically update products
      queryClient.setQueryData<Product[]>(PRODUCTS_KEY, (old) => {
        if (!old) return old;
        return old.map((product) =>
          product.id === productId
            ? { ...product, votes: product.votes + (hasVoted ? -1 : 1) }
            : product
        );
      });

      // Optimistically update user votes
      queryClient.setQueryData<Set<string>>(['user-votes', user?.id], (old) => {
        const newSet = new Set(old);
        if (hasVoted) {
          newSet.delete(productId);
        } else {
          newSet.add(productId);
        }
        return newSet;
      });

      return { previousProducts, previousUserVotes };
    },
    onError: (error: Error, variables, context) => {
      // Rollback on error
      if (context?.previousProducts) {
        queryClient.setQueryData(PRODUCTS_KEY, context.previousProducts);
      }
      if (context?.previousUserVotes) {
        queryClient.setQueryData(['user-votes', user?.id], context.previousUserVotes);
      }
      console.error('Vote error:', error);
      toast({
        title: "Vote Failed",
        description: error.message,
        variant: "destructive",
      });
    },
    onSettled: (data) => {
      // Refetch to ensure consistency with server
      queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY });
      queryClient.invalidateQueries({ queryKey: ['user-votes'] });
      // Also invalidate the single product query for detail pages
      if (data?.productId) {
        queryClient.invalidateQueries({ queryKey: ['product', data.productId] });
      }
    },
  });
}

// ============ Vibe Score Hooks (Clap-style: multiple clicks allowed) ============

export function useUserVibeClicks() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['user-vibe-clicks', user?.id],
    queryFn: async (): Promise<Set<string>> => {
      if (!user) return new Set();

      const { data, error } = await supabase
        .from('vibe_clicks')
        .select('product_id')
        .eq('user_id', user.id);

      if (error) throw error;
      return new Set((data || []).map((v) => v.product_id));
    },
    enabled: !!user,
  });
}

export function useAddVibeClick() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();
  const pendingRef = useRef<Map<string, number>>(new Map());
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const flush = useCallback(async (productId: string, count: number) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('Must be logged in to vibe');

      const { error } = await supabase.rpc('add_vibe_click', {
        p_product_id: productId,
        p_source: getVibeSource(),
      });
      if (error) throw error;

      return { productId };
    } catch (error) {
      console.error('Vibe click error:', error);
      toast({
        title: "Vibe Failed",
        description: (error as Error).message,
        variant: "destructive",
      });
    } finally {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY });
      queryClient.invalidateQueries({ queryKey: ['user-vibe-clicks'] });
      queryClient.invalidateQueries({ queryKey: ['product', productId] });
    }
  }, [queryClient, toast]);

  const mutate = useCallback(({ productId }: { productId: string }) => {
    // Optimistic +1 immediately
    queryClient.setQueryData<Product[]>(PRODUCTS_KEY, (old) => {
      if (!old) return old;
      return old.map((p) =>
        p.id === productId ? { ...p, vibeScore: p.vibeScore + 1 } : p
      );
    });
    queryClient.setQueryData<Product | null>(['product', productId], (old) => {
      if (!old) return old;
      return { ...old, vibeScore: old.vibeScore + 1 };
    });
    queryClient.setQueryData<Set<string>>(['user-vibe-clicks', user?.id], (old) => {
      const s = new Set(old);
      s.add(productId);
      return s;
    });

    // Accumulate clicks
    const current = pendingRef.current.get(productId) || 0;
    pendingRef.current.set(productId, current + 1);

    // Debounce: flush after 1s of inactivity
    const existing = timersRef.current.get(productId);
    if (existing) clearTimeout(existing);
    timersRef.current.set(
      productId,
      setTimeout(() => {
        const count = pendingRef.current.get(productId) || 0;
        pendingRef.current.delete(productId);
        timersRef.current.delete(productId);
        if (count > 0) flush(productId, count);
      }, 1000)
    );
  }, [user?.id, queryClient, flush]);

  return { mutate, isPending: false };
}
