import { useQuery } from "@tanstack/react-query";
import { MetricCard } from "@/components/metric-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Target,
  PieChart,
  AlertCircle,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RePieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";

interface DashboardData {
  totalIncome: number;
  totalExpenses: number;
  netWorth: number;
  activeGoalsCount: number;
  monthlyExpensesByCategory: { category: string; amount: number }[];
  recentTransactions: { id: string; description: string; amount: number; date: string; type: "income" | "expense" }[];
  netWorthHistory: { month: string; netWorth: number }[];
}

export default function Dashboard() {
  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ["/api/dashboard"],
  });

  const CHART_COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-4xl font-bold tracking-tight mb-2">Financial Overview</h1>
        <p className="text-muted-foreground">
          Track your financial health at a glance
        </p>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="Total Income"
          value={data?.totalIncome ? `$${data.totalIncome.toLocaleString()}` : "$0"}
          subtitle="Monthly"
          icon={TrendingUp}
          isLoading={isLoading}
          testId="card-total-income"
        />
        <MetricCard
          title="Total Expenses"
          value={data?.totalExpenses ? `$${data.totalExpenses.toLocaleString()}` : "$0"}
          subtitle="Monthly"
          icon={TrendingDown}
          isLoading={isLoading}
          testId="card-total-expenses"
        />
        <MetricCard
          title="Net Worth"
          value={data?.netWorth ? `$${data.netWorth.toLocaleString()}` : "$0"}
          subtitle="Assets - Liabilities"
          icon={DollarSign}
          isLoading={isLoading}
          testId="card-net-worth"
        />
        <MetricCard
          title="Active Goals"
          value={data?.activeGoalsCount?.toString() || "0"}
          subtitle="In progress"
          icon={Target}
          isLoading={isLoading}
          testId="card-active-goals"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Expense Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PieChart className="h-5 w-5 text-primary" />
              Expense Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : data?.monthlyExpensesByCategory && data.monthlyExpensesByCategory.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <RePieChart>
                  <Pie
                    data={data.monthlyExpensesByCategory}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label={({ category, percent }) => `${category} ${(percent * 100).toFixed(0)}%`}
                  >
                    {data.monthlyExpensesByCategory.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                </RePieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                <AlertCircle className="h-12 w-12 mb-3 opacity-50" />
                <p className="text-sm">No expense data yet</p>
                <p className="text-xs mt-1">Start tracking your expenses to see insights</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Net Worth Trend */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Net Worth Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : data?.netWorthHistory && data.netWorthHistory.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={data.netWorthHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <Tooltip 
                    formatter={(value: number) => [`$${value.toLocaleString()}`, "Net Worth"]}
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Line type="monotone" dataKey="netWorth" stroke="hsl(var(--primary))" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                <AlertCircle className="h-12 w-12 mb-3 opacity-50" />
                <p className="text-sm">No historical data yet</p>
                <p className="text-xs mt-1">Continue using the app to see trends</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : data?.recentTransactions && data.recentTransactions.length > 0 ? (
            <div className="space-y-3">
              {data.recentTransactions.map((transaction) => (
                <div
                  key={transaction.id}
                  className="flex items-center justify-between p-4 rounded-lg border hover-elevate"
                  data-testid={`transaction-${transaction.id}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                      transaction.type === "income" 
                        ? "bg-green-100 dark:bg-green-900/20 text-green-600 dark:text-green-500"
                        : "bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-500"
                    }`}>
                      {transaction.type === "income" ? (
                        <TrendingUp className="h-5 w-5" />
                      ) : (
                        <TrendingDown className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium">{transaction.description}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(transaction.date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className={`font-mono text-lg font-semibold ${
                    transaction.type === "income" ? "text-green-600 dark:text-green-500" : "text-red-600 dark:text-red-500"
                  }`}>
                    {transaction.type === "income" ? "+" : "-"}${Math.abs(transaction.amount).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <AlertCircle className="h-12 w-12 mb-3 opacity-50" />
              <p className="text-sm">No transactions yet</p>
              <p className="text-xs mt-1">Add income or expenses to see them here</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
