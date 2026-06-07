export interface User {
  id: string;
  fullName: string;
  email: string;
  username: string;
  phone: string;
  passwordHash: string;
  role: 'USER' | 'ADMIN' | 'SOC_ANALYST';
  status: 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
  createdAt: Date;
  updatedAt: Date;
}

export interface Account {
  id: string;
  userId: string;
  accountNumber: string;
  ifscCode: string;
  balance: number;
  currency: string;
  status: 'ACTIVE' | 'FROZEN';
  createdAt: Date;
}

export interface Wallet {
  id: string;
  userId: string;
  balance: number;
  status: 'ACTIVE' | 'FROZEN';
  createdAt: Date;
}

export interface Beneficiary {
  id: string;
  userId: string;
  beneficiaryAccountNumber: string;
  name: string;
  trustScore: number;
  createdAt: Date;
}

export interface Transaction {
  id: string;
  senderAccount: string;
  receiverAccount: string;
  amount: number;
  description?: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'BLOCKED' | 'REVIEW';
  riskScore: number;
  threatLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  transactionMetadata: TransactionMetadata;
  createdAt: Date;
}

export interface TransactionMetadata {
  deviceFingerprint: string;
  ipAddress: string;
  geolocation: {
    lat: number;
    lon: number;
    country: string;
    city: string;
  };
  userAgent: string;
  vpnUsed: boolean;
  torUsed: boolean;
  proxyUsed: boolean;
}

export interface SecurityEvent {
  id: string;
  eventType: 'FAILED_LOGIN' | 'FRAUD_ATTEMPT' | 'OTP_ABUSE' | 'SQL_INJECTION' | 'XSS_ATTEMPT' | 'SESSION_HIJACKING' | 'CREDENTIAL_STUFFING' | 'SUSPICIOUS_TRANSFER' | 'DEVICE_SPOOFING' | 'SUSPICIOUS_IP';
  userId?: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
  ipAddress: string;
  deviceFingerprint: string;
  metadata: Record<string, any>;
  timestamp: Date;
}

export interface SessionData {
  userId: string;
  username: string;
  role: string;
  deviceFingerprint: string;
  ipAddress: string;
  userAgent: string;
  loginTime: string;
  lastActivity: string;
  geoLocation: {
    country: string;
    city: string;
  };
}

export interface FraudDecision {
  riskScore: number;
  threatLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  decision: 'APPROVE' | 'OTP_VERIFY' | 'BLOCK' | 'LOCK_ACCOUNT';
  reason: string;
}
