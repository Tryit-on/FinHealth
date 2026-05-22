import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Send, Sparkles, Crown, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { AiConversation } from "@shared/schema";

function UpgradeGate() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-6 py-12">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 mb-4">
        <Lock className="h-8 w-8 text-primary" />
      </div>
      <h2 className="text-xl font-bold mb-2">AI Advisor is a Plus feature</h2>
      <p className="text-muted-foreground text-sm max-w-sm mb-6">
        Upgrade to FinHealth UK Plus to get personalised financial advice powered by AI — aware of UK tax rules, ISA allowances, and HMRC deadlines.
      </p>
      <div className="space-y-2 text-sm text-muted-foreground mb-8">
        {[
          "UK-specific tax and ISA guidance",
          "Pension and retirement planning",
          "Debt reduction strategies",
          "Budget optimisation tips",
        ].map(f => (
          <div key={f} className="flex items-center gap-2 justify-center">
            <Crown className="h-3.5 w-3.5 text-primary shrink-0" />
            <span>{f}</span>
          </div>
        ))}
      </div>
      <Link href="/subscription">
        <Button size="lg" className="gap-2">
          <Crown className="h-4 w-4" />
          Upgrade to Plus — £4.99/month
        </Button>
      </Link>
      <p className="text-xs text-muted-foreground mt-3">Cancel anytime. No long-term commitment.</p>
    </div>
  );
}

export default function Advisor() {
  const [message, setMessage] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  const isPlus = user?.subscriptionStatus === "active" || user?.subscriptionStatus === "trialing";

  const { data: conversations, isLoading } = useQuery<AiConversation[]>({
    queryKey: ["/api/advisor"],
    enabled: isPlus,
  });

  const sendMutation = useMutation({
    mutationFn: async (message: string) => {
      return await apiRequest("POST", "/api/advisor", { message });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/advisor"] });
      setMessage("");
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => { window.location.href = "/"; }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSend = () => {
    if (message.trim()) sendMutation.mutate(message.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [conversations, sendMutation.isPending]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-bold tracking-tight mb-2 flex items-center gap-3">
          <Sparkles className="h-10 w-10 text-primary" />
          AI Financial Advisor
          {isPlus && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
              <Crown className="h-3 w-3" />Plus
            </span>
          )}
        </h1>
        <p className="text-muted-foreground">
          Get personalised financial advice based on your spending habits and goals
        </p>
      </div>

      <Card className="flex flex-col" style={{ height: "calc(100vh - 280px)" }}>
        <CardHeader className="border-b">
          <CardTitle className="text-lg">Financial Advice Chat</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 p-0 flex flex-col overflow-hidden">
          {!isPlus ? (
            <UpgradeGate />
          ) : (
            <>
              <ScrollArea className="flex-1 p-6" ref={scrollRef}>
                {isLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full" />)}
                  </div>
                ) : conversations && conversations.length > 0 ? (
                  <div className="space-y-6">
                    {conversations.map((conv) => (
                      <div key={conv.id} className="space-y-4">
                        <div className="flex justify-end">
                          <div className="max-w-[80%] rounded-lg bg-primary text-primary-foreground p-4">
                            <p className="text-sm">{conv.message}</p>
                          </div>
                        </div>
                        <div className="flex justify-start">
                          <div className="max-w-[80%] rounded-lg bg-muted p-4">
                            <div className="flex items-start gap-3">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <Sparkles className="h-4 w-4" />
                              </div>
                              <div className="flex-1 space-y-2">
                                <p className="text-sm font-medium">AI Advisor</p>
                                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{conv.response}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                    {sendMutation.isPending && (
                      <div className="flex justify-start">
                        <div className="max-w-[80%] rounded-lg bg-muted p-4">
                          <div className="flex items-start gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                              <Sparkles className="h-4 w-4 animate-pulse" />
                            </div>
                            <div className="flex-1">
                              <p className="text-sm font-medium mb-2">AI Advisor</p>
                              <div className="flex gap-1">
                                <div className="h-2 w-2 rounded-full bg-primary/50 animate-bounce" style={{ animationDelay: "0ms" }} />
                                <div className="h-2 w-2 rounded-full bg-primary/50 animate-bounce" style={{ animationDelay: "150ms" }} />
                                <div className="h-2 w-2 rounded-full bg-primary/50 animate-bounce" style={{ animationDelay: "300ms" }} />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                    <Sparkles className="h-16 w-16 mb-4 opacity-50" />
                    <p className="text-lg font-medium mb-2">Start a conversation</p>
                    <p className="text-sm text-center max-w-md">
                      Ask me anything about UK tax, ISAs, pensions, budgeting, or managing your finances.
                    </p>
                    <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-3 w-full max-w-2xl">
                      {[
                        { label: "ISA Strategy", desc: "Make the most of your £20k allowance", msg: "How should I use my ISA allowance this tax year?" },
                        { label: "Debt vs Savings", desc: "Learn the best approach", msg: "What should I prioritise: saving or paying off debt?" },
                        { label: "Emergency Fund", desc: "Calculate your target amount", msg: "How much should I save for an emergency fund in the UK?" },
                        { label: "Pension Planning", desc: "Retirement readiness check", msg: "Am I saving enough into my pension?" },
                      ].map(s => (
                        <Button
                          key={s.label}
                          variant="outline"
                          className="h-auto p-4 text-left justify-start"
                          onClick={() => setMessage(s.msg)}
                        >
                          <div>
                            <p className="font-medium text-sm">{s.label}</p>
                            <p className="text-xs text-muted-foreground">{s.desc}</p>
                          </div>
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </ScrollArea>

              <div className="border-t p-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="Ask me anything about your finances..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={sendMutation.isPending}
                    data-testid="input-advisor-message"
                    className="flex-1"
                  />
                  <Button
                    onClick={handleSend}
                    disabled={sendMutation.isPending || !message.trim()}
                    data-testid="button-send-message"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Press Enter to send · Shift+Enter for new line
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
