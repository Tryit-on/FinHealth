import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Check, Zap, Crown, Star, Loader2, ExternalLink, Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";

interface Price {
  id: string;
  unit_amount: number;
  currency: string;
  recurring: { interval: string } | null;
  active: boolean;
  metadata: Record<string, string> | null;
}

interface Product {
  id: string;
  name: string;
  description: string;
  active: boolean;
  metadata: { tier?: string; features?: string } | null;
  prices: Price[];
}

interface Subscription {
  id: string;
  status: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
}

const tierIcons: Record<string, typeof Star> = {
  free: Star,
  pro: Zap,
  premium: Crown,
};

const tierOrder = ["free", "pro", "premium"];

function parseFeatures(metadata: { features?: string } | null): string[] {
  if (!metadata?.features) return [];
  try {
    return JSON.parse(metadata.features);
  } catch {
    return [];
  }
}

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: currency.toUpperCase() }).format(amount / 100);
}

function formatPrice(amount: number, interval: string, currency = "gbp") {
  return `${formatMoney(amount, currency)}/${interval === "month" ? "mo" : "yr"}`;
}

export default function Subscription() {
  const [billingInterval, setBillingInterval] = useState<"month" | "year">("month");
  const { toast } = useToast();
  const [location] = useLocation();

  const urlParams = new URLSearchParams(location.split("?")[1] || "");
  const checkoutSuccess = urlParams.get("success") === "true";
  const checkoutCanceled = urlParams.get("canceled") === "true";

  const { data: productsData, isLoading: productsLoading } = useQuery<{ data: Product[] }>({
    queryKey: ["/api/products-with-prices"],
  });

  const { data: subscriptionData, isLoading: subscriptionLoading } = useQuery<{ subscription: Subscription | null }>({
    queryKey: ["/api/subscription"],
  });

  useEffect(() => {
    if (checkoutSuccess) {
      apiRequest("POST", "/api/checkout/verify")
        .then(() => {
          queryClient.invalidateQueries({ queryKey: ["/api/subscription"] });
        })
        .catch(console.error);
    }
  }, [checkoutSuccess]);

  const checkoutMutation = useMutation({
    mutationFn: async (priceId: string) => {
      const response = await apiRequest("POST", "/api/checkout", { priceId });
      return await response.json();
    },
    onSuccess: (data: { url: string }) => {
      if (data.url) {
        window.location.href = data.url;
      }
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to start checkout. Please try again.",
        variant: "destructive",
      });
    },
  });

  const portalMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/billing-portal");
      return await response.json();
    },
    onSuccess: (data: { url: string }) => {
      if (data.url) {
        window.location.href = data.url;
      }
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to open billing portal.",
        variant: "destructive",
      });
    },
  });

  const products = productsData?.data || [];
  const subscription = subscriptionData?.subscription;

  const sortedProducts = [...products].sort((a, b) => {
    const tierA = a.metadata?.tier || "";
    const tierB = b.metadata?.tier || "";
    return tierOrder.indexOf(tierA) - tierOrder.indexOf(tierB);
  });

  const isLoading = productsLoading || subscriptionLoading;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-bold tracking-tight mb-2">Subscription</h1>
        <p className="text-muted-foreground">
          Choose the plan that fits your financial management needs
        </p>
      </div>

      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="flex items-center gap-3 pt-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
            <Gift className="h-5 w-5" />
          </div>
          <div>
            <p className="font-medium" data-testid="text-trial-promo">First month free for all new subscribers</p>
            <p className="text-sm text-muted-foreground">
              Try any paid plan free for 30 days. No charge until your trial ends.
            </p>
          </div>
        </CardContent>
      </Card>

      {checkoutSuccess && (
        <Card className="border-green-500/50 bg-green-50 dark:bg-green-950/20">
          <CardContent className="flex items-center gap-3 pt-6">
            <Check className="h-5 w-5 text-green-600" />
            <p className="text-green-800 dark:text-green-200">
              Payment successful! Your subscription is now active.
            </p>
          </CardContent>
        </Card>
      )}

      {checkoutCanceled && (
        <Card className="border-yellow-500/50 bg-yellow-50 dark:bg-yellow-950/20">
          <CardContent className="flex items-center gap-3 pt-6">
            <p className="text-yellow-800 dark:text-yellow-200">
              Checkout was canceled. You can try again whenever you're ready.
            </p>
          </CardContent>
        </Card>
      )}

      {subscription && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-primary" />
              Current Subscription
            </CardTitle>
            <CardDescription>
              Manage your billing and subscription
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              <Badge variant={subscription.status === "active" || subscription.status === "trialing" ? "default" : "secondary"}>
                {subscription.status === "trialing" ? "Free Trial" : subscription.status.charAt(0).toUpperCase() + subscription.status.slice(1)}
              </Badge>
              {subscription.cancel_at_period_end && (
                <Badge variant="destructive">Cancels at period end</Badge>
              )}
            </div>
            {subscription.current_period_end && (
              <p className="text-sm text-muted-foreground">
                Current period ends: {new Date(subscription.current_period_end).toLocaleDateString()}
              </p>
            )}
            <Button
              onClick={() => portalMutation.mutate()}
              disabled={portalMutation.isPending}
              data-testid="button-manage-billing"
            >
              {portalMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <ExternalLink className="h-4 w-4 mr-2" />
              )}
              Manage Billing
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="flex justify-center">
        <div className="inline-flex items-center rounded-lg border p-1 gap-1">
          <Button
            variant={billingInterval === "month" ? "default" : "ghost"}
            onClick={() => setBillingInterval("month")}
            data-testid="button-billing-monthly"
          >
            Monthly
          </Button>
          <Button
            variant={billingInterval === "year" ? "default" : "ghost"}
            onClick={() => setBillingInterval("year")}
            data-testid="button-billing-yearly"
          >
            Yearly
            <Badge variant="secondary" className="ml-2">Save 33%</Badge>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-96 w-full" />
          ))}
        </div>
      ) : sortedProducts.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {sortedProducts.map((product) => {
            const tier = product.metadata?.tier || "free";
            const Icon = tierIcons[tier] || Star;
            const features = parseFeatures(product.metadata);
            const selectedPrice = product.prices.find(
              (p) => p.recurring?.interval === billingInterval
            );
            const isPopular = tier === "pro";

            return (
              <Card
                key={product.id}
                className={isPopular ? "border-primary shadow-lg relative" : "relative"}
                data-testid={`card-plan-${tier}`}
              >
                {isPopular && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                    <Badge>Most Popular</Badge>
                  </div>
                )}
                <CardHeader className="text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4">
                    <Icon className="h-6 w-6" />
                  </div>
                  <CardTitle>{product.name}</CardTitle>
                  <CardDescription>{product.description}</CardDescription>
                  {selectedPrice && (
                    <div className="mt-4">
                      <span className="text-4xl font-bold font-mono" data-testid={`text-price-${tier}`}>
                        {selectedPrice.unit_amount === 0
                          ? "Free"
                          : formatMoney(selectedPrice.unit_amount, selectedPrice.currency)}
                      </span>
                      {selectedPrice.unit_amount > 0 && (
                        <span className="text-muted-foreground ml-1">
                          /{billingInterval === "month" ? "mo" : "yr"}
                        </span>
                      )}
                    </div>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-3">
                    {features.map((feature, index) => (
                      <li key={index} className="flex items-start gap-2 text-sm">
                        <Check className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  {selectedPrice && selectedPrice.unit_amount > 0 ? (
                    <Button
                      className="w-full"
                      variant={isPopular ? "default" : "outline"}
                      onClick={() => checkoutMutation.mutate(selectedPrice.id)}
                      disabled={checkoutMutation.isPending}
                      data-testid={`button-subscribe-${tier}`}
                    >
                      {checkoutMutation.isPending ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : null}
                      Start Free Trial
                    </Button>
                  ) : (
                    <Button
                      className="w-full"
                      variant="outline"
                      disabled
                      data-testid={`button-subscribe-${tier}`}
                    >
                      Current Plan
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <Star className="h-12 w-12 mb-3 opacity-50" />
            <p className="text-sm">No subscription plans available yet</p>
            <p className="text-xs mt-1">Plans will be available soon</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
