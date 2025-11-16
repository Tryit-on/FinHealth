import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Send, Sparkles, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { AiConversation } from "@shared/schema";

export default function Advisor() {
  const [message, setMessage] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const { data: conversations, isLoading } = useQuery<AiConversation[]>({
    queryKey: ["/api/advisor"],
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
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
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
    if (message.trim()) {
      sendMutation.mutate(message.trim());
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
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
      {/* Page Header */}
      <div>
        <h1 className="text-4xl font-bold tracking-tight mb-2 flex items-center gap-3">
          <Sparkles className="h-10 w-10 text-primary" />
          AI Financial Advisor
        </h1>
        <p className="text-muted-foreground">
          Get personalized financial advice based on your spending habits and goals
        </p>
      </div>

      {/* Chat Interface */}
      <Card className="flex flex-col" style={{ height: "calc(100vh - 280px)" }}>
        <CardHeader className="border-b">
          <CardTitle className="text-lg">Financial Advice Chat</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 p-0 flex flex-col">
          <ScrollArea className="flex-1 p-6" ref={scrollRef}>
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-24 w-full" />
                ))}
              </div>
            ) : conversations && conversations.length > 0 ? (
              <div className="space-y-6">
                {conversations.map((conv) => (
                  <div key={conv.id} className="space-y-4">
                    {/* User Message */}
                    <div className="flex justify-end">
                      <div className="max-w-[80%] rounded-lg bg-primary text-primary-foreground p-4">
                        <p className="text-sm">{conv.message}</p>
                      </div>
                    </div>
                    
                    {/* AI Response */}
                    <div className="flex justify-start">
                      <div className="max-w-[80%] rounded-lg bg-muted p-4">
                        <div className="flex items-start gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <Sparkles className="h-4 w-4" />
                          </div>
                          <div className="flex-1 space-y-2">
                            <p className="text-sm font-medium">AI Advisor</p>
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                              {conv.response}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                
                {/* Loading Message */}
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
                  Ask me anything about budgeting, saving, investing, or managing your finances. 
                  I'm here to provide personalized advice based on your financial data.
                </p>
                <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-3 w-full max-w-2xl">
                  <Button
                    variant="outline"
                    className="h-auto p-4 text-left justify-start"
                    onClick={() => setMessage("How can I better manage my expenses?")}
                    data-testid="button-suggestion-expenses"
                  >
                    <div>
                      <p className="font-medium text-sm">Manage Expenses</p>
                      <p className="text-xs text-muted-foreground">Get tips on reducing spending</p>
                    </div>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-auto p-4 text-left justify-start"
                    onClick={() => setMessage("What should I prioritize: saving or paying off debt?")}
                    data-testid="button-suggestion-debt"
                  >
                    <div>
                      <p className="font-medium text-sm">Debt vs Savings</p>
                      <p className="text-xs text-muted-foreground">Learn the best approach</p>
                    </div>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-auto p-4 text-left justify-start"
                    onClick={() => setMessage("How much should I save for an emergency fund?")}
                    data-testid="button-suggestion-emergency"
                  >
                    <div>
                      <p className="font-medium text-sm">Emergency Fund</p>
                      <p className="text-xs text-muted-foreground">Calculate your target amount</p>
                    </div>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-auto p-4 text-left justify-start"
                    onClick={() => setMessage("Give me investment advice for beginners")}
                    data-testid="button-suggestion-investing"
                  >
                    <div>
                      <p className="font-medium text-sm">Start Investing</p>
                      <p className="text-xs text-muted-foreground">Beginner-friendly guidance</p>
                    </div>
                  </Button>
                </div>
              </div>
            )}
          </ScrollArea>

          {/* Input Area */}
          <div className="border-t p-4">
            <div className="flex gap-2">
              <Input
                placeholder="Ask me anything about your finances..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyPress={handleKeyPress}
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
              Press Enter to send, Shift+Enter for new line
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
