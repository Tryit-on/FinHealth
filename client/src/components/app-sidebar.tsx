import {
  Home,
  TrendingUp,
  TrendingDown,
  Target,
  CreditCard,
  Wallet,
  Building2,
  PieChart,
  MessageSquare,
  FileText,
  CalendarDays,
  Crown,
  LogOut,
  PiggyBank,
  Briefcase,
  Receipt,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { DeleteAccount } from "@/components/delete-account";
import { apiRequest, queryClient } from "@/lib/queryClient";

const menuItems = [
  { title: "Dashboard", url: "/", icon: Home, group: "Overview" },
  { title: "Income", url: "/income", icon: TrendingUp, group: "Tracking" },
  { title: "Expenses", url: "/expenses", icon: TrendingDown, group: "Tracking" },
  { title: "Budgets", url: "/budgets", icon: PieChart, group: "Tracking" },
  { title: "Goals", url: "/goals", icon: Target, group: "Planning" },
  { title: "Debts", url: "/debts", icon: CreditCard, group: "Planning" },
  { title: "Assets", url: "/assets", icon: Wallet, group: "Planning" },
  { title: "Bills", url: "/bills", icon: CalendarDays, group: "Planning" },
  { title: "Bank Accounts", url: "/bank-accounts", icon: Building2, group: "Planning" },
  { title: "ISA Tracker", url: "/isa-tracker", icon: PiggyBank, group: "UK Finance" },
  { title: "Pensions", url: "/pension-tracker", icon: Briefcase, group: "UK Finance" },
  { title: "Tax Summary", url: "/tax-summary", icon: Receipt, group: "UK Finance" },
  { title: "AI Advisor", url: "/advisor", icon: MessageSquare, group: "Insights" },
  { title: "Reports", url: "/reports", icon: FileText, group: "Insights" },
  { title: "Subscription", url: "/subscription", icon: Crown, group: "Account" },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { user } = useAuth();

  const logoutMutation = useMutation({
    mutationFn: async () => { await apiRequest("POST", "/api/auth/logout"); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] }); },
  });

  const groupedItems = menuItems.reduce((acc, item) => {
    if (!acc[item.group]) acc[item.group] = [];
    acc[item.group].push(item);
    return acc;
  }, {} as Record<string, typeof menuItems>);

  const getUserInitials = () => {
    if (user?.firstName && user?.lastName) return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    if (user?.email) return user.email.substring(0, 2).toUpperCase();
    return "U";
  };

  return (
    <Sidebar>
      <SidebarHeader className="p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <TrendingUp className="h-6 w-6" />
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-semibold">FinHealth UK</span>
            <span className="text-xs text-muted-foreground">Personal Finance Dashboard</span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {Object.entries(groupedItems).map(([group, items]) => (
          <SidebarGroup key={group}>
            <SidebarGroupLabel>{group}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={location === item.url}
                      data-testid={`link-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      <Link href={item.url}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="p-4">
        <DeleteAccount />
        <div className="flex items-center gap-3 rounded-lg p-2">
          <Avatar className="h-9 w-9">
            <AvatarImage src={user?.profileImageUrl || undefined} alt={user?.firstName || "User"} className="object-cover" />
            <AvatarFallback>{getUserInitials()}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col flex-1 min-w-0">
            <span className="text-sm font-medium truncate" data-testid="text-user-name">
              {user?.firstName && user?.lastName ? `${user.firstName} ${user.lastName}` : user?.email || "User"}
            </span>
            <span className="text-xs text-muted-foreground truncate" data-testid="text-user-email">
              {user?.email || ""}
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
            title="Log out"
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
