import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  TrendingUp,
  PieChart,
  Target,
  CreditCard,
  Shield,
  Sparkles,
  BarChart3,
  DollarSign,
} from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-background" />
        <div className="relative">
          <header className="border-b">
            <div className="container mx-auto px-4 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <TrendingUp className="h-6 w-6" />
                </div>
                <span className="text-xl font-bold">FinHealth</span>
              </div>
              <Button 
                onClick={() => window.location.href = "/api/login"}
                data-testid="button-login"
                size="default"
              >
                Log In
              </Button>
            </div>
          </header>

          <div className="container mx-auto px-4 py-16 md:py-24">
            <div className="max-w-4xl mx-auto text-center">
              <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-6">
                Take Control of Your{" "}
                <span className="text-primary">Financial Future</span>
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
                Track spending, manage budgets, achieve goals, and get AI-powered financial advice 
                — all in one beautiful dashboard.
              </p>
              <Button 
                size="lg"
                onClick={() => window.location.href = "/api/login"}
                data-testid="button-get-started"
                className="text-base px-8 py-6 h-auto"
              >
                Get Started for Free
              </Button>
              <p className="text-sm text-muted-foreground mt-4">
                No credit card required
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="container mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold mb-4">Everything You Need to Succeed</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Powerful features designed to help you understand, manage, and grow your wealth
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          <Card className="hover-elevate">
            <CardContent className="p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4">
                <BarChart3 className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Expense Tracking</h3>
              <p className="text-sm text-muted-foreground">
                Categorize and track every expense with beautiful visualizations and insights into your spending patterns.
              </p>
            </CardContent>
          </Card>

          <Card className="hover-elevate">
            <CardContent className="p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4">
                <PieChart className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Smart Budgeting</h3>
              <p className="text-sm text-muted-foreground">
                Set monthly budgets for each category and receive alerts when you're approaching your limits.
              </p>
            </CardContent>
          </Card>

          <Card className="hover-elevate">
            <CardContent className="p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4">
                <Target className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Financial Goals</h3>
              <p className="text-sm text-muted-foreground">
                Track progress toward your savings goals with visual progress bars and milestone celebrations.
              </p>
            </CardContent>
          </Card>

          <Card className="hover-elevate">
            <CardContent className="p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4">
                <CreditCard className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Debt Management</h3>
              <p className="text-sm text-muted-foreground">
                Monitor all your debts, track payment schedules, and visualize your path to becoming debt-free.
              </p>
            </CardContent>
          </Card>

          <Card className="hover-elevate">
            <CardContent className="p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-semibold mb-2">AI Financial Advisor</h3>
              <p className="text-sm text-muted-foreground">
                Get personalized financial recommendations based on your spending habits and goals using advanced AI.
              </p>
            </CardContent>
          </Card>

          <Card className="hover-elevate">
            <CardContent className="p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4">
                <Shield className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Secure & Private</h3>
              <p className="text-sm text-muted-foreground">
                Your financial data is encrypted and secure. We never share your information with third parties.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* CTA Section */}
      <div className="container mx-auto px-4 py-16">
        <Card className="bg-primary text-primary-foreground">
          <CardContent className="p-8 md:p-12 text-center">
            <h2 className="text-3xl font-bold mb-4">Ready to Transform Your Finances?</h2>
            <p className="text-primary-foreground/90 mb-6 max-w-2xl mx-auto">
              Join thousands of users who have taken control of their financial health with FinHealth.
            </p>
            <Button 
              size="lg"
              variant="secondary"
              onClick={() => window.location.href = "/api/login"}
              data-testid="button-cta-login"
              className="text-base px-8 py-6 h-auto"
            >
              Start Your Journey Today
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Footer */}
      <footer className="border-t py-8">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <TrendingUp className="h-4 w-4" />
              <span>© 2025 FinHealth. All rights reserved.</span>
            </div>
            <div className="flex gap-6 text-sm text-muted-foreground">
              <a href="#" className="hover:text-foreground transition-colors">Privacy</a>
              <a href="#" className="hover:text-foreground transition-colors">Terms</a>
              <a href="#" className="hover:text-foreground transition-colors">Contact</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
