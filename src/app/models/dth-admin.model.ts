export interface DthApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface DthAdminOverview {
  totalDealers: number;
  totalCustomers: number;
  totalConnections: number;
  totalWalletFloat: number;
  totalTransactions: number;
  totalVolume: number;
  totalCommissionPaid: number;
  simulatedTransactions: number;
  tickets: {
    open: number;
    inProgress: number;
    resolved: number;
  };
  catalog: {
    activePacks: number;
    activeChannels: number;
  };
  operatorBreakdown: Array<{
    operatorId: string;
    name: string;
    count: number;
  }>;
  recentTransactions: DthAdminTransaction[];
}

export interface DthAdminDealer {
  id: number;
  user_id: number;
  dealerId: string;
  shopName: string;
  ownerName: string;
  email: string;
  mobilenumber: string;
  isActive: boolean;
  walletBalance: number;
  commissionRate: number;
  todayRecharges: number;
  todayVolume: number;
  todayCommission: number;
  statsDate: string | null;
  createdAt: string;
}

export interface DthAdminConnection {
  id: string;
  dbId: number;
  nickname: string;
  operatorId: string;
  subscriberId: string;
  vcNumber: string;
  stbModel: string;
  boxStatus: 'Active' | 'Low Balance' | 'Suspended';
  signalQuality: number;
  balance: number;
  validUntil: string;
  monthlyBurn: number;
  activePackId: string;
  autoPay: boolean;
  isDefault: boolean;
  ownerName: string;
  ownerEmail: string;
  ownerType: string;
}

export interface DthAdminTransaction {
  id: string;
  connectionName: string;
  operatorId: string;
  subscriberId: string;
  type: 'recharge' | 'pack_change' | 'addon' | 'refund';
  title: string;
  amount: number;
  discount?: number;
  promoCode?: string;
  commission?: number;
  paymentMethod: string;
  status: 'Success' | 'Pending' | 'Failed';
  createdAt: string;
  validityAddedDays?: number;
  referenceId: string;
  providerRef?: string;
  isSimulated?: boolean;
  userName?: string;
  userEmail?: string;
}

export interface DthAdminTicket {
  id: string;
  dbId: number;
  connectionName: string;
  category: string;
  description: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  createdAt: string;
  updatedAt: string;
  etaText?: string;
  userName: string;
  userEmail: string;
}

export interface DthAdminPack {
  id?: number;
  code: string;
  name: string;
  description: string;
  monthlyPrice: number;
  channelCount: number;
  hdCount: number;
  language: string;
  tag?: string | null;
  badgeColor?: string;
  highlights?: string[];
  includedChannelIds?: string[];
  isActive?: boolean;
}

export interface DthAdminChannel {
  id?: number;
  code: string;
  name: string;
  channelNumber: number;
  category: string;
  language: string;
  isHD: boolean;
  price: number;
  shortCode: string;
  color?: string;
  isActive?: boolean;
}

export interface DthAdminUserOption {
  id: number;
  name: string;
  email: string;
  mobilenumber: string;
  userType: string;
  isActive: boolean;
}

export interface DthAdminWalletTransaction {
  id: number;
  type: 'topup' | 'recharge_debit' | 'commission_credit' | 'refund';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  referenceId: string;
  description: string;
  createdAt: string;
}

export interface DthAdminPayment {
  id: number;
  purpose: string;
  amount: number;
  currency: string;
  method: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  referenceId: string;
  status: 'created' | 'verified' | 'failed' | 'refunded';
  userName: string;
  userEmail: string;
  createdAt: string;
}

export interface DthAdminCreateDealerPayload {
  name: string;
  email: string;
  password: string;
  mobilenumber?: string;
  shopName: string;
  address?: string;
  commissionRate?: number;
  initialWalletBalance?: number;
}

export interface DthAdminUpdateDealerPayload {
  shopName?: string;
  ownerName?: string;
  mobilenumber?: string;
  address?: string;
  commissionRate?: number;
  isActive?: boolean;
}

export interface DthAdminCreateConnectionPayload {
  userId: number;
  nickname: string;
  operatorId: string;
  subscriberId: string;
  activePackId?: string;
  balance?: number;
  monthlyBurn?: number;
  boxStatus?: 'Active' | 'Low Balance' | 'Suspended';
  signalQuality?: number;
  validUntil?: string;
  autoPay?: boolean;
}

export interface DthAdminUpdateConnectionPayload {
  nickname?: string;
  operatorId?: string;
  subscriberId?: string;
  activePackId?: string;
  balance?: number;
  monthlyBurn?: number;
  boxStatus?: 'Active' | 'Low Balance' | 'Suspended';
  signalQuality?: number;
  validUntil?: string;
  autoPay?: boolean;
  isDefault?: boolean;
}

export interface DthAdminCreateTicketPayload {
  userId: number;
  connectionId?: number;
  category: string;
  description: string;
  status?: 'Open' | 'In Progress' | 'Resolved';
  etaText?: string;
}

export interface DthAdminUpdateTicketPayload {
  category?: string;
  description?: string;
  status?: 'Open' | 'In Progress' | 'Resolved';
  etaText?: string;
}

// ── Real-Time Universal Lookup, Operators, Plans, Channels & Status ─────────
export interface DthOperatorInfo {
  id: string;
  name: string;
  shortName?: string;
  color?: string;
  idLabel?: string;
  subscriberIdLabel?: string;
  minLength?: number;
  maxLength?: number;
  sampleId?: string;
  prefixes?: string[];
}

export interface DthProviderHealthResponse {
  configuredProvider: string;
  providerId: string;
  displayName: string;
  isLive: boolean;
  status: 'configured' | 'sandbox' | 'unavailable';
  available: boolean;
  missingEnvVars: string[];
  timeoutMs: number;
  capabilities: DthProviderCapabilities;
  lastSuccessfulRequestAt?: string | null;
  lastErrorAt?: string | null;
  lastErrorCode?: string | null;
  lastErrorMessage?: string | null;
}

export interface DthDealerCustomerRecord {
  subscriberId: string;
  operatorId: string;
  customerName: string;
  mobileMasked?: string | null;
  city?: string | null;
  boxStatus: string;
  balance: number;
  validUntil?: string;
  monthlyBurn?: number;
  activePackName?: string;
  lastRechargeDate?: string | null;
  lastRechargeAmount?: number;
  isSaved?: boolean;
  lookedUpAt?: string;
}

export interface DthProviderCapabilities {
  detectOperator: boolean;
  lookupSubscriber: boolean;
  getPlans: boolean;
  getChannels: boolean;
  getTransactionHistory: boolean;
  checkTransactionStatus: boolean;
  recharge?: boolean;
  refreshSignal?: boolean;
}

export interface DthOperatorsResponse {
  operators: DthOperatorInfo[];
  provider: {
    id: string;
    displayName: string;
    isLive: boolean;
    capabilities: DthProviderCapabilities;
    status: string;
  };
  cachePolicy: {
    planCacheTtlSec: number;
    lookupCacheTtlSec: number;
  };
}

export interface DthSourceStatus {
  source: string;
  isCached?: boolean;
  fetchedAt?: string;
  supported?: boolean;
  errorCode?: string;
  retryable?: boolean;
  missingEnvVars?: string[];
  message?: string;
}

export interface DthUniversalLookupPayload {
  subscriberId: string;
  operatorId?: string;
  forceRefresh?: boolean;
  includePlans?: boolean;
}

export interface DthSubscriberProfileData {
  subscriberId: string;
  providerCustomerId?: string | null;
  providerOrderId?: string | null;
  customerName?: string | null;
  mobileMasked?: string | null;
  address?: string | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
  pinCode?: string | null;
  vcNumber?: string | null;
  stbModel?: string | null;
  accountStatus?: string | null;
  boxStatus?: string;
  signalQuality?: number | null;
  balance?: number | null;
  validUntil?: string | null;
  switchOffDate?: string | null;
  monthlyBurn?: number | null;
  activePackName?: string | null;
  addonCount?: number | null;
  channelCount?: number | null;
  lastRechargeDate?: string | null;
  lastRechargeAmount?: number | null;
  recommendedAmount?: number | null;
  isSimulated?: boolean;
  source?: string;
  fetchedAt?: string;
  message?: string;
}

export interface DthProviderPlan {
  id?: string;
  code?: string;
  name: string;
  description?: string;
  monthlyPrice?: number;
  channelCount?: number;
  hdCount?: number;
  language?: string;
  category?: string;
  tag?: string | null;
}

export interface DthSubscriberTransactionsBundle {
  subscriberId: string;
  limit: number;
  appTransactionsLabel: string;
  appTransactions: DthAdminTransaction[];
  providerTransactions: unknown[];
  providerHistoryStatus: {
    supported: boolean;
    source: string;
    providerId: string;
    message?: string;
    fetchedAt?: string;
  };
}

export interface DthUniversalLookupResponse {
  subscriberId: string;
  operatorId: string | null;
  operator?: DthOperatorInfo;
  provider: {
    id: string;
    displayName: string;
    isLive: boolean;
    capabilities: DthProviderCapabilities;
  };
  detection: {
    mode: string;
    status: string;
    operatorId: string | null;
    operatorName: string | null;
    message?: string;
  };
  requiresManualOperator: boolean;
  subscriber: DthSubscriberProfileData | null;
  subscriberStatus: DthSourceStatus;
  currentPackage: {
    name: string;
    monthlyAmount?: number;
    validUntil?: string;
    source?: string;
  } | null;
  availablePlans: DthProviderPlan[];
  packagesStatus: DthSourceStatus;
  channelsStatus: DthSourceStatus;
  transactions: DthSubscriberTransactionsBundle;
}

export interface DthSubscriberPackagesResponse {
  subscriberId: string;
  operatorId: string | null;
  operator?: DthOperatorInfo;
  currentPackage: {
    name: string;
    monthlyAmount?: number;
    validUntil?: string;
    source?: string;
  } | null;
  operatorPlans: DthProviderPlan[];
  subscriberEligibleOffers: {
    supported: boolean;
    offers: unknown[];
    message?: string;
  };
  status: DthSourceStatus;
}

export interface DthSubscriberChannelsResponse {
  subscriberId: string;
  operatorId: string | null;
  source: string;
  subscriberSpecificSupported: boolean;
  fetchedAt?: string;
  channels: DthAdminChannel[];
  message?: string;
}

export interface DthRechargeStatusResponse {
  transactionId: string | number;
  referenceId: string;
  subscriberId: string;
  operatorId: string;
  amount: number;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  isSimulated: boolean;
  providerVerification: {
    supported: boolean;
    status: string;
    providerRef: string | null;
    source: string;
    providerId: string;
    checkedAt: string;
    message?: string;
  };
  updatedAt: string;
}
