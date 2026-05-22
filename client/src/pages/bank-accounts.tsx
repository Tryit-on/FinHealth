import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Building2, RefreshCw, Plus, Trash2, CreditCard, Wallet,
  PiggyBank, ArrowDownUp, Clock, Loader2, CheckCircle2, Info, Crown, Lock,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { formatCurrency } from "@/lib/utils";

type LinkedAccount = {
  id: string;
  institutionName: string;
  accountName: string | null;
  accountType: string;
  sortCode: string | null;
  mask: string | null;
  currentBalance: string | null;
  availableBalance: string | null;
  isActive: boolean;
  lastSyncedAt: string | null;
  createdAt: string;
};

type BankTransaction = {
  id: string;
  description: string;
  amount: string;
  date: string;
  category: string | null;
  status: string | null;
  transactionType: string | null;
  pending: boolean;
  importedToExpenses: boolean;
};

const UK_BANKS = [
  "Barclays", "HSBC", "Lloyds", "NatWest", "Monzo", "Starling",
  "Nationwide", "Santander", "Halifax", "First Direct", "TSB", "Metro Bank",
];

function getAccountIcon(accountType: string) {
  switch (accountType.toLowerCase()) {
    case "checking": case "current": return <Wallet className="h-5 w-5" />;
    case "savings": return <PiggyBank className="h-5 w-5" />;
    case "credit": case "credit card": return <CreditCard className="h-5 w-5" />;
    default: return <Building2 className="h-5 w-5" />;
  }
}

export default function BankAccountsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const isPlus = user?.subscriptionStatus === "active" || user?.subscriptionStatus === "trialing";
  const [location] = useLocation();
  const [isConnecting, setIsConnecting] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('connected') === 'true') {
      toast({ title: "Bank connected", description: "Your bank account has been linked via Open Banking." });
      queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts"] });
      window.history.replaceState({}, '', '/bank-accounts');
    }
    if (params.get('bank_error')) {
      toast({ title: "Connection failed", description: "Could not connect your bank account. Please try again.", variant: "destructive" });
      window.history.replaceState({}, '', '/bank-accounts');
    }
  }, []);

  const { data: accounts = [], isLoading } = useQuery<LinkedAccount[]>({
    queryKey: ["/api/bank-accounts"],
    queryFn: async () => {
      const res = await fetch("/api/bank-accounts", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch accounts");
      return res.json();
    },
  });

  const { data: transactions = [], isLoading: txLoading } = useQuery<BankTransaction[]>({
    queryKey: ["/api/bank-accounts", selectedAccountId, "transactions"],
    queryFn: async () => {
      if (!selectedAccountId) return [];
      const res = await fetch(`/api/bank-accounts/${selectedAccountId}/transactions`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedAccountId,
  });

  const syncAllMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/truelayer/sync");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts"] });
      toast({ title: "Sync complete", description: data.message });
    },
    onError: () => toast({ title: "Sync failed", description: "Failed to sync transactions.", variant: "destructive" }),
  });

  const disconnectMutation = useMutation({
    mutationFn: async (accountId: string) => {
      await apiRequest("DELETE", `/api/bank-accounts/${accountId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts"] });
      setSelectedAccountId(null);
      toast({ title: "Account disconnected", description: "Bank account has been removed and tokens revoked." });
    },
    onError: () => toast({ title: "Disconnect failed", variant: "destructive" }),
  });

  const importMutation = useMutation({
    mutationFn: async ({ id, category }: { id: string; category: string }) => {
      const res = await apiRequest("POST", `/api/bank-transactions/${id}/import`, { category });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts", selectedAccountId, "transactions"] });
      toast({ title: "Transaction imported", description: "Added to your expenses." });
    },
    onError: () => toast({ title: "Import failed", variant: "destructive" }),
  });

  const handleConnectBank = async () => {
    setIsConnecting(true);
    try {
      const res = await fetch("/api/truelayer/auth-url", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to get auth URL");
      const { url } = await res.json();
      window.location.href = url;
    } catch {
      toast({ title: "Connection failed", description: "Could not start bank connection. Please try again.", variant: "destructive" });
      setIsConnecting(false);
    }
  };

  return (
    <div className="container mx-auto py-6 space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Bank Accounts</h1>
          <p className="text-muted-foreground">
            Connect UK bank accounts via FCA-regulated Open Banking
          </p>
        </div>
        <div className="flex gap-2">
          {isPlus ? (
            <>
              {accounts.length > 0 && (
                <Button variant="outline" onClick={() => syncAllMutation.mutate()} disabled={syncAllMutation.isPending}>
                  {syncAllMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                  Sync All
                </Button>
              )}
              <Button onClick={handleConnectBank} disabled={isConnecting} data-testid="button-connect-bank">
                {isConnecting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                {isConnecting ? "Redirecting..." : "Connect Bank"}
              </Button>
            </>
          ) : (
            <Link href="/subscription">
              <Button className="gap-2">
                <Crown className="h-4 w-4" />
                Upgrade to Plus
              </Button>
            </Link>
          )}
        </div>
      </div>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          We connect via <strong>TrueLayer</strong> — an FCA-authorised Open Banking provider. We never see or store your banking credentials.
        </AlertDescription>
      </Alert>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map(i => (
            <Card key={i}><CardHeader><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-24" /></CardHeader><CardContent><Skeleton className="h-8 w-28" /></CardContent></Card>
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <div className="space-y-6">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              {isPlus ? (
                <>
                  <Building2 className="h-16 w-16 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No bank accounts connected</h3>
                  <p className="text-muted-foreground text-center mb-4 max-w-md">
                    Connect your UK bank to automatically import transactions and track spending.
                  </p>
                  <Button onClick={handleConnectBank} disabled={isConnecting} data-testid="button-connect-bank-empty">
                    {isConnecting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                    {isConnecting ? "Redirecting to bank..." : "Connect Your First Bank"}
                  </Button>
                </>
              ) : (
                <>
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 mb-4">
                    <Lock className="h-8 w-8 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">Open Banking requires Plus</h3>
                  <p className="text-muted-foreground text-center mb-2 max-w-md">
                    Connect your UK bank account via FCA-regulated Open Banking to automatically import transactions.
                  </p>
                  <p className="text-sm text-muted-foreground text-center mb-6 max-w-sm">
                    Supports Barclays, HSBC, Lloyds, Monzo, Starling, NatWest, and 100+ more UK banks.
                  </p>
                  <Link href="/subscription">
                    <Button size="lg" className="gap-2">
                      <Crown className="h-4 w-4" />
                      Upgrade to Plus — £4.99/month
                    </Button>
                  </Link>
                </>
              )}
            </CardContent>
          </Card>

          {isPlus && (
            <div>
              <p className="text-sm text-muted-foreground text-center mb-3">Supported UK banks</p>
              <div className="flex flex-wrap justify-center gap-2">
                {UK_BANKS.map(bank => (
                  <Badge key={bank} variant="outline" className="text-xs">{bank}</Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {accounts.map((account) => (
              <Card
                key={account.id}
                className={`cursor-pointer transition-all hover:shadow-md ${selectedAccountId === account.id ? 'ring-2 ring-primary' : ''}`}
                onClick={() => setSelectedAccountId(account.id === selectedAccountId ? null : account.id)}
                data-testid={`card-account-${account.id}`}
              >
                <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10">
                      {getAccountIcon(account.accountType)}
                    </div>
                    <div>
                      <CardTitle className="text-base">{account.institutionName}</CardTitle>
                      <CardDescription>
                        {account.accountName || account.accountType}
                        {account.sortCode && <span className="ml-1 text-xs">{account.sortCode}</span>}
                        {account.mask && <span className="ml-1 text-xs">****{account.mask}</span>}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-xs capitalize">{account.accountType}</Badge>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-2xl font-bold font-mono" data-testid={`text-balance-${account.id}`}>
                    {formatCurrency(account.currentBalance)}
                  </p>
                  {account.availableBalance && account.availableBalance !== account.currentBalance && (
                    <p className="text-sm text-muted-foreground">Available: {formatCurrency(account.availableBalance)}</p>
                  )}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {account.lastSyncedAt
                      ? <span>Synced {formatDistanceToNow(new Date(account.lastSyncedAt), { addSuffix: true })}</span>
                      : <span>Never synced</span>}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={(e) => { e.stopPropagation(); disconnectMutation.mutate(account.id); }}
                    disabled={disconnectMutation.isPending}
                    data-testid={`button-disconnect-${account.id}`}
                  >
                    <Trash2 className="mr-2 h-3 w-3" />
                    Disconnect & Revoke
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {selectedAccountId && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ArrowDownUp className="h-5 w-5" />
                  Transactions
                </CardTitle>
                <CardDescription>Click a transaction to import it as an expense</CardDescription>
              </CardHeader>
              <CardContent>
                {txLoading ? (
                  <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-12 w-full" />)}</div>
                ) : transactions.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>No transactions yet. Click "Sync All" to fetch transactions.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {transactions.map(txn => (
                      <div key={txn.id} className={`flex items-center justify-between p-3 rounded-lg border transition-colors ${txn.importedToExpenses ? 'bg-muted/30 opacity-60' : 'hover:bg-muted/30'}`}>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{txn.description}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-muted-foreground">{new Date(txn.date).toLocaleDateString('en-GB')}</span>
                            {txn.category && <Badge variant="secondary" className="text-xs">{txn.category}</Badge>}
                            {txn.pending && <Badge variant="outline" className="text-xs">Pending</Badge>}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 ml-3">
                          <span className={`text-sm font-mono font-semibold ${Number(txn.amount) < 0 ? 'text-red-500' : 'text-green-600'}`}>
                            {formatCurrency(Math.abs(Number(txn.amount)))}
                          </span>
                          {txn.importedToExpenses ? (
                            <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />
                          ) : (
                            Number(txn.amount) < 0 && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-xs h-7"
                                onClick={() => importMutation.mutate({ id: txn.id, category: txn.category || "Other" })}
                                disabled={importMutation.isPending}
                              >
                                Import
                              </Button>
                            )
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
