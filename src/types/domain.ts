export type AppLanguage = 'en' | 'hi' | 'te';

export type IndustryCategory = 'beauty' | 'boutique' | 'retail' | 'education' | 'service' | 'other';

export type ModuleId =
  | 'customers'
  | 'appointments'
  | 'orders'
  | 'inventory'
  | 'followups'
  | 'marketing'
  | 'analytics'
  | 'ai_assistant';

export type PlanId = 'free' | 'starter' | 'growth' | 'pro';

export type SubscriptionStatus = 'trialing' | 'active' | 'cancelled' | 'past_due';

export type MemberRole = 'owner' | 'manager' | 'staff';

export type CustomerSegment = 'new' | 'regular' | 'inactive' | 'enquiry';

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export type OrderStatus = 'pending' | 'paid' | 'fulfilled' | 'cancelled';

export type PaymentMethod = 'upi' | 'cash' | 'card' | 'razorpay_test';

export type FollowupStatus = 'pending' | 'approved' | 'completed' | 'skipped';

export type FollowupChannel = 'whatsapp' | 'sms' | 'call';

export type CampaignType = 'whatsapp' | 'instagram' | 'offer' | 'festival';

export interface PlanDefinition {
  id: PlanId;
  name: string;
  audience: string;
  priceMonthlyInr: number;
  priceYearlyInr: number;
  maxCustomers: number;
  maxAiRequests: number;
  maxMembers: number;
  tagline: string;
  features: string[];
  recommended?: boolean;
}

export const PLANS: PlanDefinition[] = [
  {
    id: 'free',
    name: 'Free',
    audience: 'For solo operators getting started',
    priceMonthlyInr: 0,
    priceYearlyInr: 0,
    maxCustomers: 50,
    maxAiRequests: 25,
    maxMembers: 1,
    tagline: 'Core CRM, schedule tracking, and multilingual trial assistant.',
    features: [
      'Up to 50 customer records',
      '25 AI assistant requests / month',
      '1 team seat',
      'Appointment & follow-up tracking',
      'English, Hindi & Telugu interface',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    audience: 'For single-branch salons & boutiques',
    priceMonthlyInr: 299,
    priceYearlyInr: 2990,
    maxCustomers: 300,
    maxAiRequests: 150,
    maxMembers: 3,
    tagline: 'Daily operations with smart WhatsApp drafts and order logs.',
    features: [
      'Up to 300 customer records',
      '150 AI assistant requests / month',
      'Up to 3 team seats',
      'Orders & basic inventory alerts',
      'WhatsApp follow-up drafts (3 languages)',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    audience: 'For growing retail & coaching centres',
    priceMonthlyInr: 699,
    priceYearlyInr: 6990,
    maxCustomers: 2000,
    maxAiRequests: 600,
    maxMembers: 8,
    tagline: 'Full multi-module workspace with AI marketing and analytics.',
    features: [
      'Up to 2,000 customer records',
      '600 AI assistant requests / month',
      'Up to 8 team seats',
      'AI Marketing & campaign library',
      'Repeat customer & revenue analytics',
    ],
    recommended: true,
  },
  {
    id: 'pro',
    name: 'Business Pro',
    audience: 'For high-volume multi-staff businesses',
    priceMonthlyInr: 1499,
    priceYearlyInr: 14990,
    maxCustomers: 10000,
    maxAiRequests: 2500,
    maxMembers: 25,
    tagline: 'Priority capacity, role controls, and Razorpay billing ready.',
    features: [
      'Up to 10,000 customer records',
      '2,500 AI assistant requests / month',
      'Up to 25 team seats',
      'Role-based access & audit visibility',
      'Dedicated onboarding support',
    ],
  },
];

export const INDUSTRY_DEFAULT_MODULES: Record<IndustryCategory, ModuleId[]> = {
  beauty: ['customers', 'appointments', 'inventory', 'followups', 'marketing', 'analytics', 'ai_assistant'],
  boutique: ['customers', 'orders', 'inventory', 'appointments', 'followups', 'marketing', 'analytics', 'ai_assistant'],
  retail: ['customers', 'orders', 'inventory', 'followups', 'marketing', 'analytics', 'ai_assistant'],
  education: ['customers', 'appointments', 'orders', 'followups', 'marketing', 'analytics', 'ai_assistant'],
  service: ['customers', 'appointments', 'orders', 'followups', 'marketing', 'analytics', 'ai_assistant'],
  other: ['customers', 'appointments', 'orders', 'inventory', 'followups', 'marketing', 'analytics', 'ai_assistant'],
};

export const INDUSTRY_LABELS: Record<IndustryCategory, string> = {
  beauty: 'Salon & Beauty Studio',
  boutique: 'Boutique & Ethnic Wear',
  retail: 'Local Retail Store',
  education: 'Coaching & Education',
  service: 'Home & Local Services',
  other: 'Other Small Business',
};

export const LANGUAGE_LABELS: Record<AppLanguage, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  te: 'తెలుగు (Telugu)',
};

export const PLATFORM_ADMIN_EMAIL = 'lakshmipriyapadma120@gmail.com';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  uiLanguage: AppLanguage;
  aiLanguage: AppLanguage;
  defaultBusinessId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Business {
  id: string;
  ownerId: string;
  name: string;
  category: IndustryCategory;
  city: string;
  phone?: string;
  gstNumber?: string;
  uiLanguage: AppLanguage;
  aiLanguage: AppLanguage;
  enabledModules: ModuleId[];
  planId: PlanId;
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt?: string;
  usageAiCount: number;
  usageCustomerCount: number;
  sampleDataLoaded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessMember {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: MemberRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  businessId: string;
  name: string;
  phone: string;
  email?: string;
  segment: CustomerSegment;
  preferredLanguage: AppLanguage;
  consentWhatsapp: boolean;
  consentMarketing: boolean;
  notes?: string;
  lastInteraction?: string;
  totalVisits: number;
  totalSpent: number;
  isDemo: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Appointment {
  id: string;
  businessId: string;
  customerId?: string;
  customerName: string;
  serviceName: string;
  staffName?: string;
  scheduledDate: string;
  scheduledTime: string;
  durationMinutes: number;
  amount: number;
  status: AppointmentStatus;
  notes?: string;
  isDemo: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderRecord {
  id: string;
  businessId: string;
  customerId?: string;
  customerName: string;
  itemsSummary: string;
  itemCount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  notes?: string;
  isDemo: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InventoryItem {
  id: string;
  businessId: string;
  sku: string;
  name: string;
  category: string;
  quantity: number;
  reorderLevel: number;
  unitPrice: number;
  unit: string;
  isDemo: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FollowupRecord {
  id: string;
  businessId: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  reason: string;
  draftMessage: string;
  language: AppLanguage;
  channel: FollowupChannel;
  dueDate: string;
  status: FollowupStatus;
  isDemo: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CampaignRecord {
  id: string;
  businessId: string;
  title: string;
  campaignType: CampaignType;
  language: AppLanguage;
  content: string;
  audience: string;
  status: 'draft' | 'approved';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BillingRecord {
  id: string;
  businessId: string;
  planId: PlanId;
  amountInr: number;
  currency: 'INR';
  status: 'test_pending' | 'test_paid' | 'cancelled' | 'refunded';
  mode: 'test' | 'live';
  razorpayOrderId?: string;
  description: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface DemoRequestRecord {
  id: string;
  name: string;
  businessName?: string;
  phone?: string;
  email: string;
  city?: string;
  industry: IndustryCategory;
  preferredLanguage: AppLanguage;
  message?: string;
  requestType: 'demo' | 'contact' | 'support';
  status: 'new' | 'contacted' | 'resolved';
  createdAt?: unknown;
}

export interface ProposedAiAction {
  id: string;
  type: 'create_followup' | 'create_appointment' | 'create_order' | 'save_campaign';
  title: string;
  summary: string;
  payload: Record<string, unknown>;
}
