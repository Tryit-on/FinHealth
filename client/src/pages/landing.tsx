import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Link } from "wouter";
import {
  TrendingUp,
  PiggyBank,
  Target,
  CreditCard,
  Shield,
  Sparkles,
  BarChart3,
  Building2,
  CheckCircle2,
  Lock,
  FileText,
  Briefcase,
} from "lucide-react";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().email("Please enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type LoginData = z.infer<typeof loginSchema>;
type RegisterData = z.infer<typeof registerSchema>;

const supportedBanks = [
  "Barclays", "HSBC", "Lloyds", "NatWest", "Monzo",
  "Starling", "Nationwide", "Santander", "Halifax", "First Direct",
];

const features = [
  {
    icon: Building2,
    title: "Open Banking Sync",
    description: "Connect every major UK bank via FCA-regulated Open Banking. Transactions and balances sync automatically — we never see your login credentials.",
  },
  {
    icon: PiggyBank,
    title: "ISA Tracker",
    description: "Track your Cash ISA, Stocks & Shares ISA, and Lifetime ISA across providers. See exactly how much of your £20,000 annual allowance remains before 5 April.",
  },
  {
    icon: Briefcase,
    title: "Pension Dashboard",
    description: "Finally see all your pensions in one place — workplace, SIPP, and defined benefit. Track contributions, employer top-ups, and projected pot value.",
  },
  {
    icon: FileText,
    title: "UK Tax Summary",
    description: "Estimate your Income Tax and National Insurance using current HMRC bands, including Scottish rate bands. Get HMRC self-assessment deadline reminders.",
  },
  {
    icon: Sparkles,
    title: "UK AI Advisor",
    description: "Get financial guidance that actually understands the UK — ISA allowances, Help to Save, pension auto-enrolment, and StepChange for debt. Not US advice repackaged.",
  },
  {
    icon: Shield,
    title: "Private & Secure",
    description: "Bank tokens encrypted with AES-256. Data never sold. Right to erasure respected. UK GDPR compliant. Delete everything at any time.",
  },
];

const trustSignals = [
  "Open Banking powered by TrueLayer — FCA regulated",
  "We never store your banking credentials",
  "AES-256 encrypted token storage",
  "UK GDPR compliant — delete your data any time",
];

const comparisonRows = [
  { feature: "Knows what a LISA is", us: true, ynab: false, monarch: false },
  { feature: "UK Open Banking", us: true, ynab: false, monarch: false },
  { feature: "ISA allowance tracker", us: true, ynab: false, monarch: false },
  { feature: "UK pension dashboard", us: true, ynab: false, monarch: false },
  { feature: "HMRC deadlines", us: true, ynab: false, monarch: false },
  { feature: "Scottish tax bands", us: true, ynab: false, monarch: false },
  { feature: "Priced in £", us: true, ynab: false, monarch: false },
];

export default function Landing() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [defaultTab, setDefaultTab] = useState<"login" | "register">("login");
  const { toast } = useToast();

  const loginForm = useForm<LoginData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const registerForm = useForm<RegisterData>({
    resolver: zodResolver(registerSchema),
    defaultValues: { firstName: "", lastName: "", email: "", password: "" },
  });

  const loginMutation = useMutation({
    mutationFn: async (data: LoginData) => {
      await apiRequest("POST", "/api/auth/login", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      setDialogOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: "Login failed", description: error.message || "Invalid email or password", variant: "destructive" });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (data: RegisterData) => {
      await apiRequest("POST", "/api/auth/register", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      setDialogOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: "Registration failed", description: error.message || "Could not create account", variant: "destructive" });
    },
  });

  function openLogin() { setDefaultTab("login"); setDialogOpen(true); }
  function openRegister() { setDefaultTab("register"); setDialogOpen(true); }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b sticky top-0 z-50 bg-background">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <span className="text-xl font-bold">FinHealth UK</span>
              <Badge variant="secondary" className="ml-2 text-xs">Beta</Badge>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" onClick={openLogin} data-testid="button-login">Log In</Button>
            <Button onClick={openRegister} data-testid="button-get-started-header">Get Started Free</Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-background" />
        <div className="relative container mx-auto px-4 py-20 md:py-28">
          <div className="max-w-4xl mx-auto text-center">
            <Badge variant="outline" className="mb-4 text-sm px-3 py-1">
              Finally — a personal finance app that knows what a LISA is
            </Badge>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-6">
              The personal finance dashboard{" "}
              <span className="text-primary">built for how the UK actually works</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
              Connect every major UK bank via Open Banking. Track ISAs, pensions, tax year spending, and HMRC deadlines — all in one place. No US tax advice. No dollar signs.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button size="lg" onClick={openRegister} data-testid="button-get-started" className="text-base px-8 py-6 h-auto">
                Get Started — it's free
              </Button>
              <Button size="lg" variant="outline" onClick={openLogin} className="text-base px-8 py-6 h-auto">
                Log in
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mt-4">No credit card required</p>
          </div>
        </div>
      </section>

      {/* Supported Banks */}
      <section className="border-y bg-muted/30">
        <div className="container mx-auto px-4 py-8">
          <p className="text-center text-sm text-muted-foreground mb-6 font-medium uppercase tracking-wider">
            Connects with all major UK banks
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {supportedBanks.map(bank => (
              <Badge key={bank} variant="secondary" className="text-sm px-3 py-1">
                {bank}
              </Badge>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold mb-4">Built specifically for UK finances</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            American budgeting apps don't know what a SIPP is. We do.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {features.map((feature) => (
            <Card key={feature.title} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4">
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                <p className="text-sm text-muted-foreground">{feature.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Comparison Table */}
      <section className="container mx-auto px-4 py-16">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-10">Why not just use YNAB?</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 font-medium text-muted-foreground">Feature</th>
                  <th className="text-center py-3 font-semibold text-primary">FinHealth UK</th>
                  <th className="text-center py-3 font-medium text-muted-foreground">YNAB</th>
                  <th className="text-center py-3 font-medium text-muted-foreground">Monarch</th>
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row) => (
                  <tr key={row.feature} className="border-b last:border-0">
                    <td className="py-3 text-muted-foreground">{row.feature}</td>
                    <td className="text-center py-3">
                      {row.us ? <CheckCircle2 className="h-5 w-5 text-green-500 mx-auto" /> : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="text-center py-3">
                      {row.ynab ? <CheckCircle2 className="h-5 w-5 text-green-500 mx-auto" /> : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="text-center py-3">
                      {row.monarch ? <CheckCircle2 className="h-5 w-5 text-green-500 mx-auto" /> : <span className="text-muted-foreground">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Trust Signals */}
      <section className="bg-muted/30 py-12">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl font-bold text-center mb-8">Your security is not a feature — it's the foundation</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {trustSignals.map((signal) => (
                <div key={signal} className="flex items-center gap-3">
                  <Lock className="h-5 w-5 text-primary flex-shrink-0" />
                  <span className="text-sm">{signal}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="container mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold mb-4">Simple, honest pricing</h2>
          <p className="text-muted-foreground">Less than a coffee. No hidden fees.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto">
          <Card>
            <CardContent className="p-8">
              <h3 className="text-xl font-bold mb-2">Free</h3>
              <p className="text-3xl font-bold mb-1">£0<span className="text-base font-normal text-muted-foreground">/month</span></p>
              <p className="text-sm text-muted-foreground mb-6">Forever free</p>
              <ul className="space-y-2 text-sm mb-6">
                {["Up to 3 bank connections", "90-day transaction history", "Budgeting & expense tracking", "ISA allowance tracker"].map(f => (
                  <li key={f} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />{f}</li>
                ))}
              </ul>
              <Button variant="outline" className="w-full" onClick={openRegister}>Get Started Free</Button>
            </CardContent>
          </Card>
          <Card className="border-primary">
            <CardContent className="p-8">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xl font-bold">Plus</h3>
                <Badge>Most popular</Badge>
              </div>
              <p className="text-3xl font-bold mb-1">£4.99<span className="text-base font-normal text-muted-foreground">/month</span></p>
              <p className="text-sm text-muted-foreground mb-6">or £39/year (save 35%)</p>
              <ul className="space-y-2 text-sm mb-6">
                {["Unlimited bank connections", "Full transaction history", "Pension dashboard", "UK Tax Summary", "AI Advisor", "HMRC deadline reminders", "Data export (GDPR)"].map(f => (
                  <li key={f} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />{f}</li>
                ))}
              </ul>
              <Button className="w-full" onClick={openRegister}>Start Free Trial</Button>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-muted/30 py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-center mb-8">Frequently asked questions</h2>
            <div className="space-y-6">
              {[
                { q: "Is my data safe?", a: "Yes. We use TrueLayer — an FCA-authorised Open Banking provider — to connect to your bank. We never see or store your banking credentials. Your access tokens are encrypted with AES-256." },
                { q: "Which UK banks are supported?", a: "Barclays, HSBC, Lloyds, NatWest, Monzo, Starling, Nationwide, Santander, Halifax, First Direct, TSB, Metro Bank, Co-operative Bank, Virgin Money, and more via TrueLayer." },
                { q: "Is this financial advice?", a: "No. FinHealth UK is not FCA-authorised to give regulated financial advice. Our AI Advisor provides general financial information only. For regulated advice, visit unbiased.co.uk." },
                { q: "How is this different from my bank's app?", a: "Your bank's app only shows that bank. FinHealth UK aggregates all your accounts, tracks ISAs and pensions separately, calculates your UK tax position, and gives you a complete picture of your financial health." },
              ].map(({ q, a }) => (
                <div key={q} className="border-b pb-6 last:border-0">
                  <h3 className="font-semibold mb-2">{q}</h3>
                  <p className="text-sm text-muted-foreground">{a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-4 py-16">
        <Card className="bg-primary text-primary-foreground">
          <CardContent className="p-8 md:p-12 text-center">
            <h2 className="text-3xl font-bold mb-4">Ready to take control of your UK finances?</h2>
            <p className="text-primary-foreground/90 mb-6 max-w-2xl mx-auto">
              Join thousands of UK users who finally have a dashboard that understands the tax year, ISA allowances, and how British money actually works.
            </p>
            <Button size="lg" variant="secondary" onClick={openRegister} data-testid="button-cta-register" className="text-base px-8 py-6 h-auto">
              Start for Free — no card needed
            </Button>
          </CardContent>
        </Card>
      </section>

      {/* Footer */}
      <footer className="border-t py-10">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <TrendingUp className="h-4 w-4" />
              <span>© 2026 FinHealth UK. All rights reserved.</span>
            </div>
            <div className="text-xs text-muted-foreground text-center max-w-md">
              FinHealth UK is not FCA-authorised. Nothing on this site constitutes regulated financial advice. For regulated advice, visit <strong>unbiased.co.uk</strong>.
            </div>
            <div className="flex gap-6 text-sm text-muted-foreground">
              <a href="#" className="hover:text-foreground transition-colors">Privacy Policy</a>
              <a href="#" className="hover:text-foreground transition-colors">Terms</a>
              <a href="#" className="hover:text-foreground transition-colors">Contact</a>
            </div>
          </div>
        </div>
      </footer>

      {/* Auth Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              FinHealth UK
            </DialogTitle>
          </DialogHeader>
          <Tabs defaultValue={defaultTab} key={defaultTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Log In</TabsTrigger>
              <TabsTrigger value="register">Sign Up</TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="mt-4">
              <Form {...loginForm}>
                <form onSubmit={loginForm.handleSubmit((d) => loginMutation.mutate(d))} className="space-y-4">
                  <FormField control={loginForm.control} name="email" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl><Input type="email" placeholder="you@example.com" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={loginForm.control} name="password" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl><Input type="password" placeholder="••••••••" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
                    {loginMutation.isPending ? "Logging in..." : "Log In"}
                  </Button>
                  <div className="text-center">
                    <Link href="/forgot-password">
                      <span
                        className="text-xs text-muted-foreground underline-offset-4 hover:underline cursor-pointer"
                        onClick={() => setDialogOpen(false)}
                      >
                        Forgot your password?
                      </span>
                    </Link>
                  </div>
                </form>
              </Form>
            </TabsContent>

            <TabsContent value="register" className="mt-4">
              <Form {...registerForm}>
                <form onSubmit={registerForm.handleSubmit((d) => registerMutation.mutate(d))} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <FormField control={registerForm.control} name="firstName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>First name</FormLabel>
                        <FormControl><Input placeholder="Jane" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={registerForm.control} name="lastName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last name</FormLabel>
                        <FormControl><Input placeholder="Smith" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                  <FormField control={registerForm.control} name="email" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl><Input type="email" placeholder="you@example.com" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={registerForm.control} name="password" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl><Input type="password" placeholder="Min. 8 characters" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <Button type="submit" className="w-full" disabled={registerMutation.isPending}>
                    {registerMutation.isPending ? "Creating account..." : "Create Account"}
                  </Button>
                </form>
              </Form>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
}
