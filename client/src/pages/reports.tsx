import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, TrendingUp, TrendingDown, DollarSign, AlertCircle } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";

interface MonthlyReport {
  month: string;
  income: number;
  expenses: number;
  savings: number;
  netChange: number;
}

export default function Reports() {
  const { data, isLoading } = useQuery<MonthlyReport[]>({
    queryKey: ["/api/reports"],
  });

  const currentMonth = data?.[data.length - 1];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-4xl font-bold tracking-tight mb-2">Financial Reports</h1>
        <p className="text-muted-foreground">
          Review your monthly financial performance and trends
        </p>
      </div>

      {/* Current Month Summary */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : currentMonth ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Monthly Income
              </CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-green-100 dark:bg-green-900/20 text-green-600 dark:text-green-500">
                <TrendingUp className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="font-mono text-3xl font-bold">
                ${currentMonth.income.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {currentMonth.month}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Monthly Expenses
              </CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-500">
                <TrendingDown className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="font-mono text-3xl font-bold">
                ${currentMonth.expenses.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {currentMonth.month}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Net Savings
              </CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                <DollarSign className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="font-mono text-3xl font-bold">
                ${currentMonth.savings.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {currentMonth.month}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Net Change
              </CardTitle>
              <div className={`flex h-9 w-9 items-center justify-center rounded-md ${
                currentMonth.netChange >= 0 
                  ? "bg-primary/10 text-primary"
                  : "bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-500"
              }`}>
                {currentMonth.netChange >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
              </div>
            </CardHeader>
            <CardContent>
              <div className={`font-mono text-3xl font-bold ${
                currentMonth.netChange >= 0 ? "text-primary" : "text-red-600 dark:text-red-500"
              }`}>
                {currentMonth.netChange >= 0 ? "+" : ""}${currentMonth.netChange.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {currentMonth.month}
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Income vs Expenses */}
        <Card>
          <CardHeader>
            <CardTitle>Income vs Expenses</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-80 w-full" />
            ) : data && data.length > 0 ? (
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <Tooltip
                    formatter={(value: number) => `$${value.toLocaleString()}`}
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Bar dataKey="income" fill="hsl(var(--chart-1))" name="Income" />
                  <Bar dataKey="expenses" fill="hsl(var(--chart-5))" name="Expenses" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-80 text-muted-foreground">
                <AlertCircle className="h-12 w-12 mb-3 opacity-50" />
                <p className="text-sm">No data available</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Savings Trend */}
        <Card>
          <CardHeader>
            <CardTitle>Savings Trend</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-80 w-full" />
            ) : data && data.length > 0 ? (
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <Tooltip
                    formatter={(value: number) => [`$${value.toLocaleString()}`, "Savings"]}
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Line type="monotone" dataKey="savings" stroke="hsl(var(--primary))" strokeWidth={2} name="Savings" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-80 text-muted-foreground">
                <AlertCircle className="h-12 w-12 mb-3 opacity-50" />
                <p className="text-sm">No data available</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Monthly Breakdown Table */}
      <Card>
        <CardHeader>
          <CardTitle>Monthly Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : data && data.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b text-sm text-muted-foreground">
                    <th className="text-left p-3">Month</th>
                    <th className="text-right p-3">Income</th>
                    <th className="text-right p-3">Expenses</th>
                    <th className="text-right p-3">Savings</th>
                    <th className="text-right p-3">Net Change</th>
                  </tr>
                </thead>
                <tbody>
                  {data.slice().reverse().map((report, index) => (
                    <tr key={index} className="border-b hover-elevate">
                      <td className="p-3 font-medium">{report.month}</td>
                      <td className="p-3 text-right font-mono text-green-600 dark:text-green-500">
                        ${report.income.toLocaleString()}
                      </td>
                      <td className="p-3 text-right font-mono text-red-600 dark:text-red-500">
                        ${report.expenses.toLocaleString()}
                      </td>
                      <td className="p-3 text-right font-mono">
                        ${report.savings.toLocaleString()}
                      </td>
                      <td className={`p-3 text-right font-mono ${
                        report.netChange >= 0 
                          ? "text-primary"
                          : "text-red-600 dark:text-red-500"
                      }`}>
                        {report.netChange >= 0 ? "+" : ""}${report.netChange.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <FileText className="h-12 w-12 mb-3 opacity-50" />
              <p className="text-sm">No reports available</p>
              <p className="text-xs mt-1">Continue tracking your finances to generate reports</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
