import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'crypto';

const TRUELAYER_CLIENT_ID = process.env.TRUELAYER_CLIENT_ID || '';
const TRUELAYER_CLIENT_SECRET = process.env.TRUELAYER_CLIENT_SECRET || '';
const TRUELAYER_REDIRECT_URI = process.env.TRUELAYER_REDIRECT_URI || 'http://localhost:5000/api/truelayer/callback';
const AUTH_BASE = 'https://auth.truelayer.com';
const API_BASE = 'https://api.truelayer.com';

// AES-256-CBC encryption for token storage
const ENCRYPTION_KEY_HEX = process.env.ENCRYPTION_KEY || '';
let encryptionKey: Buffer;

function getEncryptionKey(): Buffer {
  if (encryptionKey) return encryptionKey;
  if (ENCRYPTION_KEY_HEX.length === 64) {
    encryptionKey = Buffer.from(ENCRYPTION_KEY_HEX, 'hex');
  } else {
    // Dev fallback — not for production
    if (process.env.NODE_ENV === 'production') {
      throw new Error('ENCRYPTION_KEY env var must be set to a 64-char hex string in production');
    }
    encryptionKey = Buffer.alloc(32, 'finhealth-dev-key');
  }
  return encryptionKey;
}

export function encrypt(text: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(16);
  const cipher = createCipheriv('aes-256-cbc', key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
}

export function decrypt(encryptedText: string): string {
  const key = getEncryptionKey();
  const [ivHex, encrypted] = encryptedText.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const decipher = createDecipheriv('aes-256-cbc', key, iv);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

function base64url(buffer: Buffer): string {
  return buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

export function generateAuthUrl(): { url: string; codeVerifier: string } {
  const codeVerifier = base64url(randomBytes(32));
  const codeChallenge = base64url(createHash('sha256').update(codeVerifier).digest());
  const nonce = base64url(randomBytes(16));
  const state = base64url(randomBytes(16));

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: TRUELAYER_CLIENT_ID,
    scope: 'accounts balance transactions offline_access',
    redirect_uri: TRUELAYER_REDIRECT_URI,
    providers: 'uk-ob-all uk-oauth-all',
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    nonce,
    state,
    enable_mock: process.env.NODE_ENV !== 'production' ? 'true' : 'false',
  });

  return { url: `${AUTH_BASE}/?${params.toString()}`, codeVerifier };
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  provider_id?: string;
  provider_name?: string;
  provider_logo_url?: string;
}

interface TokenResult {
  accessToken: string;
  encryptedAccessToken: string;
  encryptedRefreshToken: string;
  tokenExpiry: Date;
  providerName?: string;
  providerLogoUrl?: string;
}

export async function exchangeCodeForTokens(code: string, codeVerifier: string): Promise<TokenResult> {
  const response = await fetch(`${AUTH_BASE}/connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: TRUELAYER_CLIENT_ID,
      client_secret: TRUELAYER_CLIENT_SECRET,
      redirect_uri: TRUELAYER_REDIRECT_URI,
      code,
      code_verifier: codeVerifier,
    }).toString(),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`TrueLayer token exchange failed: ${response.status} ${body}`);
  }

  const data: TokenResponse = await response.json();
  const expiry = new Date(Date.now() + data.expires_in * 1000);

  return {
    accessToken: data.access_token,
    encryptedAccessToken: encrypt(data.access_token),
    encryptedRefreshToken: encrypt(data.refresh_token),
    tokenExpiry: expiry,
    providerName: data.provider_name,
    providerLogoUrl: data.provider_logo_url,
  };
}

export async function refreshAccessToken(encryptedRefreshToken: string): Promise<{
  encryptedAccessToken: string;
  encryptedRefreshToken: string;
  tokenExpiry: Date;
}> {
  const refreshToken = decrypt(encryptedRefreshToken);
  const response = await fetch(`${AUTH_BASE}/connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: TRUELAYER_CLIENT_ID,
      client_secret: TRUELAYER_CLIENT_SECRET,
      refresh_token: refreshToken,
    }).toString(),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`TrueLayer token refresh failed: ${response.status} ${body}`);
  }

  const data: TokenResponse = await response.json();
  const expiry = new Date(Date.now() + data.expires_in * 1000);

  return {
    encryptedAccessToken: encrypt(data.access_token),
    encryptedRefreshToken: encrypt(data.refresh_token || refreshToken),
    tokenExpiry: expiry,
  };
}

export async function revokeToken(encryptedAccessToken: string): Promise<void> {
  try {
    const accessToken = decrypt(encryptedAccessToken);
    await fetch(`${AUTH_BASE}/api/delete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch {
    // Token revocation is best-effort
  }
}

function getAccessToken(encryptedOrRaw: string): string {
  // If the string contains ':' it's encrypted, otherwise it's raw (used internally)
  if (encryptedOrRaw.includes(':')) {
    return decrypt(encryptedOrRaw);
  }
  return encryptedOrRaw;
}

export interface TruelayerAccount {
  account_id: string;
  account_type: string;
  account_subtype?: string;
  display_name?: string;
  currency: string;
  account_number?: {
    iban?: string;
    number?: string;
    sort_code?: string;
    swift_bic?: string;
  };
  provider?: {
    provider_id: string;
    display_name?: string;
    logo_uri?: string;
  };
  balance?: {
    current: number;
    available?: number;
    currency: string;
    update_timestamp: string;
  };
}

export async function fetchAccounts(encryptedOrRawAccessToken: string): Promise<TruelayerAccount[]> {
  const accessToken = getAccessToken(encryptedOrRawAccessToken);
  const response = await fetch(`${API_BASE}/data/v1/accounts`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new Error(`TrueLayer accounts fetch failed: ${response.status}`);
  }

  const data = await response.json();

  // Fetch balance for each account
  const accountsWithBalance: TruelayerAccount[] = await Promise.all(
    (data.results || []).map(async (account: TruelayerAccount) => {
      try {
        const balRes = await fetch(`${API_BASE}/data/v1/accounts/${account.account_id}/balance`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (balRes.ok) {
          const balData = await balRes.json();
          return { ...account, balance: balData.results?.[0] };
        }
      } catch {}
      return account;
    })
  );

  return accountsWithBalance;
}

export interface TruelayerTransaction {
  transaction_id: string;
  normalised_provider_transaction_id?: string;
  timestamp: string;
  description: string;
  amount: number;
  currency: string;
  transaction_type: 'DEBIT' | 'CREDIT';
  transaction_category: string;
  transaction_classification: string[];
  merchant_name?: string;
  running_balance?: { amount: number; currency: string };
}

export async function fetchTransactions(
  encryptedOrRawAccessToken: string,
  accountId: string,
  from?: string
): Promise<TruelayerTransaction[]> {
  const accessToken = getAccessToken(encryptedOrRawAccessToken);
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  const url = `${API_BASE}/data/v1/accounts/${accountId}/transactions?${params.toString()}`;

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new Error(`TrueLayer transactions fetch failed: ${response.status}`);
  }

  const data = await response.json();
  return data.results || [];
}

const UK_CATEGORY_MAP: Record<string, string> = {
  'Income': 'Income',
  'Employment': 'Income',
  'Entertainment': 'Entertainment',
  'Eating Out': 'Food & Dining',
  'Restaurants': 'Food & Dining',
  'Groceries': 'Food & Dining',
  'Shopping': 'Shopping',
  'Travel': 'Travel',
  'Transport': 'Transportation',
  'Bills': 'Utilities',
  'Utilities': 'Utilities',
  'Housing': 'Housing',
  'Rent': 'Housing',
  'Mortgage': 'Housing',
  'Healthcare': 'Healthcare',
  'Insurance': 'Insurance',
  'Savings': 'Savings',
  'Investments': 'Savings',
  'Transfers': 'Other',
  'Cash': 'Other',
  'ATM': 'Other',
  'Charity': 'Other',
  'Education': 'Education',
  'Personal Care': 'Personal Care',
  'Subscriptions': 'Subscriptions',
};

export function mapTruelayerCategory(classifications: string[]): string {
  for (const cls of classifications || []) {
    const mapped = UK_CATEGORY_MAP[cls];
    if (mapped) return mapped;
  }
  return 'Other';
}
