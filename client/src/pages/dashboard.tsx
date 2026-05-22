import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { MetricCard } from "@/components/metric-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";
import {
  TrendingUp,
  TrendingDown,
  PoundSterling,
  Target,
  PieChart,
  AlertCircle,
  PiggyBank,
  Briefcase,
  Lightbulb,
  AlertTriangle,
  FileText,
  Receipt,
  ChevronRight,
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

interface Insight {
  id: string;
  type: string;
  title: string;
  description: string;
  severity: "info" | "warning";
  actionUrl?: string;
  actionLabel?: string;
}

interface InsightsData {
  insights: Insight[];
}

const INSIGHT_ICONS: Record<string, React.ElementType> = {
  isa: PiggyBank,
  pension: Briefcase,
  savings: PoundSterling,
  bills: Receipt,
  debt: AlertTriangle,
};

function InsightCard({ insight }: { insight: Insight }) {
  const Icon = INSIGHT_ICONS[insight.type] ?? Lightbulb;
  const isWarning = insight.severity === "warning";

  return (
    <div className={`flex items-start gap-4 p-4 rounded-lg border ${
      isWarning
        ? "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30"
        : "border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/30"
    }`}>
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
        isWarning
          ? "bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300"
          : "bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300"
      }`}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-semibold ${
          isWarning ? "text-amber-900 dark:text-amber-200" : "text-blue-900 dark:text-blue-200"
        }`}>{insight.title}</p>
        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{insight.description}</p>
        {insight.actionUrl && insight.actionLabel && (
          <Link href={insight.actionUrl}>
            <Button
              variant="ghost"
              size="sm"
              className={`h-auto px-0 py-0 mt-1 text-xs font-medium hover:bg-transparent ${
                isWarning ? "text-amber-700 dark:text-amber-300" : "text-blue-700 dark:text-blue-300"
              }`}
            >
              {insight.actionLabel} <ChevronRight className="h-3 w-3 ml-0.5" />
            </Button>
          </Link>
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ["/api/dashboard"],
  });

  const { data: insightsData, isLoading: insightsLoading } = useQuery<InsightsData>({
    queryKey: ["/api/dashboard/insights"],
  });

  const CHART_COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];
  const insights = insightsData?.insights ?? [];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-4xl font-bold tracking-tight mb-2">Financial Overview</h1>
        <p className="text-muted-foreground">Track your financial health at a glance</p>
      </div>

      {/* UK Insight Cards */}
      {(insightsLoading || insights.length > 0) && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Lightbulb className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">UK Finance Insights</h2>
          </div>
          {insightsLoading ? (
            <div className="grid gap-3 md:grid-cols-2">
              {[1, 2].map(i => <Skeleton key={i} className="h-24 w-full rounded-lg" />)}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {insights.map(insight => (
                <InsightCard key={insight.id} insight={insight} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="Monthly Income"
          value={formatCurrency(data?.totalIncome ?? 0)}
          subtitle="This month"
          icon={TrendingUp}
          isLoading={isLoading}
          testId="card-total-income"
        />
        <MetricCard
          title="Monthly Expenses"
          value={formatCurrency(data?.totalExpenses ?? 0)}
          subtitle="This month"
          icon={TrendingDown}
          isLoading={isLoading}
          testId="card-total-expenses"
        />
        <MetricCard
          title="Net Worth"
          value={formatCurrency(data?.netWorth ?? 0)}
          subtitle="Assets minus liabilities"
          icon={PoundSterling}
          isLoading={isLoading}
          testId="card-net-worth"
        />
        <MetricCard
          title="Active Goals"
          value={data?.activeGoalsCount?.toString() ?? "0"}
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
                  <Tooltip formatter={(value: number) => formatCurrency(value)} />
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
                    formatter={(value: number) => [formatCurrency(value), "Net Worth"]}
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
                        {new Date(transaction.date).toLocaleDateString("en-GB")}
                      </p>
                    </div>
                  </div>
                  <div className={`font-mono text-lg font-semibold ${
                    transaction.type === "income" ? "text-green-600 dark:text-green-500" : "text-red-600 dark:text-red-500"
                  }`}>
                    {transaction.type === "income" ? "+" : "-"}{formatCurrency(Math.abs(transaction.amount))}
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
