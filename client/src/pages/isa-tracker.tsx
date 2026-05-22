import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { PiggyBank, Plus, Trash2, AlertTriangle, Info } from "lucide-react";
import { formatCurrency, getTaxYear, daysUntilTaxYearEnd } from "@/lib/utils";
import { isaTypes } from "@shared/schema";

const ISA_ANNUAL_ALLOWANCE = 20000;
const LISA_ANNUAL_ALLOWANCE = 4000;

const formSchema = z.object({
  isaType: z.string().min(1),
  providerName: z.string().min(1, "Provider name is required"),
  currentBalance: z.string().min(1).refine(v => !isNaN(Number(v)) && Number(v) >= 0, "Must be a valid amount"),
  taxYearContributions: z.string().min(1).refine(v => !isNaN(Number(v)) && Number(v) >= 0, "Must be a valid amount"),
  targetBalance: z.string().optional(),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

type IsaData = {
  accounts: {
    id: string;
    isaType: string;
    providerName: string;
    currentBalance: string;
    taxYearContributions: string;
    taxYear: string;
    targetBalance: string | null;
    notes: string | null;
  }[];
  totalContributions: number;
  remainingAllowance: number;
  lisaBonus: number;
  annualAllowance: number;
};

export default function IsaTrackerPage() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { toast } = useToast();
  const currentTaxYear = getTaxYear();
  const daysLeft = daysUntilTaxYearEnd();

  const { data, isLoading } = useQuery<IsaData>({
    queryKey: ["/api/isa"],
    queryFn: async () => {
      const res = await fetch("/api/isa", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { isaType: "", providerName: "", currentBalance: "0", taxYearContributions: "0", targetBalance: "", notes: "" },
  });

  const createMutation = useMutation({
    mutationFn: async (values: FormData) => {
      const res = await apiRequest("POST", "/api/isa", {
        ...values,
        currentBalance: values.currentBalance,
        taxYearContributions: values.taxYearContributions,
        targetBalance: values.targetBalance || null,
        taxYear: currentTaxYear,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/isa"] });
      setDialogOpen(false);
      form.reset();
      toast({ title: "ISA account added" });
    },
    onError: () => toast({ title: "Failed to add ISA account", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/isa/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/isa"] });
      toast({ title: "ISA account removed" });
    },
    onError: () => toast({ title: "Failed to remove ISA account", variant: "destructive" }),
  });

  const allowanceUsedPct = data ? Math.min((data.totalContributions / ISA_ANNUAL_ALLOWANCE) * 100, 100) : 0;
  const isNearLimit = data && data.totalContributions > ISA_ANNUAL_ALLOWANCE * 0.9;
  const isOverLimit = data && data.totalContributions > ISA_ANNUAL_ALLOWANCE;

  return (
    <div className="container mx-auto py-6 space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">ISA Tracker</h1>
          <p className="text-muted-foreground">Tax year {currentTaxYear} — {daysLeft} days until 5 April</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-2 h-4 w-4" />Add ISA</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add ISA Account</DialogTitle></DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
                <FormField control={form.control} name="isaType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>ISA Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {isaTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="providerName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Provider</FormLabel>
                    <FormControl><Input placeholder="e.g. Vanguard, Moneybox, Nationwide" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-2 gap-3">
                  <FormField control={form.control} name="currentBalance" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Current Balance (£)</FormLabel>
                      <FormControl><Input type="number" step="0.01" min="0" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="taxYearContributions" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contributions this tax year (£)</FormLabel>
                      <FormControl><Input type="number" step="0.01" min="0" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="targetBalance" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Target Balance (£, optional)</FormLabel>
                    <FormControl><Input type="number" step="0.01" min="0" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="notes" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes (optional)</FormLabel>
                    <FormControl><Textarea placeholder="Any notes..." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                  {createMutation.isPending ? "Adding..." : "Add ISA Account"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Allowance Summary Card */}
      <Card className={isOverLimit ? "border-red-500" : isNearLimit ? "border-amber-500" : ""}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PiggyBank className="h-5 w-5" />
            Annual ISA Allowance {currentTaxYear}
          </CardTitle>
          <CardDescription>You can contribute up to £20,000 across all your ISAs this tax year</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="h-8 bg-muted animate-pulse rounded" />
          ) : (
            <>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-3xl font-bold">{formatCurrency(data?.totalContributions || 0)}</p>
                  <p className="text-sm text-muted-foreground">contributed of {formatCurrency(ISA_ANNUAL_ALLOWANCE)}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-semibold text-green-600">{formatCurrency(data?.remainingAllowance || ISA_ANNUAL_ALLOWANCE)}</p>
                  <p className="text-sm text-muted-foreground">remaining</p>
                </div>
              </div>
              <Progress value={allowanceUsedPct} className="h-3" />
              {isOverLimit && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>You may have exceeded your annual ISA allowance. Please check with your providers.</AlertDescription>
                </Alert>
              )}
              {daysLeft <= 60 && !isOverLimit && (data?.remainingAllowance || 0) > 0 && (
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    {daysLeft} days until 5 April — you have {formatCurrency(data?.remainingAllowance || 0)} of ISA allowance remaining. Use it or lose it.
                  </AlertDescription>
                </Alert>
              )}
              {(data?.lisaBonus || 0) > 0 && (
                <div className="p-3 rounded-lg bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800">
                  <p className="text-sm font-medium text-green-800 dark:text-green-200">
                    Estimated LISA government bonus: {formatCurrency(data?.lisaBonus || 0)}
                  </p>
                  <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">25% on up to £4,000 LISA contributions</p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* ISA Accounts */}
      {data?.accounts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-10">
            <PiggyBank className="h-12 w-12 text-muted-foreground mb-3" />
            <h3 className="font-semibold mb-1">No ISA accounts tracked</h3>
            <p className="text-sm text-muted-foreground mb-4 text-center max-w-sm">
              Add your ISAs to track contributions and see how much allowance you have left this tax year.
            </p>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />Add Your First ISA
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data?.accounts.map(account => {
            const isLisa = account.isaType === "Lifetime ISA (LISA)";
            const maxContrib = isLisa ? LISA_ANNUAL_ALLOWANCE : ISA_ANNUAL_ALLOWANCE;
            const contribPct = Math.min((Number(account.taxYearContributions) / maxContrib) * 100, 100);
            const bonus = isLisa ? Math.min(Number(account.taxYearContributions), LISA_ANNUAL_ALLOWANCE) * 0.25 : 0;
            return (
              <Card key={account.id}>
                <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                  <div>
                    <CardTitle className="text-base">{account.providerName}</CardTitle>
                    <CardDescription className="flex items-center gap-1.5 mt-0.5">
                      <Badge variant="secondary" className="text-xs">{account.isaType}</Badge>
                    </CardDescription>
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => deleteMutation.mutate(account.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between">
                    <div>
                      <p className="text-2xl font-bold">{formatCurrency(account.currentBalance)}</p>
                      <p className="text-xs text-muted-foreground">Current balance</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-semibold">{formatCurrency(account.taxYearContributions)}</p>
                      <p className="text-xs text-muted-foreground">This tax year</p>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>Contributions vs {isLisa ? "LISA" : "ISA"} cap</span>
                      <span>{formatCurrency(account.taxYearContributions)} / {formatCurrency(maxContrib)}</span>
                    </div>
                    <Progress value={contribPct} className="h-2" />
                  </div>
                  {isLisa && bonus > 0 && (
                    <p className="text-xs text-green-600">Est. government bonus: {formatCurrency(bonus)}</p>
                  )}
                  {account.targetBalance && (
                    <div>
                      <div className="flex justify-between text-xs text-muted-foreground mb-1">
                        <span>Progress to target</span>
                        <span>{formatCurrency(account.currentBalance)} / {formatCurrency(account.targetBalance)}</span>
                      </div>
                      <Progress value={Math.min((Number(account.currentBalance) / Number(account.targetBalance)) * 100, 100)} className="h-2" />
                    </div>
                  )}
                  {account.notes && <p className="text-xs text-muted-foreground">{account.notes}</p>}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription className="text-xs">
          ISA information is entered manually. Contributions reset on 6 April each year. LISA withdrawals before age 60 (except first home purchase) incur a 25% penalty. This is not financial advice.
        </AlertDescription>
      </Alert>
    </div>
  );
}
