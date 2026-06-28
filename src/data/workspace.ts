// ─── Business types ───────────────────────────────────────────────────────────

export type BusinessSize = "solo" | "team" | "studio" | "multi_site";
export type PlanLevel = "lite" | "pro" | "max";

export interface SubscriptionPlan {
  businessSize: BusinessSize;
  level: PlanLevel;
  /** e.g. "solo_pro", "team_max" */
  planKey: string;
}

// ─── AI Employees ─────────────────────────────────────────────────────────────

export type AIEmployeeRole =
  | "receptionist"
  | "marketing"
  | "reviews"
  | "manager"
  | "analyst"
  | "finance";

export interface AIEmployee {
  id: string;
  name: string;
  role: AIEmployeeRole;
  tone?: string;
  greeting?: string;
  enabled: boolean;
  status: "active" | "locked" | "coming_soon";
}

// ─── Business types ───────────────────────────────────────────────────────────

export type BusinessType =
  | "hair_salon"
  | "barber"
  | "beauty"
  | "mobile_hairdresser"
  | "clinic"
  | "trades"
  | "other";

// ─── Workspace ────────────────────────────────────────────────────────────────

export interface Workspace {
  id: string;
  ownerName: string;
  ownerEmail: string;
  businessName: string;
  businessType: BusinessType | string;
  businessSize: BusinessSize;
  website?: string;
  phone?: string;
  address?: string;
  plan: SubscriptionPlan;
  aiEmployees: AIEmployee[];
  onboardingComplete: boolean;
  createdAt: string;
}

// ─── Feature flags ────────────────────────────────────────────────────────────

export type FeatureKey =
  | "ai_receptionist"
  | "calendar"
  | "services"
  | "customers"
  | "messages"
  | "rota"
  | "staff"
  | "business_profile"
  | "advanced_analytics"
  | "marketing_ai"
  | "review_ai"
  | "multi_location"
  | "finance_ai";

const BASE: FeatureKey[] = [
  "ai_receptionist",
  "calendar",
  "services",
  "customers",
  "messages",
  "business_profile",
];

const FEATURE_MATRIX: Record<BusinessSize, Record<PlanLevel, FeatureKey[]>> = {
  solo: {
    lite: [...BASE],
    pro:  [...BASE, "rota"],
    max:  [...BASE, "rota", "advanced_analytics", "review_ai"],
  },
  team: {
    lite: [...BASE, "rota", "staff"],
    pro:  [...BASE, "rota", "staff", "advanced_analytics"],
    max:  [...BASE, "rota", "staff", "advanced_analytics", "marketing_ai", "review_ai"],
  },
  studio: {
    lite: [...BASE, "rota", "staff"],
    pro:  [...BASE, "rota", "staff", "advanced_analytics", "marketing_ai"],
    max:  [...BASE, "rota", "staff", "advanced_analytics", "marketing_ai", "review_ai", "finance_ai"],
  },
  multi_site: {
    lite: [...BASE, "rota", "staff", "multi_location"],
    pro:  [...BASE, "rota", "staff", "multi_location", "advanced_analytics", "marketing_ai"],
    max:  [...BASE, "rota", "staff", "multi_location", "advanced_analytics", "marketing_ai", "review_ai", "finance_ai"],
  },
};

export function hasFeature(workspace: Workspace, feature: FeatureKey): boolean {
  const features = FEATURE_MATRIX[workspace.businessSize]?.[workspace.plan.level] ?? BASE;
  return features.includes(feature);
}

// ─── Display labels ───────────────────────────────────────────────────────────

export const BUSINESS_SIZE_LABELS: Record<BusinessSize, string> = {
  solo:       "Solo",
  team:       "Team",
  studio:     "Studio",
  multi_site: "Multi-Site",
};

export const PLAN_LEVEL_LABELS: Record<PlanLevel, string> = {
  lite: "Lite",
  pro:  "Pro",
  max:  "Max",
};

export const PLAN_DESCRIPTIONS: Record<PlanLevel, { tagline: string; highlights: string[] }> = {
  lite: {
    tagline:    "Core tools to get started",
    highlights: ["AI Receptionist", "Calendar", "Customer CRM", "Services", "Messaging"],
  },
  pro: {
    tagline:    "Everything in Lite plus more",
    highlights: ["Everything in Lite", "Staff Rota", "Advanced Analytics", "Priority support"],
  },
  max: {
    tagline:    "Full AI workforce platform",
    highlights: ["Everything in Pro", "Marketing AI", "Review Manager", "Finance tools"],
  },
};

export const BUSINESS_TYPE_LABELS: Record<string, string> = {
  hair_salon:         "Hair Salon",
  barber:             "Barber",
  beauty:             "Beauty",
  mobile_hairdresser: "Mobile Hairdresser",
  clinic:             "Clinic",
  trades:             "Trades",
  other:              "Other",
};

// ─── LocalStorage key ─────────────────────────────────────────────────────────
// auth-context.tsx appends the Supabase user.id to scope workspace data per account.
// The raw key is exported for completeness but the context handles scoping.

export const LS_WORKSPACE = "ai-workforce-workspace";
