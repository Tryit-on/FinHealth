import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { Briefcase, Plus, Trash2, Edit2, Info, TrendingUp } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { pensionTypes } from "@shared/schema";

const formSchema = z.object({
  pensionType: z.string().min(1),
  providerName: z.string().min(1, "Provider name is required"),
  employerContributionPct: z.string().optional(),
  employeeContributionPct: z.string().optional(),
  currentValue: z.string().min(1).refine(v => !isNaN(Number(v)) && Number(v) >= 0, "Must be a valid amount"),
  retirementAge: z.string().optional(),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

type PensionData = {
  accounts: {
    id: string;
    pensionType: string;
    providerName: string;
    employerContributionPct: string | null;
    employeeContributionPct: string | null;
    currentValue: string;
    retirementAge: number | null;
    notes: string | null;
  }[];
  totalValue: number;
};

function projectPension(currentValue: number, annualContrib: number, yearsToRetirement: number): number {
  const growthRate = 0.05; // 5% nominal annual return assumption
  let value = currentValue;
  for (let i = 0; i < yearsToRetirement; i++) {
    value = (value + annualContrib) * (1 + growthRate);
  }
  return value;
}

export default function PensionTrackerPage() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const { toast } = useToast();
  const currentYear = new Date().getFullYear();

  const { data, isLoading } = useQuery<PensionData>({
    queryKey: ["/api/pensions"],
    queryFn: async () => {
      const res = await fetch("/api/pensions", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { pensionType: "", providerName: "", employerContributionPct: "", employeeContributionPct: "", currentValue: "0", retirementAge: "67", notes: "" },
  });

  const createMutation = useMutation({
    mutationFn: async (values: FormData) => {
      const payload = {
        pensionType: values.pensionType,
        providerName: values.providerName,
        currentValue: values.currentValue,
        employerContributionPct: values.employerContributionPct || null,
        employeeContributionPct: values.employeeContributionPct || null,
        retirementAge: values.retirementAge ? parseInt(values.retirementAge) : 67,
        notes: values.notes || null,
      };
      if (editId) {
        const res = await apiRequest("PATCH", `/api/pensions/${editId}`, payload);
        return res.json();
      }
      const res = await apiRequest("POST", "/api/pensions", payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pensions"] });
      setDialogOpen(false);
      setEditId(null);
      form.reset();
      toast({ title: editId ? "Pension updated" : "Pension added" });
    },
    onError: () => toast({ title: "Failed to save pension", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => { await apiRequest("DELETE", `/api/pensions/${id}`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pensions"] });
      toast({ title: "Pension account removed" });
    },
    onError: () => toast({ title: "Failed to remove pension", variant: "destructive" }),
  });

  function openEdit(account: PensionData["accounts"][0]) {
    form.reset({
      pensionType: account.pensionType,
      providerName: account.providerName,
      currentValue: account.currentValue,
      employerContributionPct: account.employerContributionPct || "",
      employeeContributionPct: account.employeeContributionPct || "",
      retirementAge: account.retirementAge?.toString() || "67",
      notes: account.notes || "",
    });
    setEditId(account.id);
    setDialogOpen(true);
  }

  function openAdd() {
    form.reset({ pensionType: "", providerName: "", currentValue: "0", employerContributionPct: "", employeeContributionPct: "", retirementAge: "67", notes: "" });
    setEditId(null);
    setDialogOpen(true);
  }

  return (
    <div className="container mx-auto py-6 space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Pension Tracker</h1>
          <p className="text-muted-foreground">Track your workplace pension, SIPP, and defined benefit schemes</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) setEditId(null); }}>
          <DialogTrigger asChild>
            <Button onClick={openAdd}><Plus className="mr-2 h-4 w-4" />Add Pension</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{editId ? "Edit Pension" : "Add Pension Account"}</DialogTitle></DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
                <FormField control={form.control} name="pensionType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Pension Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {pensionTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="providerName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Provider / Employer</FormLabel>
                    <FormControl><Input placeholder="e.g. Nest, Legal & General, Scottish Widows" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="currentValue" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Current Pot Value (£)</FormLabel>
                    <FormControl><Input type="number" step="0.01" min="0" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-2 gap-3">
                  <FormField control={form.control} name="employerContributionPct" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Employer Contribution (%)</FormLabel>
                      <FormControl><Input type="number" step="0.1" min="0" max="100" placeholder="e.g. 5" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="employeeContributionPct" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Your Contribution (%)</FormLabel>
                      <FormControl><Input type="number" step="0.1" min="0" max="100" placeholder="e.g. 3" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="retirementAge" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Target Retirement Age</FormLabel>
                    <FormControl><Input type="number" min="55" max="80" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="notes" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes (optional)</FormLabel>
                    <FormControl><Textarea placeholder="e.g. Awaiting annual statement..." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                  {createMutation.isPending ? "Saving..." : editId ? "Update Pension" : "Add Pension"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Total Card */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-full bg-primary/10"><Briefcase className="h-6 w-6 text-primary" /></div>
            <div>
              <p className="text-sm text-muted-foreground">Total pension wealth</p>
              <p className="text-4xl font-bold">{isLoading ? "—" : formatCurrency(data?.totalValue || 0)}</p>
              <p className="text-xs text-muted-foreground mt-1">Across {data?.accounts.length || 0} pension scheme{(data?.accounts.length || 0) !== 1 ? "s" : ""}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {data?.accounts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-10">
            <Briefcase className="h-12 w-12 text-muted-foreground mb-3" />
            <h3 className="font-semibold mb-1">No pensions tracked</h3>
            <p className="text-sm text-muted-foreground mb-4 text-center max-w-sm">
              Add your workplace pension, SIPP, or defined benefit scheme to see your total retirement wealth.
            </p>
            <Button onClick={openAdd}><Plus className="mr-2 h-4 w-4" />Add Your First Pension</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data?.accounts.map(account => {
            const userAge = 30; // TODO: add DOB to profile
            const retAge = account.retirementAge || 67;
            const yearsToRetire = Math.max(retAge - userAge, 0);
            const annualContrib = 0; // Without income, we can't calculate this precisely
            const projected = projectPension(Number(account.currentValue), annualContrib, yearsToRetire);
            const totalContrib = (Number(account.employerContributionPct || 0) + Number(account.employeeContributionPct || 0));

            return (
              <Card key={account.id}>
                <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                  <div>
                    <CardTitle className="text-base">{account.providerName}</CardTitle>
                    <Badge variant="secondary" className="text-xs mt-1">{account.pensionType}</Badge>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => openEdit(account)}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => deleteMutation.mutate(account.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <p className="text-2xl font-bold">{formatCurrency(account.currentValue)}</p>
                    <p className="text-xs text-muted-foreground">Current pot value</p>
                  </div>
                  {(account.employerContributionPct || account.employeeContributionPct) && (
                    <div className="flex gap-3 text-sm">
                      {account.employerContributionPct && (
                        <div className="flex-1 p-2 rounded bg-blue-50 dark:bg-blue-950 text-center">
                          <p className="font-semibold text-blue-700 dark:text-blue-300">{account.employerContributionPct}%</p>
                          <p className="text-xs text-muted-foreground">Employer</p>
                        </div>
                      )}
                      {account.employeeContributionPct && (
                        <div className="flex-1 p-2 rounded bg-green-50 dark:bg-green-950 text-center">
                          <p className="font-semibold text-green-700 dark:text-green-300">{account.employeeContributionPct}%</p>
                          <p className="text-xs text-muted-foreground">Your contribution</p>
                        </div>
                      )}
                      {totalContrib > 0 && (
                        <div className="flex-1 p-2 rounded bg-muted text-center">
                          <p className="font-semibold">{totalContrib}%</p>
                          <p className="text-xs text-muted-foreground">Total</p>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <TrendingUp className="h-3 w-3" />
                    <span>Target retirement age: {account.retirementAge || 67}</span>
                  </div>
                  <div className="p-2 rounded bg-muted/50 text-xs">
                    <p className="text-muted-foreground">Projected pot at {account.retirementAge || 67} (5% growth, no additional contributions): <span className="font-semibold text-foreground">{formatCurrency(projected)}</span></p>
                  </div>
                  {account.notes && <p className="text-xs text-muted-foreground italic">{account.notes}</p>}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription className="text-xs">
          Pension projections use a 5% annual growth assumption with no additional contributions and are for illustrative purposes only. They are not a guarantee of future returns. Pension values entered manually. This is not financial advice.
        </AlertDescription>
      </Alert>
    </div>
  );
}
