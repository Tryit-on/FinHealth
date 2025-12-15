import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Building2, 
  RefreshCw, 
  Plus, 
  Trash2, 
  CreditCard, 
  Wallet,
  PiggyBank,
  ArrowDownUp,
  CheckCircle,
  AlertCircle,
  Clock
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/use-toast";

type LinkedAccount = {
  id: string;
  userId: string;
  provider: string;
  providerAccountId: string;
  institutionName: string;
  accountName: string | null;
  accountType: string;
  accountSubtype: string | null;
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
  status: string;
  transactionType: string | null;
  importedToExpenses: boolean;
};

function getAccountIcon(accountType: string) {
  const iconClass = "h-5 w-5";
  switch (accountType.toLowerCase()) {
    case "checking":
      return <Wallet className={iconClass} />;
    case "savings":
      return <PiggyBank className={iconClass} />;
    case "credit":
    case "credit card":
      return <CreditCard className={iconClass} />;
    default:
      return <Building2 className={iconClass} />;
  }
}

function formatCurrency(amount: string | null | undefined): string {
  if (!amount) return "$0.00";
  const num = parseFloat(amount);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(num);
}

export default function BankAccountsPage() {
  const { toast } = useToast();

  const { data: accounts = [], isLoading } = useQuery<LinkedAccount[]>({
    queryKey: ["/api/bank-accounts"],
    queryFn: async () => {
      const response = await fetch("/api/bank-accounts", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch accounts");
      return response.json();
    },
  });

  const syncMutation = useMutation({
    mutationFn: async (accountId: string) => {
      const response = await apiRequest("POST", `/api/bank-accounts/${accountId}/sync`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts"] });
      toast({
        title: "Account synced",
        description: "Account balances have been updated.",
      });
    },
    onError: () => {
      toast({
        title: "Sync failed",
        description: "Failed to sync account. Please try again.",
        variant: "destructive",
      });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async (accountId: string) => {
      await apiRequest("DELETE", `/api/bank-accounts/${accountId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts"] });
      toast({
        title: "Account disconnected",
        description: "Bank account has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Disconnect failed",
        description: "Failed to disconnect account. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleConnectBank = async () => {
    toast({
      title: "Coming soon",
      description: "Bank connection via Stripe Financial Connections is being set up.",
    });
  };

  const activeAccounts = accounts.filter(a => a.isActive);

  return (
    <div className="container mx-auto py-6 space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Bank Accounts</h1>
          <p className="text-muted-foreground">
            Connect your bank accounts to automatically track transactions
          </p>
        </div>
        <Button 
          onClick={handleConnectBank}
          data-testid="button-connect-bank"
        >
          <Plus className="mr-2 h-4 w-4" />
          Connect Bank
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-28" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : activeAccounts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Building2 className="h-16 w-16 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No bank accounts connected</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Connect your bank accounts to automatically import transactions and track your spending.
            </p>
            <Button onClick={handleConnectBank} data-testid="button-connect-bank-empty">
              <Plus className="mr-2 h-4 w-4" />
              Connect Your First Bank
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {activeAccounts.map((account) => (
            <Card key={account.id} data-testid={`card-account-${account.id}`}>
              <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    {getAccountIcon(account.accountType)}
                  </div>
                  <div>
                    <CardTitle className="text-base">{account.institutionName}</CardTitle>
                    <CardDescription className="flex items-center gap-1">
                      {account.accountName || account.accountType}
                      {account.mask && (
                        <span className="text-xs">****{account.mask}</span>
                      )}
                    </CardDescription>
                  </div>
                </div>
                <Badge variant="outline" className="text-xs">
                  {account.accountType}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-2xl font-bold font-mono" data-testid={`text-balance-${account.id}`}>
                    {formatCurrency(account.currentBalance)}
                  </p>
                  {account.availableBalance && account.availableBalance !== account.currentBalance && (
                    <p className="text-sm text-muted-foreground">
                      Available: {formatCurrency(account.availableBalance)}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {account.lastSyncedAt ? (
                    <span>
                      Synced {formatDistanceToNow(new Date(account.lastSyncedAt), { addSuffix: true })}
                    </span>
                  ) : (
                    <span>Never synced</span>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => syncMutation.mutate(account.id)}
                    disabled={syncMutation.isPending}
                    data-testid={`button-sync-${account.id}`}
                  >
                    <RefreshCw className={`mr-2 h-3 w-3 ${syncMutation.isPending ? "animate-spin" : ""}`} />
                    Sync
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => disconnectMutation.mutate(account.id)}
                    disabled={disconnectMutation.isPending}
                    data-testid={`button-disconnect-${account.id}`}
                  >
                    <Trash2 className="mr-2 h-3 w-3" />
                    Disconnect
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {activeAccounts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArrowDownUp className="h-5 w-5" />
              Recent Transactions
            </CardTitle>
            <CardDescription>
              Transactions synced from your connected accounts
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8 text-muted-foreground">
              <p>Sync your accounts to see transactions</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
