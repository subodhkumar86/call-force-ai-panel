export type Role = 'super_admin' | 'finance' | 'support';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  is_active: boolean;
  two_factor_enabled: boolean;
}

export interface Organization {
  id: number;
  name: string;
  slug: string;
  email: string;
  status: 'active' | 'inactive';
  wallet_balance: string;
  max_concurrent_calls: number;
  sms_enabled: boolean;
  call_transfer_enabled: boolean;
  caller_memory_enabled: boolean;
  agents_count?: number;
  campaigns_count?: number;
  created_at: string;
  deleted_at?: string | null;
}

export interface Agent {
  id: number;
  organization_id: number;
  organization?: { id: number; name: string; status?: string };
  name: string;
  phone_number: string | null;
  voice: string;
  languages: string[];
  direction: 'inbound' | 'outbound';
  call_type: 'sip' | 'web';
  status: 'active' | 'inactive';
  call_transfer_settings: {
    enabled?: boolean;
    target_number?: string | null;
    condition?: string | null;
    timeout_seconds?: number;
  } | null;
  created_at: string;
}

export interface PackageItem {
  id: number;
  name: string;
  description: string | null;
  price_cents: number;
  credits: number;
  status: 'active' | 'inactive';
  purchases_count?: number;
}

export interface PackagePurchase {
  id: number;
  organization_id: number;
  package_id: number;
  organization?: { id: number; name: string };
  package?: { id: number; name: string };
  amount_cents: number;
  credits_granted: number;
  status: 'pending' | 'completed' | 'failed';
  stripe_session_id: string | null;
  stripe_payment_intent_id: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface CallTransaction {
  id: number;
  organization_id: number;
  agent_id: number;
  organization?: { id: number; name: string };
  agent?: { id: number; name: string };
  call_sid: string;
  direction: 'inbound' | 'outbound';
  call_type: 'sip' | 'web';
  duration_seconds: number;
  cost: string;
  revenue: string;
  profit: string;
  status: string;
  called_at: string;
}

export interface Campaign {
  id: number;
  organization_id: number;
  agent_id: number;
  organization?: { id: number; name: string; max_concurrent_calls?: number };
  agent?: { id: number; name: string; phone_number?: string };
  name: string;
  outbound_number: string;
  status: 'pending' | 'running' | 'paused' | 'stopped' | 'completed';
  total_contacts: number;
  status_counts?: Record<string, number>;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface CampaignContact {
  id: number;
  phone: string;
  name: string | null;
  context: string | null;
  custom_fields: Record<string, unknown> | null;
  status: string;
  attempts: number;
  duration_seconds: number;
  last_error: string | null;
  dialed_at: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}
