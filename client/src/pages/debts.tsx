import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2, AlertCircle, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { Debt } from "@shared/schema";
import { debtTypes } from "@shared/schema";

const debtSchema = z.object({
  name: z.string().min(1, "Name is required"),
  type: z.string().min(1, "Type is required"),
  originalAmount: z.string().min(1, "Original amount is required").refine((val) => !isNaN(Number(val)) && Number(val) > 0, "Must be a positive number"),
  currentBalance: z.string().min(1, "Current balance is required").refine((val) => !isNaN(Number(val)) && Number(val) >= 0, "Must be a non-negative number"),
  interestRate: z.string().optional(),
  minimumPayment: z.string().optional(),
  dueDate: z.string().optional(),
});

type DebtFormData = z.infer<typeof debtSchema>;

export default function Debts() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [updatingDebt, setUpdatingDebt] = useState<string | null>(null);
  const [updateBalance, setUpdateBalance] = useState("");
  const { toast } = useToast();

  const { data: debts, isLoading } = useQuery<Debt[]>({
    queryKey: ["/api/debts"],
  });

  const form = useForm<DebtFormData>({
    resolver: zodResolver(debtSchema),
    defaultValues: {
      name: "",
      type: "",
      originalAmount: "",
      currentBalance: "",
      interestRate: "",
      minimumPayment: "",
      dueDate: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: DebtFormData) => {
      await apiRequest("POST", "/api/debts", {
        ...data,
        originalAmount: data.originalAmount,
        currentBalance: data.currentBalance,
        interestRate: data.interestRate || null,
        minimumPayment: data.minimumPayment || null,
        dueDate: data.dueDate ? parseInt(data.dueDate) : null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/debts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      setIsDialogOpen(false);
      form.reset();
      toast({
        title: "Debt added",
        description: "Your debt has been recorded successfully.",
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
          window.location.href = "/";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to add debt. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      await apiRequest("PATCH", `/api/debts/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/debts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      setUpdatingDebt(null);
      setUpdateBalance("");
      toast({
        title: "Debt updated",
        description: "The debt has been updated.",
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
          window.location.href = "/";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to update debt.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/debts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/debts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      toast({
        title: "Debt deleted",
        description: "The debt has been removed.",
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
          window.location.href = "/";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to delete debt.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: DebtFormData) => {
    createMutation.mutate(data);
  };

  const totalDebt = debts?.reduce((sum, debt) => sum + Number(debt.currentBalance), 0) || 0;
  const activeDebts = debts?.filter(d => !d.isPaidOff) || [];
  const paidOffDebts = debts?.filter(d => d.isPaidOff) || [];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold tracking-tight mb-2">Debts</h1>
          <p className="text-muted-foreground">
            Track and manage your debt payoff journey
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-debt">
              <Plus className="h-4 w-4 mr-2" />
              Add Debt
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Debt</DialogTitle>
              <DialogDescription>
                Record a debt to track your payoff progress.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Debt Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., Chase Credit Card"
                          {...field}
                          data-testid="input-debt-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Debt Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-debt-type">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {debtTypes.map((type) => (
                            <SelectItem key={type} value={type}>
                              {type}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="originalAmount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Original Amount ($)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            {...field}
                            data-testid="input-debt-original"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="currentBalance"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Current Balance ($)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            {...field}
                            data-testid="input-debt-balance"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="interestRate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Interest Rate (%)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            {...field}
                            data-testid="input-debt-interest"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="minimumPayment"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Min. Payment ($)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            {...field}
                            data-testid="input-debt-payment"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Due Date (Day of Month)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min="1"
                          max="31"
                          placeholder="15"
                          {...field}
                          data-testid="input-debt-due"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full"
                  disabled={createMutation.isPending}
                  data-testid="button-submit-debt"
                >
                  {createMutation.isPending ? "Adding..." : "Add Debt"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Total Debt Summary */}
      <Card>
        <CardContent className="pt-6">
          <div className="text-center">
            <p className="text-sm font-medium text-muted-foreground mb-2">Total Debt</p>
            <p className="font-mono text-5xl font-bold text-destructive">
              ${totalDebt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Active Debts */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))}
        </div>
      ) : activeDebts.length > 0 ? (
        <div>
          <h2 className="text-2xl font-semibold mb-4">Active Debts</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {activeDebts.map((debt) => {
              const percentPaid = ((Number(debt.originalAmount) - Number(debt.currentBalance)) / Number(debt.originalAmount)) * 100;
              
              return (
                <Card key={debt.id} data-testid={`debt-${debt.id}`}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="text-lg">{debt.name}</CardTitle>
                        <Badge variant="secondary" className="mt-2">{debt.type}</Badge>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteMutation.mutate(debt.id)}
                        disabled={deleteMutation.isPending}
                        data-testid={`button-delete-debt-${debt.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <p className="text-sm text-muted-foreground mb-1">Current Balance</p>
                      <p className="font-mono text-2xl font-bold text-destructive">
                        ${Number(debt.currentBalance).toLocaleString()}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Original: ${Number(debt.originalAmount).toLocaleString()}
                      </p>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Paid Off</span>
                        <span className="font-medium">{percentPaid.toFixed(1)}%</span>
                      </div>
                      <Progress value={percentPaid} className="h-2" />
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-2 border-t">
                      {debt.interestRate && (
                        <div>
                          <p className="text-xs text-muted-foreground">Interest Rate</p>
                          <p className="text-sm font-medium">{Number(debt.interestRate).toFixed(2)}%</p>
                        </div>
                      )}
                      {debt.minimumPayment && (
                        <div>
                          <p className="text-xs text-muted-foreground">Min. Payment</p>
                          <p className="text-sm font-medium">${Number(debt.minimumPayment).toLocaleString()}</p>
                        </div>
                      )}
                      {debt.dueDate && (
                        <div>
                          <p className="text-xs text-muted-foreground">Due Date</p>
                          <p className="text-sm font-medium">Day {debt.dueDate}</p>
                        </div>
                      )}
                    </div>

                    {updatingDebt === debt.id ? (
                      <div className="flex gap-2 pt-2">
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="New balance"
                          value={updateBalance}
                          onChange={(e) => setUpdateBalance(e.target.value)}
                          className="flex-1"
                          data-testid={`input-update-balance-${debt.id}`}
                        />
                        <Button
                          size="sm"
                          onClick={() => {
                            if (updateBalance && !isNaN(Number(updateBalance))) {
                              updateMutation.mutate({ id: debt.id, data: { currentBalance: updateBalance } });
                            }
                          }}
                          disabled={updateMutation.isPending}
                          data-testid={`button-save-balance-${debt.id}`}
                        >
                          Save
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => { setUpdatingDebt(null); setUpdateBalance(""); }}>
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <div className="flex gap-2 pt-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => { setUpdatingDebt(debt.id); setUpdateBalance(debt.currentBalance.toString()); }}
                          data-testid={`button-update-balance-${debt.id}`}
                        >
                          Update Balance
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => updateMutation.mutate({ id: debt.id, data: { isPaidOff: true, currentBalance: "0" } })}
                          disabled={updateMutation.isPending}
                          className="text-green-600 border-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
                          data-testid={`button-mark-paid-${debt.id}`}
                        >
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Paid Off
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <AlertCircle className="h-16 w-16 mb-4 opacity-50" />
            <p className="text-lg font-medium mb-2">No debts tracked</p>
            <p className="text-sm mb-6">Add debts to track your payoff progress</p>
            <Button onClick={() => setIsDialogOpen(true)} data-testid="button-add-first-debt">
              <Plus className="h-4 w-4 mr-2" />
              Add Your First Debt
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Paid Off Debts */}
      {paidOffDebts.length > 0 && (
        <div>
          <h2 className="text-2xl font-semibold mb-4">Paid Off Debts</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paidOffDebts.map((debt) => (
              <Card key={debt.id} className="border-primary/50">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <p className="font-medium">{debt.name}</p>
                      <p className="text-sm text-muted-foreground">{debt.type}</p>
                    </div>
                    <Badge variant="default">Paid Off</Badge>
                  </div>
                  <p className="font-mono text-lg font-semibold">
                    ${Number(debt.originalAmount).toLocaleString()}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
