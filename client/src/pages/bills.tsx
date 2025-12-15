import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2, CalendarDays, Check, Clock, AlertTriangle, CreditCard, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { Bill } from "@shared/schema";
import { billFrequencies, billCategories } from "@shared/schema";
import { format, differenceInDays, isBefore, isToday, addDays } from "date-fns";

const billSchema = z.object({
  name: z.string().min(1, "Name is required"),
  amount: z.string().min(1, "Amount is required").refine((val) => !isNaN(Number(val)) && Number(val) > 0, "Must be a positive number"),
  dueDate: z.string().min(1, "Due date is required"),
  frequency: z.string().min(1, "Frequency is required"),
  category: z.string().min(1, "Category is required"),
  isAutoPay: z.boolean().default(false),
  notes: z.string().optional(),
});

type BillFormData = z.infer<typeof billSchema>;

function getBillStatus(dueDate: Date, lastPaidDate: Date | null, isAutoPay: boolean) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  
  const daysUntilDue = differenceInDays(due, today);

  if (daysUntilDue < 0) {
    return { status: "overdue", label: "Overdue", variant: "destructive" as const };
  }
  if (daysUntilDue === 0) {
    return { status: "due_today", label: "Due Today", variant: "default" as const };
  }
  if (daysUntilDue <= 3) {
    return { status: "due_soon", label: `Due in ${daysUntilDue}d`, variant: "secondary" as const };
  }
  if (daysUntilDue <= 7) {
    return { status: "upcoming", label: `Due in ${daysUntilDue}d`, variant: "outline" as const };
  }
  return { status: "scheduled", label: format(due, "MMM d"), variant: "outline" as const };
}

function formatCurrency(amount: string | number): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(num);
}

export default function Bills() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { toast } = useToast();

  const { data: bills, isLoading } = useQuery<Bill[]>({
    queryKey: ["/api/bills"],
  });

  const form = useForm<BillFormData>({
    resolver: zodResolver(billSchema),
    defaultValues: {
      name: "",
      amount: "",
      dueDate: "",
      frequency: "",
      category: "",
      isAutoPay: false,
      notes: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: BillFormData) => {
      await apiRequest("POST", "/api/bills", {
        ...data,
        amount: data.amount,
        dueDate: data.dueDate,
        notes: data.notes || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills/upcoming"] });
      setIsDialogOpen(false);
      form.reset();
      toast({
        title: "Bill added",
        description: "Your bill has been added successfully.",
      });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to add bill. Please try again.",
        variant: "destructive",
      });
    },
  });

  const payMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("POST", `/api/bills/${id}/pay`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills/upcoming"] });
      toast({
        title: "Bill marked as paid",
        description: "The bill has been marked as paid and the next due date has been updated.",
      });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to mark bill as paid. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/bills/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills/upcoming"] });
      toast({
        title: "Bill deleted",
        description: "The bill has been removed.",
      });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to delete bill. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: BillFormData) => {
    createMutation.mutate(data);
  };

  const totalMonthlyBills = bills?.reduce((sum, bill) => {
    const amount = Number(bill.amount);
    switch (bill.frequency) {
      case "weekly": return sum + amount * 4;
      case "bi-weekly": return sum + amount * 2;
      case "monthly": return sum + amount;
      case "quarterly": return sum + amount / 3;
      case "semi-annually": return sum + amount / 6;
      case "annually": return sum + amount / 12;
      default: return sum;
    }
  }, 0) || 0;

  const upcomingBills = bills?.filter(bill => {
    const daysUntil = differenceInDays(new Date(bill.dueDate), new Date());
    return daysUntil >= 0 && daysUntil <= 7;
  }) || [];

  const overdueBills = bills?.filter(bill => {
    return differenceInDays(new Date(bill.dueDate), new Date()) < 0;
  }) || [];

  return (
    <div className="container mx-auto py-6 space-y-6 max-w-6xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Bills</h1>
          <p className="text-muted-foreground">
            Manage your recurring bills and payment reminders
          </p>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-bill">
              <Plus className="mr-2 h-4 w-4" />
              Add Bill
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Add New Bill</DialogTitle>
              <DialogDescription>
                Add a recurring bill to track your payment schedule.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bill Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Electricity" {...field} data-testid="input-bill-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="amount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Amount</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" placeholder="0.00" {...field} data-testid="input-bill-amount" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="frequency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Frequency</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-bill-frequency">
                              <SelectValue placeholder="Select frequency" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {billFrequencies.map((freq) => (
                              <SelectItem key={freq} value={freq}>
                                {freq.charAt(0).toUpperCase() + freq.slice(1).replace("-", " ")}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="dueDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Next Due Date</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} data-testid="input-bill-due-date" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Category</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-bill-category">
                              <SelectValue placeholder="Select category" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {billCategories.map((cat) => (
                              <SelectItem key={cat} value={cat}>
                                {cat}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="isAutoPay"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-3">
                      <div className="space-y-0.5">
                        <FormLabel>Auto-Pay Enabled</FormLabel>
                        <p className="text-sm text-muted-foreground">
                          This bill is automatically paid
                        </p>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="switch-bill-autopay"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="Additional notes" {...field} data-testid="input-bill-notes" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={createMutation.isPending} data-testid="button-submit-bill">
                  {createMutation.isPending ? "Adding..." : "Add Bill"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Monthly Bills Total</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono" data-testid="text-monthly-total">
              {formatCurrency(totalMonthlyBills)}
            </div>
            <p className="text-xs text-muted-foreground">
              Estimated monthly bill expenses
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Due This Week</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-upcoming-count">
              {upcomingBills.length}
            </div>
            <p className="text-xs text-muted-foreground">
              Bills due in the next 7 days
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive" data-testid="text-overdue-count">
              {overdueBills.length}
            </div>
            <p className="text-xs text-muted-foreground">
              Bills past their due date
            </p>
          </CardContent>
        </Card>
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
      ) : !bills || bills.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CalendarDays className="h-16 w-16 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No bills tracked yet</h3>
            <p className="text-muted-foreground text-center mb-4">
              Add your recurring bills to stay on top of payments.
            </p>
            <Button onClick={() => setIsDialogOpen(true)} data-testid="button-add-first-bill">
              <Plus className="mr-2 h-4 w-4" />
              Add Your First Bill
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {bills.map((bill) => {
            const statusInfo = getBillStatus(new Date(bill.dueDate), bill.lastPaidDate ? new Date(bill.lastPaidDate) : null, bill.isAutoPay);
            return (
              <Card key={bill.id} data-testid={`card-bill-${bill.id}`}>
                <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0 pb-2">
                  <div>
                    <CardTitle className="text-base">{bill.name}</CardTitle>
                    <CardDescription className="flex items-center gap-2 mt-1">
                      <span>{bill.category}</span>
                      <span>-</span>
                      <span className="capitalize">{bill.frequency.replace("-", " ")}</span>
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    {bill.isAutoPay && (
                      <Badge variant="secondary" className="text-xs">
                        <RefreshCw className="mr-1 h-3 w-3" />
                        Auto
                      </Badge>
                    )}
                    <Badge variant={statusInfo.variant}>
                      {statusInfo.label}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-bold font-mono" data-testid={`text-bill-amount-${bill.id}`}>
                      {formatCurrency(bill.amount)}
                    </span>
                    <span className="text-sm text-muted-foreground flex items-center gap-1">
                      <CalendarDays className="h-4 w-4" />
                      {format(new Date(bill.dueDate), "MMM d, yyyy")}
                    </span>
                  </div>
                  
                  {bill.lastPaidDate && (
                    <p className="text-xs text-muted-foreground">
                      Last paid: {format(new Date(bill.lastPaidDate), "MMM d, yyyy")}
                    </p>
                  )}

                  {bill.notes && (
                    <p className="text-sm text-muted-foreground">{bill.notes}</p>
                  )}

                  <div className="flex gap-2">
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => payMutation.mutate(bill.id)}
                      disabled={payMutation.isPending}
                      className="flex-1"
                      data-testid={`button-pay-${bill.id}`}
                    >
                      <Check className="mr-2 h-3 w-3" />
                      Mark Paid
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => deleteMutation.mutate(bill.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-${bill.id}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
