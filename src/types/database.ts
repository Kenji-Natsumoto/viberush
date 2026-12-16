// Database types for Supabase
export type Tool = 
  // AI Coding Assistants
  | 'Lovable' 
  | 'Cursor' 
  | 'Bolt'
  | 'Replit' 
  | 'v0' 
  | 'Windsurf' 
  | 'Claude Code' 
  | 'Codex' 
  | 'Gemini' 
  | 'Devin'
  | 'volt.new' 
  | 'Emergent' 
  | 'antigravity' 
  | 'Manus' 
  | 'Genspark' 
  // Frontend/Framework
  | 'React'
  | 'Next.js'
  | 'Tailwind CSS'
  | 'Shadcn UI'
  | 'Expo'
  // Backend/Database
  | 'Supabase'
  | 'Firebase'
  | 'AWS Amplify'
  | 'Clerk'
  // Automation/Integration
  | 'n8n'
  | 'Make'
  | 'Zapier'
  | 'Dify'
  | 'LangChain'
  | 'Flowise'
  | 'Stripe'
  // AI Agents
  | 'CrewAI'
  // Deployment
  | 'Vercel'
  | 'Netlify'
  // Languages
  | 'Python'
  | 'TypeScript'
  | 'JavaScript'
  | 'Rust'
  | 'Go'
  | 'SQL'
  | 'Other Tools';

export interface DbProduct {
  id: string;
  name: string;
  tagline: string | null;
  description: string;
  url: string | null;
  icon_url: string;
  banner_url?: string | null;
  demo_url?: string | null;
  video_url?: string | null;
  ai_prompt?: string | null;
  tools_used: Tool[];
  time_to_build: string | null;
  votes_count: number;
  vibe_score: number;
  user_id: string;
  contact_email: string | null;
  x_url?: string | null;
  linkedin_url?: string | null;
  /** Public maker X handle (@name). Prefer over legacy x_url for outreach. */
  maker_x_handle?: string | null;
  /** Public maker LinkedIn profile URL. Prefer over legacy linkedin_url. */
  maker_linkedin_url?: string | null;
  github_url?: string | null;
  proxy_creator_name?: string | null;
  proxy_avatar_url?: string | null;
  category: string;
  is_featured: boolean;
  owner_id?: string | null;
  claim_status?: string | null;
  status?: string | null;
  removal_reason?: string | null;
  created_at: string;
  updated_at: string;
}

// Frontend-friendly product interface (camelCase)
export interface Product {
  id: string;
  name: string;
  tagline: string;
  description: string;
  url: string;
  iconUrl: string;
  bannerUrl?: string;
  demoUrl?: string;
  videoUrl?: string;
  aiPrompt?: string;
  tools: Tool[];
  timeToBuild: string;
  votes: number;
  vibeScore: number;
  userId: string;
  contactEmail: string;
  xUrl?: string;
  linkedinUrl?: string;
  /** Public maker X handle (@name) — shown on product pages */
  makerXHandle?: string;
  /** Public maker LinkedIn URL — shown on product pages */
  makerLinkedinUrl?: string;
  /**
   * Private maker email. Never populated from public product selects.
   * Loaded only via product_maker_emails for owner/admin.
   */
  makerEmail?: string;
  githubUrl?: string;
  proxyCreatorName?: string;
  proxyAvatarUrl?: string;
  category: string;
  isFeatured: boolean;
  ownerId?: string;
  claimStatus: string;
  status?: string;
  removalReason?: string;
  createdAt: string;
  updatedAt: string;
  // Creator display info (computed from proxy or profile)
  creatorName?: string;
  creatorAvatar?: string;
}

// Transform database product to frontend product
export function dbProductToProduct(dbProduct: DbProduct, globalAvatarUrl?: string): Product {
  // Default avatar based on user_id
  const defaultAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${dbProduct.user_id}`;
  
  // Priority: proxy_avatar_url > globalAvatarUrl (from user_metadata) > DiceBear default
  const creatorName = dbProduct.proxy_creator_name || 'Vibe Coder';
  const creatorAvatar = dbProduct.proxy_avatar_url || globalAvatarUrl || defaultAvatar;

  return {
    id: dbProduct.id,
    name: dbProduct.name,
    tagline: dbProduct.tagline ?? '',
    description: dbProduct.description,
    url: dbProduct.url ?? '',
    iconUrl: dbProduct.icon_url,
    bannerUrl: dbProduct.banner_url ?? undefined,
    demoUrl: dbProduct.demo_url ?? undefined,
    videoUrl: dbProduct.video_url ?? undefined,
    aiPrompt: dbProduct.ai_prompt ?? undefined,
    tools: dbProduct.tools_used ?? [],
    timeToBuild: dbProduct.time_to_build ?? '',
    votes: dbProduct.votes_count,
    vibeScore: dbProduct.vibe_score ?? 0,
    userId: dbProduct.user_id,
    contactEmail: dbProduct.contact_email ?? '',
    xUrl: dbProduct.x_url ?? undefined,
    linkedinUrl: dbProduct.linkedin_url ?? undefined,
    makerXHandle: dbProduct.maker_x_handle ?? undefined,
    makerLinkedinUrl: dbProduct.maker_linkedin_url ?? undefined,
    // makerEmail intentionally omitted — private table only
    githubUrl: dbProduct.github_url ?? undefined,
    proxyCreatorName: dbProduct.proxy_creator_name ?? undefined,
    proxyAvatarUrl: dbProduct.proxy_avatar_url ?? undefined,
    category: dbProduct.category ?? 'Other',
    isFeatured: dbProduct.is_featured ?? false,
    ownerId: dbProduct.owner_id ?? undefined,
    claimStatus: dbProduct.claim_status ?? 'none',
    status: dbProduct.status ?? undefined,
    removalReason: dbProduct.removal_reason ?? undefined,
    createdAt: dbProduct.created_at,
    updatedAt: dbProduct.updated_at,
    // Computed display values
    creatorName,
    creatorAvatar,
  };
}

// Product creation input (only 2 required fields for quick submit)
export interface CreateProductInput {
  name: string;
  description: string;
  proxyCreatorName?: string;
  // All below are optional (for details step)
  tagline?: string;
  url?: string;
  iconUrl?: string;
  bannerUrl?: string;
  demoUrl?: string;
  videoUrl?: string;
  aiPrompt?: string;
  tools?: Tool[];
  timeToBuild?: string;
  contactEmail?: string;
  xUrl?: string;
  linkedinUrl?: string;
  makerXHandle?: string;
  makerLinkedinUrl?: string;
  /** Written to product_maker_emails (private), never to products */
  makerEmail?: string;
  githubUrl?: string;
  proxyAvatarUrl?: string;
}

// Product update input
export interface UpdateProductInput {
  name?: string;
  tagline?: string;
  category?: string;
  description?: string;
  url?: string;
  iconUrl?: string;
  bannerUrl?: string;
  demoUrl?: string;
  videoUrl?: string;
  aiPrompt?: string;
  tools?: Tool[];
  timeToBuild?: string;
  contactEmail?: string;
  xUrl?: string;
  linkedinUrl?: string;
  makerXHandle?: string | null;
  makerLinkedinUrl?: string | null;
  /** Written to product_maker_emails (private), never to products */
  makerEmail?: string | null;
  githubUrl?: string;
  proxyCreatorName?: string;
  proxyAvatarUrl?: string;
}
