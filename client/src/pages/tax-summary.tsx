import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { FileText, Info, AlertTriangle, ExternalLink } from "lucide-react";
import { formatCurrency, getTaxYear } from "@/lib/utils";

const formSchema = z.object({
  grossIncome: z.string().refine(v => !isNaN(Number(v)) && Number(v) >= 0, "Must be a valid annual income"),
  isScottish: z.boolean(),
  isSelfEmployed: z.boolean(),
});

type FormData = z.infer<typeof formSchema>;

type TaxSummary = {
  grossIncome: number;
  incomeTax: number;
  nationalInsurance: number;
  totalDeductions: number;
  estimatedTakeHome: number;
  effectiveRate: number;
  isScottish: boolean;
  isSelfEmployed: boolean;
  personalAllowance: number;
};

function TaxRow({ label, amount, highlight }: { label: string; amount: number; highlight?: "deduct" | "net" }) {
  return (
    <div className={`flex justify-between items-center py-2 border-b last:border-0 ${highlight === "net" ? "font-semibold text-lg" : ""}`}>
      <span className={highlight === "deduct" ? "text-red-600 dark:text-red-400" : ""}>{label}</span>
      <span className={`font-mono ${highlight === "deduct" ? "text-red-600 dark:text-red-400" : highlight === "net" ? "text-green-600 dark:text-green-400" : ""}`}>
        {highlight === "deduct" ? `- ${formatCurrency(amount)}` : formatCurrency(amount)}
      </span>
    </div>
  );
}

export default function TaxSummaryPage() {
  const { toast } = useToast();
  const currentTaxYear = getTaxYear();

  const { data, isLoading, refetch } = useQuery<TaxSummary>({
    queryKey: ["/api/tax-summary"],
    queryFn: async () => {
      const res = await fetch("/api/tax-summary", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      grossIncome: data?.grossIncome?.toString() || "0",
      isScottish: data?.isScottish || false,
      isSelfEmployed: data?.isSelfEmployed || false,
    },
    values: {
      grossIncome: data?.grossIncome?.toString() || "0",
      isScottish: data?.isScottish || false,
      isSelfEmployed: data?.isSelfEmployed || false,
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (values: FormData) => {
      const res = await apiRequest("PATCH", "/api/user/tax-profile", {
        grossIncome: Number(values.grossIncome),
        isScottish: values.isScottish,
        isSelfEmployed: values.isSelfEmployed,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tax-summary"] });
      toast({ title: "Tax profile updated" });
    },
    onError: () => toast({ title: "Failed to update tax profile", variant: "destructive" }),
  });

  const ukTaxBands = [
    { band: "Personal allowance", range: "Up to £12,570", rate: "0%", note: "" },
    { band: "Basic rate", range: "£12,571 – £50,270", rate: "20%", note: "" },
    { band: "Higher rate", range: "£50,271 – £125,140", rate: "40%", note: "" },
    { band: "Additional rate", range: "Over £125,140", rate: "45%", note: "" },
  ];

  const scotTaxBands = [
    { band: "Personal allowance", range: "Up to £12,570", rate: "0%", note: "" },
    { band: "Starter rate", range: "£12,571 – £14,732", rate: "19%", note: "" },
    { band: "Basic rate", range: "£14,733 – £25,688", rate: "20%", note: "" },
    { band: "Intermediate", range: "£25,689 – £43,662", rate: "21%", note: "" },
    { band: "Higher rate", range: "£43,663 – £75,000", rate: "42%", note: "" },
    { band: "Advanced rate", range: "£75,001 – £125,140", rate: "45%", note: "" },
    { band: "Top rate", range: "Over £125,140", rate: "48%", note: "" },
  ];

  const bands = data?.isScottish ? scotTaxBands : ukTaxBands;

  return (
    <div className="container mx-auto py-6 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">UK Tax Summary</h1>
        <p className="text-muted-foreground">Tax year {currentTaxYear} estimate — not a tax return</p>
      </div>

      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          This is an estimate only based on the information you provide. It does not account for pension contributions, Gift Aid, student loan repayments, or other reliefs. Consult an accountant for advice. <strong>This is not regulated financial or tax advice.</strong>
        </AlertDescription>
      </Alert>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Input form */}
        <Card>
          <CardHeader>
            <CardTitle>Your Tax Profile</CardTitle>
            <CardDescription>Update your income details to recalculate</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit((d) => saveMutation.mutate(d))} className="space-y-5">
                <FormField control={form.control} name="grossIncome" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Annual Gross Income (£)</FormLabel>
                    <FormControl><Input type="number" step="1" min="0" placeholder="e.g. 35000" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="isScottish" render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <FormLabel className="text-sm font-medium">Scottish taxpayer</FormLabel>
                      <p className="text-xs text-muted-foreground">Apply Scottish income tax bands</p>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )} />

                <FormField control={form.control} name="isSelfEmployed" render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <FormLabel className="text-sm font-medium">Self-employed</FormLabel>
                      <p className="text-xs text-muted-foreground">Apply Class 4 NI instead of Class 1</p>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )} />

                <Button type="submit" className="w-full" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? "Calculating..." : "Update & Recalculate"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>

        {/* Results */}
        <Card>
          <CardHeader>
            <CardTitle>Estimated Tax Breakdown</CardTitle>
            <CardDescription>{currentTaxYear} · {data?.isScottish ? "Scottish" : "England/Wales/NI"} · {data?.isSelfEmployed ? "Self-employed" : "Employed"}</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">{[1,2,3,4].map(i => <div key={i} className="h-8 bg-muted animate-pulse rounded" />)}</div>
            ) : !data || data.grossIncome === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-2 opacity-40" />
                <p className="text-sm">Enter your annual gross income to see your estimated tax breakdown.</p>
              </div>
            ) : (
              <div className="space-y-1">
                <TaxRow label="Gross income" amount={data.grossIncome} />
                <TaxRow label={`Income Tax${data.isScottish ? " (Scottish)" : ""}`} amount={data.incomeTax} highlight="deduct" />
                <TaxRow label={`National Insurance (${data.isSelfEmployed ? "Class 4" : "Class 1"})`} amount={data.nationalInsurance} highlight="deduct" />
                <div className="pt-2">
                  <TaxRow label="Estimated take-home" amount={data.estimatedTakeHome} highlight="net" />
                </div>
                <div className="pt-3 grid grid-cols-3 gap-2">
                  <div className="text-center p-2 rounded bg-muted/50">
                    <p className="text-xs text-muted-foreground">Effective rate</p>
                    <p className="text-lg font-bold">{data.effectiveRate.toFixed(1)}%</p>
                  </div>
                  <div className="text-center p-2 rounded bg-muted/50">
                    <p className="text-xs text-muted-foreground">Monthly take-home</p>
                    <p className="text-sm font-bold">{formatCurrency(data.estimatedTakeHome / 12)}</p>
                  </div>
                  <div className="text-center p-2 rounded bg-muted/50">
                    <p className="text-xs text-muted-foreground">Total deductions</p>
                    <p className="text-sm font-bold text-red-600">{formatCurrency(data.totalDeductions)}</p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tax bands reference */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{data?.isScottish ? "Scottish" : "England/Wales/NI"} Income Tax Bands 2025/26</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 font-medium text-muted-foreground">Band</th>
                  <th className="text-left py-2 font-medium text-muted-foreground">Taxable income</th>
                  <th className="text-right py-2 font-medium text-muted-foreground">Rate</th>
                </tr>
              </thead>
              <tbody>
                {bands.map(row => (
                  <tr key={row.band} className="border-b last:border-0">
                    <td className="py-2">{row.band}</td>
                    <td className="py-2 text-muted-foreground">{row.range}</td>
                    <td className="py-2 text-right font-mono font-semibold">{row.rate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground mt-3">Personal allowance reduces by £1 for every £2 of income above £100,000.</p>
        </CardContent>
      </Card>

      {/* HMRC self-assessment */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Key HMRC Deadlines</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm">
            {[
              { date: "5 April", label: "End of tax year — ISA allowance resets" },
              { date: "31 July", label: "Payment on account deadline (self-employed)" },
              { date: "31 October", label: "Paper self-assessment return deadline" },
              { date: "31 January", label: "Online return & tax payment deadline" },
            ].map(item => (
              <div key={item.date} className="flex justify-between items-center py-1.5 border-b last:border-0">
                <span className="font-medium">{item.date}</span>
                <span className="text-muted-foreground text-right">{item.label}</span>
              </div>
            ))}
          </div>
          <a href="https://www.gov.uk/self-assessment-tax-returns" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-primary mt-3 hover:underline">
            HMRC Self Assessment guidance <ExternalLink className="h-3 w-3" />
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
