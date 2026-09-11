// API Routes for FinHealth UK Financial Dashboard
import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./auth";
import { getFinancialAdvice } from "./openai";
import { getUncachableStripeClient } from "./stripeClient";
import {
  insertIncomeSourceSchema,
  insertExpenseSchema,
  insertBudgetSchema,
  insertGoalSchema,
  insertDebtSchema,
  insertAssetSchema,
  insertBillSchema,
  insertIsaAccountSchema,
  insertPensionAccountSchema,
  ISA_ANNUAL_ALLOWANCE,
  LISA_ANNUAL_ALLOWANCE,
  LISA_BONUS_RATE,
} from "@shared/schema";
import {
  generateAuthUrl,
  exchangeCodeForTokens,
  refreshAccessToken,
  fetchAccounts,
  fetchTransactions,
  revokeToken,
  mapTruelayerCategory,
} from "./truelayer";

export async function registerRoutes(app: Express): Promise<Server> {
  await setupAuth(app);

  // ============================================================================
  // MIDDLEWARE
  // ============================================================================

  function requiresPlus(req: any, res: any, next: any) {
    const status = req.user?.subscriptionStatus;
    if (status === "active" || status === "trialing") return next();
    return res.status(403).json({ message: "This feature requires a FinHealth UK Plus subscription.", code: "UPGRADE_REQUIRED" });
  }

  // ============================================================================
  // AUTH ROUTES
  // ============================================================================

  app.get('/api/auth/user', isAuthenticated, (req: any, res) => {
    const { password: _, ...safeUser } = req.user;
    res.json(safeUser);
  });

  // ============================================================================
  // INCOME ROUTES
  // ============================================================================

  app.get('/api/income', isAuthenticated, async (req: any, res) => {
    try {
      const incomeSources = await storage.getIncomeSources(req.user.id);
      res.json(incomeSources);
    } catch {
      res.status(500).json({ message: "Failed to fetch income sources" });
    }
  });

  app.post('/api/income', isAuthenticated, async (req: any, res) => {
    try {
      const validatedData = insertIncomeSourceSchema.parse({ ...req.body, userId: req.user.id });
      const created = await storage.createIncomeSource(validatedData);
      res.json(created);
    } catch {
      res.status(400).json({ message: "Invalid data" });
    }
  });

  app.patch('/api/income/:id', isAuthenticated, async (req: any, res) => {
    try {
      const updated = await storage.updateIncomeSource(req.params.id, req.user.id, req.body);
      res.json(updated);
    } catch {
      res.status(500).json({ message: "Failed to update income source" });
    }
  });

  app.delete('/api/income/:id', isAuthenticated, async (req: any, res) => {
    try {
      await storage.deleteIncomeSource(req.params.id, req.user.id);
      res.json({ message: "Income source deleted" });
    } catch {
      res.status(500).json({ message: "Failed to delete income source" });
    }
  });

  // ============================================================================
  // EXPENSE ROUTES
  // ============================================================================

  app.get('/api/expenses', isAuthenticated, async (req: any, res) => {
    try {
      res.json(await storage.getExpenses(req.user.id));
    } catch {
      res.status(500).json({ message: "Failed to fetch expenses" });
    }
  });

  app.post('/api/expenses', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const validatedData = insertExpenseSchema.parse({
        ...req.body,
        userId,
        date: req.body.date ? new Date(req.body.date) : undefined,
      });
      const created = await storage.createExpense(validatedData);

      const budgetList = await storage.getBudgets(userId);
      const categoryBudget = budgetList.find(b => b.category === created.category);
      if (categoryBudget) {
        const allExpenses = await storage.getExpenses(userId);
        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        const categoryExpenses = allExpenses.filter(e => {
          const d = new Date(e.date);
          return e.category === created.category && d >= monthStart && d <= monthEnd;
        });
        const totalSpent = categoryExpenses.reduce((s, e) => s + Number(e.amount), 0);
        const limit = Number(categoryBudget.monthlyLimit);
        const threshold = limit * (Number(categoryBudget.alertThreshold) / 100);
        const existing = await storage.getNotifications(userId);
        const hasExceeded = existing.some(n => n.relatedEntityId === categoryBudget.id && n.type === "budget_exceeded" && !n.isRead);
        const hasWarning = existing.some(n => n.relatedEntityId === categoryBudget.id && n.type === "budget_warning" && !n.isRead);
        if (totalSpent >= limit && !hasExceeded) {
          await storage.createNotification({
            userId,
            type: "budget_exceeded",
            message: `Budget exceeded for ${created.category}! Spent £${totalSpent.toFixed(2)} of £${limit.toFixed(2)} this month.`,
            isRead: false,
            relatedEntityId: categoryBudget.id,
          });
        } else if (totalSpent >= threshold && !hasWarning && !hasExceeded) {
          await storage.createNotification({
            userId,
            type: "budget_warning",
            message: `Warning: You've spent £${totalSpent.toFixed(2)} of £${limit.toFixed(2)} on ${created.category} this month.`,
            isRead: false,
            relatedEntityId: categoryBudget.id,
          });
        }
      }
      res.json(created);
    } catch {
      res.status(400).json({ message: "Invalid data" });
    }
  });

  app.delete('/api/expenses/:id', isAuthenticated, async (req: any, res) => {
    try {
      await storage.deleteExpense(req.params.id, req.user.id);
      res.json({ message: "Expense deleted" });
    } catch {
      res.status(500).json({ message: "Failed to delete expense" });
    }
  });

  // ============================================================================
  // BUDGET ROUTES
  // ============================================================================

  app.get('/api/budgets', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const budgetList = await storage.getBudgets(userId);
      const allExpenses = await storage.getExpenses(userId);
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      const budgetsWithSpending = budgetList.map(budget => {
        const spent = allExpenses
          .filter(e => {
            const d = new Date(e.date);
            return e.category === budget.category && d >= monthStart && d <= monthEnd;
          })
          .reduce((s, e) => s + Number(e.amount), 0);
        return { ...budget, spent, percentageUsed: (spent / Number(budget.monthlyLimit)) * 100 };
      });
      res.json(budgetsWithSpending);
    } catch {
      res.status(500).json({ message: "Failed to fetch budgets" });
    }
  });

  app.post('/api/budgets', isAuthenticated, async (req: any, res) => {
    try {
      const validatedData = insertBudgetSchema.parse({ ...req.body, userId: req.user.id });
      res.json(await storage.createBudget(validatedData));
    } catch {
      res.status(400).json({ message: "Invalid data" });
    }
  });

  app.delete('/api/budgets/:id', isAuthenticated, async (req: any, res) => {
    try {
      await storage.deleteBudget(req.params.id, req.user.id);
      res.json({ message: "Budget deleted" });
    } catch {
      res.status(500).json({ message: "Failed to delete budget" });
    }
  });

  // ============================================================================
  // GOAL ROUTES
  // ============================================================================

  app.get('/api/goals', isAuthenticated, async (req: any, res) => {
    try {
      res.json(await storage.getGoals(req.user.id));
    } catch {
      res.status(500).json({ message: "Failed to fetch goals" });
    }
  });

  app.post('/api/goals', isAuthenticated, async (req: any, res) => {
    try {
      const validatedData = insertGoalSchema.parse({ ...req.body, userId: req.user.id });
      res.json(await storage.createGoal(validatedData));
    } catch {
      res.status(400).json({ message: "Invalid data" });
    }
  });

  app.post('/api/goals/:id/contribute', isAuthenticated, async (req: any, res) => {
    try {
      const { amount } = req.body;
      if (typeof amount !== 'number' || amount <= 0) return res.status(400).json({ message: "Invalid contribution amount" });
      res.json(await storage.updateGoalProgress(req.params.id, req.user.id, amount));
    } catch {
      res.status(500).json({ message: "Failed to update goal" });
    }
  });

  app.delete('/api/goals/:id', isAuthenticated, async (req: any, res) => {
    try {
      await storage.deleteGoal(req.params.id, req.user.id);
      res.json({ message: "Goal deleted" });
    } catch {
      res.status(500).json({ message: "Failed to delete goal" });
    }
  });

  // ============================================================================
  // DEBT ROUTES
  // ============================================================================

  app.get('/api/debts', isAuthenticated, async (req: any, res) => {
    try {
      res.json(await storage.getDebts(req.user.id));
    } catch {
      res.status(500).json({ message: "Failed to fetch debts" });
    }
  });

  app.post('/api/debts', isAuthenticated, async (req: any, res) => {
    try {
      const validatedData = insertDebtSchema.parse({ ...req.body, userId: req.user.id });
      res.json(await storage.createDebt(validatedData));
    } catch {
      res.status(400).json({ message: "Invalid data" });
    }
  });

  app.patch('/api/debts/:id', isAuthenticated, async (req: any, res) => {
    try {
      res.json(await storage.updateDebt(req.params.id, req.user.id, req.body));
    } catch {
      res.status(500).json({ message: "Failed to update debt" });
    }
  });

  app.delete('/api/debts/:id', isAuthenticated, async (req: any, res) => {
    try {
      await storage.deleteDebt(req.params.id, req.user.id);
      res.json({ message: "Debt deleted" });
    } catch {
      res.status(500).json({ message: "Failed to delete debt" });
    }
  });

  // ============================================================================
  // AI ADVISOR ROUTES
  // ============================================================================

  app.get('/api/advisor', isAuthenticated, async (req: any, res) => {
    try {
      res.json(await storage.getAiConversations(req.user.id));
    } catch {
      res.status(500).json({ message: "Failed to fetch conversations" });
    }
  });

  app.post('/api/advisor', isAuthenticated, requiresPlus, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { message } = req.body;
      if (!message || typeof message !== 'string') return res.status(400).json({ message: "Invalid message" });

      const [incomeSources, allExpenses, goalsList, debtsList, assetsList, isaList, pensionList, user] = await Promise.all([
        storage.getIncomeSources(userId),
        storage.getExpenses(userId),
        storage.getGoals(userId),
        storage.getDebts(userId),
        storage.getAssets(userId),
        storage.getIsaAccounts(userId),
        storage.getPensionAccounts(userId),
        storage.getUser(userId),
      ]);

      const totalIncome = incomeSources.reduce((s, src) => {
        if (!src.isActive) return s;
        const amt = Number(src.amount);
        if (src.frequency === 'monthly') return s + amt;
        if (src.frequency === 'yearly') return s + amt / 12;
        return s;
      }, 0);

      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const totalExpenses = allExpenses
        .filter(e => new Date(e.date) >= monthStart)
        .reduce((s, e) => s + Number(e.amount), 0);

      const totalAssets = assetsList.reduce((s, a) => s + Number(a.value), 0);
      const totalDebt = debtsList.reduce((s, d) => s + Number(d.currentBalance), 0);
      const netWorth = totalAssets - totalDebt;
      const activeGoals = goalsList.filter(g => !g.isCompleted).length;

      const totalIsaContributions = isaList.reduce((s, i) => s + Number(i.taxYearContributions), 0);
      const totalPensionValue = pensionList.reduce((s, p) => s + Number(p.currentValue), 0);

      const response = await getFinancialAdvice(message, {
        totalIncome,
        totalExpenses,
        netWorth,
        activeGoals,
        totalDebt,
        totalIsaContributions,
        totalPensionValue,
        isSelfEmployed: user?.isSelfEmployed ?? false,
      });

      const conversation = await storage.createAiConversation({ userId, message, response });
      res.json(conversation);
    } catch {
      res.status(500).json({ message: "Failed to get financial advice" });
    }
  });

  // ============================================================================
  // DASHBOARD & ANALYTICS ROUTES
  // ============================================================================

  app.get('/api/dashboard', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const [incomeSources, allExpenses, goalsList, debtsList, assetsList] = await Promise.all([
        storage.getIncomeSources(userId),
        storage.getExpenses(userId),
        storage.getGoals(userId),
        storage.getDebts(userId),
        storage.getAssets(userId),
      ]);

      const totalIncome = incomeSources.reduce((s, src) => {
        if (!src.isActive) return s;
        const amt = Number(src.amount);
        if (src.frequency === 'monthly') return s + amt;
        if (src.frequency === 'yearly') return s + amt / 12;
        return s;
      }, 0);

      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const currentMonthExpenses = allExpenses.filter(e => new Date(e.date) >= monthStart);
      const totalExpenses = currentMonthExpenses.reduce((s, e) => s + Number(e.amount), 0);

      const totalAssets = assetsList.reduce((s, a) => s + Number(a.value), 0);
      const totalDebt = debtsList.reduce((s, d) => s + Number(d.currentBalance), 0);
      const netWorth = totalAssets - totalDebt;
      const activeGoalsCount = goalsList.filter(g => !g.isCompleted).length;

      const monthlyExpensesByCategory = currentMonthExpenses.reduce((acc, e) => {
        const existing = acc.find(item => item.category === e.category);
        if (existing) existing.amount += Number(e.amount);
        else acc.push({ category: e.category, amount: Number(e.amount) });
        return acc;
      }, [] as { category: string; amount: number }[]);

      const recentTransactions = allExpenses
        .slice(0, 5)
        .map(e => ({ id: e.id, description: e.description, amount: Number(e.amount), date: e.date, type: 'expense' as const }))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 10);

      const snapshots = await storage.getNetWorthSnapshots(userId);
      const netWorthHistory = snapshots.map(s => ({
        month: new Date(s.month + '-01').toLocaleDateString('en-GB', { month: 'short' }),
        netWorth: Number(s.netWorth),
      }));

      if (snapshots.length === 0 && (totalAssets > 0 || totalDebt > 0)) {
        const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        await storage.createNetWorthSnapshot({
          userId, month,
          netWorth: netWorth.toString(),
          totalAssets: totalAssets.toString(),
          totalLiabilities: totalDebt.toString(),
        });
        netWorthHistory.push({ month: now.toLocaleDateString('en-GB', { month: 'short' }), netWorth });
      }

      res.json({ totalIncome, totalExpenses, netWorth, activeGoalsCount, monthlyExpensesByCategory, recentTransactions, netWorthHistory });
    } catch {
      res.status(500).json({ message: "Failed to fetch dashboard data" });
    }
  });

  app.get('/api/dashboard/insights', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const [allExpenses, debtsList, assetsList, billList, isaAccounts, pensionList] = await Promise.all([
        storage.getExpenses(userId),
        storage.getDebts(userId),
        storage.getAssets(userId),
        storage.getBills(userId),
        storage.getIsaAccounts(userId),
        storage.getPensionAccounts(userId),
      ]);

      const insights: {
        id: string;
        type: string;
        title: string;
        description: string;
        severity: 'info' | 'warning';
        actionUrl?: string;
        actionLabel?: string;
      }[] = [];

      const now = new Date();
      const month = now.getMonth();
      const year = now.getFullYear();

      // Tax year end: 5 April (month index 3, day 5)
      const taxYearEnd = (month < 3 || (month === 3 && now.getDate() <= 5))
        ? new Date(year, 3, 5)
        : new Date(year + 1, 3, 5);
      const daysUntilTYE = Math.ceil((taxYearEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      const shortYear = String(taxYearEnd.getFullYear()).slice(-2);
      const taxYearStr = `${taxYearEnd.getFullYear() - 1}/${shortYear}`;
      const currentYearIsas = isaAccounts.filter(a => a.taxYear === taxYearStr);
      const totalIsaContributions = currentYearIsas.reduce((s, a) => s + Number(a.taxYearContributions), 0);
      const remainingIsaAllowance = ISA_ANNUAL_ALLOWANCE - totalIsaContributions;

      if (remainingIsaAllowance > 0 && daysUntilTYE <= 60) {
        insights.push({
          id: 'isa-deadline',
          type: 'isa',
          title: `ISA allowance: £${remainingIsaAllowance.toLocaleString('en-GB')} remaining`,
          description: `Your ISA tax year ends in ${daysUntilTYE} days. You have £${remainingIsaAllowance.toLocaleString('en-GB')} of your £20,000 annual allowance unused — it cannot be carried forward.`,
          severity: daysUntilTYE <= 30 ? 'warning' : 'info',
          actionUrl: '/isa-tracker',
          actionLabel: 'View ISA Tracker',
        });
      }

      if (pensionList.length === 0) {
        insights.push({
          id: 'no-pension',
          type: 'pension',
          title: 'No pension tracked',
          description: "You haven't added any pension accounts yet. Tracking your workplace pension, SIPP, or defined benefit scheme is one of the most impactful steps towards retirement planning.",
          severity: 'info',
          actionUrl: '/pension-tracker',
          actionLabel: 'Add Pension',
        });
      }

      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthlyExpenses = allExpenses
        .filter(e => new Date(e.date) >= monthStart)
        .reduce((s, e) => s + Number(e.amount), 0);
      const totalAssets = assetsList.reduce((s, a) => s + Number(a.value), 0);

      if (monthlyExpenses > 0 && totalAssets < monthlyExpenses * 3) {
        const monthsCovered = totalAssets > 0 ? (totalAssets / monthlyExpenses).toFixed(1) : '0';
        insights.push({
          id: 'emergency-fund',
          type: 'savings',
          title: 'Emergency fund below 3 months',
          description: `Your tracked assets cover approximately ${monthsCovered} months of expenses. Financial guidance recommends keeping 3–6 months of expenses accessible for emergencies.`,
          severity: 'warning',
          actionUrl: '/goals',
          actionLabel: 'Set a Savings Goal',
        });
      }

      const nearExpiry = billList.filter(b => {
        if (!b.contractEndDate) return false;
        const daysUntil = Math.ceil((new Date(b.contractEndDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        return daysUntil > 0 && daysUntil <= 90;
      }).sort((a, b) => new Date(a.contractEndDate!).getTime() - new Date(b.contractEndDate!).getTime());

      if (nearExpiry.length > 0) {
        const bill = nearExpiry[0];
        const daysUntil = Math.ceil((new Date(bill.contractEndDate!).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        const others = nearExpiry.length > 1 ? ` (and ${nearExpiry.length - 1} other${nearExpiry.length > 2 ? 's' : ''})` : '';
        insights.push({
          id: 'contract-expiry',
          type: 'bills',
          title: `${bill.name} contract expires in ${daysUntil} days`,
          description: `Your ${bill.name}${others} contract ends soon. Comparing energy and broadband deals at renewal can save hundreds of pounds per year.`,
          severity: 'info',
          actionUrl: '/bills',
          actionLabel: 'View Bills',
        });
      }

      const highInterestDebts = debtsList.filter(d => d.interestRate && Number(d.interestRate) > 10);
      if (highInterestDebts.length > 0) {
        const totalHI = highInterestDebts.reduce((s, d) => s + Number(d.currentBalance), 0);
        insights.push({
          id: 'high-interest-debt',
          type: 'debt',
          title: 'High-interest debt detected',
          description: `You have £${totalHI.toLocaleString('en-GB')} in debt with interest rates above 10%. Prioritising repayment of high-rate debt before building savings typically reduces total interest paid.`,
          severity: 'warning',
          actionUrl: '/debts',
          actionLabel: 'View Debts',
        });
      }

      res.json({ insights });
    } catch {
      res.status(500).json({ message: "Failed to fetch insights" });
    }
  });

  // ============================================================================
  // ASSET ROUTES
  // ============================================================================

  app.get('/api/assets', isAuthenticated, async (req: any, res) => {
    try { res.json(await storage.getAssets(req.user.id)); }
    catch { res.status(500).json({ message: "Failed to fetch assets" }); }
  });

  app.post('/api/assets', isAuthenticated, async (req: any, res) => {
    try {
      const validatedData = insertAssetSchema.parse({ ...req.body, userId: req.user.id });
      res.status(201).json(await storage.createAsset(validatedData));
    } catch {
      res.status(500).json({ message: "Failed to create asset" });
    }
  });

  app.patch('/api/assets/:id', isAuthenticated, async (req: any, res) => {
    try {
      res.json(await storage.updateAsset(req.params.id, req.user.id, Number(req.body.value)));
    } catch {
      res.status(500).json({ message: "Failed to update asset" });
    }
  });

  app.delete('/api/assets/:id', isAuthenticated, async (req: any, res) => {
    try {
      await storage.deleteAsset(req.params.id, req.user.id);
      res.status(204).send();
    } catch {
      res.status(500).json({ message: "Failed to delete asset" });
    }
  });

  // ============================================================================
  // NET WORTH SNAPSHOTS
  // ============================================================================

  app.get('/api/snapshots', isAuthenticated, async (req: any, res) => {
    try { res.json(await storage.getNetWorthSnapshots(req.user.id)); }
    catch { res.status(500).json({ message: "Failed to fetch snapshots" }); }
  });

  app.post('/api/snapshots/generate', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const [assetsList, debtsList] = await Promise.all([storage.getAssets(userId), storage.getDebts(userId)]);
      const totalAssets = assetsList.reduce((s, a) => s + Number(a.value), 0);
      const totalLiabilities = debtsList.reduce((s, d) => s + Number(d.currentBalance), 0);
      const netWorth = totalAssets - totalLiabilities;
      res.json(await storage.createNetWorthSnapshot({ userId, month, netWorth: netWorth.toString(), totalAssets: totalAssets.toString(), totalLiabilities: totalLiabilities.toString() }));
    } catch {
      res.status(500).json({ message: "Failed to generate snapshot" });
    }
  });

  // ============================================================================
  // NOTIFICATION ROUTES
  // ============================================================================

  app.get('/api/notifications', isAuthenticated, async (req: any, res) => {
    try { res.json(await storage.getNotifications(req.user.id)); }
    catch { res.status(500).json({ message: "Failed to fetch notifications" }); }
  });

  app.get('/api/notifications/unread', isAuthenticated, async (req: any, res) => {
    try { res.json(await storage.getUnreadNotifications(req.user.id)); }
    catch { res.status(500).json({ message: "Failed to fetch unread notifications" }); }
  });

  app.patch('/api/notifications/:id/read', isAuthenticated, async (req: any, res) => {
    try {
      await storage.markNotificationAsRead(req.params.id, req.user.id);
      res.json({ message: "Notification marked as read" });
    } catch {
      res.status(500).json({ message: "Failed to mark notification as read" });
    }
  });

  app.patch('/api/notifications/read-all', isAuthenticated, async (req: any, res) => {
    try {
      await storage.markAllNotificationsAsRead(req.user.id);
      res.json({ message: "All notifications marked as read" });
    } catch {
      res.status(500).json({ message: "Failed to mark all notifications as read" });
    }
  });

  app.get('/api/reports', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const [incomeSources, allExpenses] = await Promise.all([storage.getIncomeSources(userId), storage.getExpenses(userId)]);
      const monthlyIncome = incomeSources.reduce((s, src) => {
        if (!src.isActive) return s;
        const amt = Number(src.amount);
        if (src.frequency === 'monthly') return s + amt;
        if (src.frequency === 'yearly') return s + amt / 12;
        return s;
      }, 0);
      const now = new Date();
      const reports = [];
      for (let i = 5; i >= 0; i--) {
        const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
        const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);
        const monthExpenses = allExpenses.filter(e => { const d = new Date(e.date); return d >= monthStart && d <= monthEnd; });
        const totalExpenses = monthExpenses.reduce((s, e) => s + Number(e.amount), 0);
        const savings = monthlyIncome - totalExpenses;
        reports.push({ month: monthDate.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }), income: monthlyIncome, expenses: totalExpenses, savings, netChange: savings });
      }
      res.json(reports);
    } catch {
      res.status(500).json({ message: "Failed to fetch reports" });
    }
  });

  // ============================================================================
  // TRUELAYER OPEN BANKING ROUTES
  // ============================================================================

  const FREE_BANK_LIMIT = 3;

  async function requiresBankSlot(req: any, res: any, next: any) {
    const status = req.user?.subscriptionStatus;
    if (status === "active" || status === "trialing") return next();
    const connections = await storage.countTruelayerConnections(req.user.id);
    if (connections < FREE_BANK_LIMIT) return next();
    return res.status(403).json({
      message: `Free accounts can connect up to ${FREE_BANK_LIMIT} banks. Upgrade to Plus for unlimited connections.`,
      code: "BANK_LIMIT_REACHED",
    });
  }

  app.get('/api/truelayer/auth-url', isAuthenticated, requiresBankSlot, async (req: any, res) => {
    try {
      const { url, codeVerifier } = generateAuthUrl();
      req.session.truelayerCodeVerifier = codeVerifier;
      res.json({ url });
    } catch (error) {
      console.error("Error generating TrueLayer auth URL:", error);
      res.status(500).json({ message: "Failed to generate bank connection URL" });
    }
  });

  app.get('/api/truelayer/callback', async (req: any, res) => {
    const { code, error } = req.query;

    if (error) {
      console.error("TrueLayer auth error:", error);
      return res.redirect('/?bank_error=auth_failed');
    }

    if (!code || !req.session?.truelayerCodeVerifier) {
      return res.redirect('/?bank_error=missing_code');
    }

    try {
      if (!req.session?.passport?.user) {
        return res.redirect('/?bank_error=not_authenticated');
      }
      const userId = req.session.passport.user;
      const codeVerifier = req.session.truelayerCodeVerifier;
      delete req.session.truelayerCodeVerifier;

      const tokens = await exchangeCodeForTokens(code as string, codeVerifier);
      const connectionId = await storage.createTruelayerConnection({
        userId,
        encryptedAccessToken: tokens.encryptedAccessToken,
        encryptedRefreshToken: tokens.encryptedRefreshToken,
        tokenExpiry: tokens.tokenExpiry,
        providerName: tokens.providerName,
        providerLogoUrl: tokens.providerLogoUrl,
      });

      const accounts = await fetchAccounts(tokens.accessToken);
      for (const account of accounts) {
        await storage.createLinkedAccount({
          userId,
          connectionId,
          provider: "truelayer",
          providerAccountId: account.account_id,
          institutionName: account.provider?.display_name || "Unknown Bank",
          accountName: account.display_name || account.account_number?.number || "Account",
          accountType: account.account_type || "current",
          accountSubtype: account.account_subtype || null,
          mask: account.account_number?.number?.slice(-4) || null,
          sortCode: account.account_number?.sort_code || null,
          currentBalance: account.balance?.current?.toString() || "0",
          availableBalance: account.balance?.available?.toString() || null,
          isActive: true,
          lastSyncedAt: new Date(),
        });
      }

      res.redirect('/bank-accounts?connected=true');
    } catch (error) {
      console.error("TrueLayer callback error:", error);
      res.redirect('/bank-accounts?bank_error=sync_failed');
    }
  });

  app.get('/api/bank-accounts', isAuthenticated, async (req: any, res) => {
    try {
      res.json(await storage.getLinkedAccounts(req.user.id));
    } catch {
      res.status(500).json({ message: "Failed to fetch linked accounts" });
    }
  });

  app.post('/api/truelayer/sync', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const accounts = await storage.getLinkedAccounts(userId);
      let totalSynced = 0;

      for (const account of accounts) {
        if (!account.isActive || !account.connectionId) continue;
        const connection = await storage.getTruelayerConnection(account.connectionId, userId);
        if (!connection) continue;

        let accessToken = connection.encryptedAccessToken;
        if (new Date(connection.tokenExpiry) <= new Date()) {
          try {
            const refreshed = await refreshAccessToken(connection.encryptedRefreshToken);
            await storage.updateTruelayerTokens(connection.id, userId, refreshed);
            accessToken = refreshed.encryptedAccessToken;
          } catch {
            continue;
          }
        }

        const since = account.lastSyncedAt ? account.lastSyncedAt.toISOString().split('T')[0] : undefined;
        const transactions = await fetchTransactions(accessToken, account.providerAccountId, since);

        for (const txn of transactions) {
          const existing = await storage.getBankTransactionByProviderId(txn.transaction_id);
          if (existing) continue;
          await storage.createBankTransaction({
            userId,
            linkedAccountId: account.id,
            providerTransactionId: txn.transaction_id,
            amount: txn.amount.toString(),
            date: new Date(txn.timestamp),
            description: txn.description,
            merchantName: txn.merchant_name || null,
            category: mapTruelayerCategory(txn.transaction_classification),
            status: txn.running_balance ? "posted" : "pending",
            transactionType: txn.transaction_type === "DEBIT" ? "debit" : "credit",
            isoCurrencyCode: txn.currency || "GBP",
            pending: txn.running_balance == null,
            importedToExpenses: false,
          });
          totalSynced++;
        }

        await storage.updateLinkedAccountSyncTime(account.id, userId);
      }

      res.json({ message: `Synced ${totalSynced} new transactions` });
    } catch (error) {
      console.error("Sync error:", error);
      res.status(500).json({ message: "Failed to sync transactions" });
    }
  });

  app.get('/api/bank-accounts/:id/transactions', isAuthenticated, async (req: any, res) => {
    try {
      const account = await storage.getLinkedAccountById(req.params.id, req.user.id);
      if (!account) return res.status(404).json({ message: "Account not found" });
      res.json(await storage.getBankTransactions(req.user.id, req.params.id));
    } catch {
      res.status(500).json({ message: "Failed to fetch transactions" });
    }
  });

  app.post('/api/bank-transactions/:id/import', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { category } = req.body;
      const transactions = await storage.getBankTransactions(userId);
      const transaction = transactions.find(t => t.id === req.params.id);
      if (!transaction) return res.status(404).json({ message: "Transaction not found" });
      if (transaction.importedToExpenses) return res.status(400).json({ message: "Transaction already imported" });
      const expense = await storage.createExpense({
        userId, category: category || "Other", description: transaction.description,
        amount: Math.abs(Number(transaction.amount)).toString(),
        date: new Date(transaction.date), isRecurring: false,
      });
      await storage.markTransactionAsImported(req.params.id, userId, expense.id);
      res.json({ expense });
    } catch {
      res.status(500).json({ message: "Failed to import transaction" });
    }
  });

  app.delete('/api/bank-accounts/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const account = await storage.getLinkedAccountById(req.params.id, userId);
      if (!account) return res.status(404).json({ message: "Account not found" });

      if (account.connectionId) {
        const connection = await storage.getTruelayerConnection(account.connectionId, userId);
        if (connection) {
          try { await revokeToken(connection.encryptedAccessToken); } catch {}
          await storage.deleteTruelayerConnection(account.connectionId, userId);
        }
      }

      await storage.deactivateLinkedAccount(req.params.id, userId);
      res.json({ message: "Account disconnected" });
    } catch {
      res.status(500).json({ message: "Failed to disconnect account" });
    }
  });

  // ============================================================================
  // BILL PAYMENT REMINDER ROUTES
  // ============================================================================

  app.get('/api/bills', isAuthenticated, async (req: any, res) => {
    try { res.json(await storage.getBills(req.user.id)); }
    catch { res.status(500).json({ message: "Failed to fetch bills" }); }
  });

  app.get('/api/bills/upcoming', isAuthenticated, async (req: any, res) => {
    try {
      const daysAhead = parseInt(req.query.days as string) || 7;
      res.json(await storage.getUpcomingBills(req.user.id, daysAhead));
    } catch {
      res.status(500).json({ message: "Failed to fetch upcoming bills" });
    }
  });

  app.post('/api/bills', isAuthenticated, async (req: any, res) => {
    try {
      const validatedData = insertBillSchema.parse({
        ...req.body, userId: req.user.id,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined,
        lastPaidDate: req.body.lastPaidDate ? new Date(req.body.lastPaidDate) : undefined,
        contractEndDate: req.body.contractEndDate ? new Date(req.body.contractEndDate) : undefined,
      });
      res.json(await storage.createBill(validatedData));
    } catch {
      res.status(400).json({ message: "Invalid data" });
    }
  });

  app.patch('/api/bills/:id', isAuthenticated, async (req: any, res) => {
    try {
      const bill = await storage.getBillById(req.params.id, req.user.id);
      if (!bill) return res.status(404).json({ message: "Bill not found" });
      const updateData = {
        ...req.body,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined,
        lastPaidDate: req.body.lastPaidDate ? new Date(req.body.lastPaidDate) : undefined,
        contractEndDate: req.body.contractEndDate ? new Date(req.body.contractEndDate) : undefined,
      };
      res.json(await storage.updateBill(req.params.id, req.user.id, updateData));
    } catch {
      res.status(500).json({ message: "Failed to update bill" });
    }
  });

  app.post('/api/bills/:id/pay', isAuthenticated, async (req: any, res) => {
    try {
      const bill = await storage.getBillById(req.params.id, req.user.id);
      if (!bill) return res.status(404).json({ message: "Bill not found" });
      res.json(await storage.markBillAsPaid(req.params.id, req.user.id));
    } catch {
      res.status(500).json({ message: "Failed to mark bill as paid" });
    }
  });

  app.delete('/api/bills/:id', isAuthenticated, async (req: any, res) => {
    try {
      const bill = await storage.getBillById(req.params.id, req.user.id);
      if (!bill) return res.status(404).json({ message: "Bill not found" });
      await storage.deleteBill(req.params.id, req.user.id);
      res.json({ message: "Bill deleted" });
    } catch {
      res.status(500).json({ message: "Failed to delete bill" });
    }
  });

  app.post('/api/bills/check-reminders', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const [billList, existingNotifications] = await Promise.all([storage.getBills(userId), storage.getUnreadNotifications(userId)]);
      const created = [];

      for (const bill of billList) {
        const dueDate = new Date(bill.dueDate);
        dueDate.setHours(0, 0, 0, 0);
        const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (bill.isAutoPay) continue;
        let type: string | null = null;
        if (daysUntilDue < 0) type = "bill_overdue";
        else if (daysUntilDue === 0) type = "bill_due_today";
        else if (daysUntilDue <= 7) type = "bill_due_soon";
        if (!type) continue;
        if (existingNotifications.some(n => n.relatedEntityId === bill.id && n.type === type)) continue;
        let message = "";
        if (daysUntilDue < 0) message = `${bill.name} bill of £${Number(bill.amount).toFixed(2)} was due ${Math.abs(daysUntilDue)} day(s) ago!`;
        else if (daysUntilDue === 0) message = `${bill.name} bill of £${Number(bill.amount).toFixed(2)} is due today!`;
        else message = `${bill.name} bill of £${Number(bill.amount).toFixed(2)} is due in ${daysUntilDue} day(s).`;
        const notification = await storage.createNotification({ userId, type, message, isRead: false, relatedEntityId: bill.id });
        created.push(notification);

        // Contract expiry check (60 days warning)
        if (bill.contractEndDate) {
          const contractEnd = new Date(bill.contractEndDate);
          contractEnd.setHours(0, 0, 0, 0);
          const daysToExpiry = Math.ceil((contractEnd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          if (daysToExpiry > 0 && daysToExpiry <= 60) {
            const hasContractAlert = existingNotifications.some(n => n.relatedEntityId === bill.id && n.type === "contract_expiry");
            if (!hasContractAlert) {
              await storage.createNotification({
                userId, type: "contract_expiry",
                message: `Your ${bill.name} contract expires in ${daysToExpiry} days — check if you can get a better deal.`,
                isRead: false, relatedEntityId: bill.id,
              });
            }
          }
        }
      }

      res.json({ notifications: created, count: created.length });
    } catch {
      res.status(500).json({ message: "Failed to check bill reminders" });
    }
  });

  // ============================================================================
  // HMRC SELF-ASSESSMENT REMINDER ROUTE
  // ============================================================================

  app.post('/api/hmrc/check-reminders', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      if (!user?.isSelfEmployed) return res.json({ notifications: [], count: 0 });

      const today = new Date();
      const year = today.getFullYear();
      const existingNotifications = await storage.getUnreadNotifications(userId);
      const created = [];

      const hmrcDates = [
        { date: new Date(year, 6, 31), label: "HMRC Payment on Account", detail: "Second payment on account is due" },
        { date: new Date(year, 9, 31), label: "HMRC Paper Return", detail: "Paper self-assessment return deadline" },
        { date: year, label: "HMRC Online Return & Payment", detail: "Online self-assessment return and tax payment deadline", month: 0, day: 31, nextYear: true },
      ];

      const deadlines = [
        { month: 6, day: 31, label: "HMRC Payment on Account", detail: "Second payment on account is due" },
        { month: 9, day: 31, label: "HMRC Paper Return", detail: "Paper self-assessment return deadline" },
        { month: 0, day: 31, label: "HMRC Online Return & Payment", detail: "Online return & tax payment — due 31 January", nextYear: true },
      ];

      for (const deadline of deadlines) {
        const deadlineYear = deadline.nextYear ? year + 1 : year;
        const deadlineDate = new Date(deadlineYear, deadline.month, deadline.day);
        deadlineDate.setHours(23, 59, 59, 0);
        const daysAway = Math.ceil((deadlineDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (daysAway > 0 && daysAway <= 30) {
          const key = `hmrc_${deadline.label}_${deadlineYear}`;
          const alreadyNotified = existingNotifications.some(n => n.type === "hmrc_deadline" && n.message.includes(deadline.label));
          if (!alreadyNotified) {
            const notification = await storage.createNotification({
              userId, type: "hmrc_deadline",
              message: `${deadline.label} is due in ${daysAway} days — ${deadline.detail}.`,
              isRead: false, relatedEntityId: key,
            });
            created.push(notification);
          }
        }
      }

      res.json({ notifications: created, count: created.length });
    } catch {
      res.status(500).json({ message: "Failed to check HMRC reminders" });
    }
  });

  // ============================================================================
  // ISA TRACKER ROUTES
  // ============================================================================

  app.get('/api/isa', isAuthenticated, async (req: any, res) => {
    try {
      const accounts = await storage.getIsaAccounts(req.user.id);
      const totalContributions = accounts.reduce((s, a) => s + Number(a.taxYearContributions), 0);
      const remainingAllowance = Math.max(0, ISA_ANNUAL_ALLOWANCE - totalContributions);
      const lisaAccounts = accounts.filter(a => a.isaType === "Lifetime ISA (LISA)");
      const lisaContributions = lisaAccounts.reduce((s, a) => s + Number(a.taxYearContributions), 0);
      const lisaBonus = Math.min(lisaContributions, LISA_ANNUAL_ALLOWANCE) * LISA_BONUS_RATE;
      res.json({ accounts, totalContributions, remainingAllowance, lisaBonus, annualAllowance: ISA_ANNUAL_ALLOWANCE });
    } catch {
      res.status(500).json({ message: "Failed to fetch ISA accounts" });
    }
  });

  app.post('/api/isa', isAuthenticated, async (req: any, res) => {
    try {
      const validatedData = insertIsaAccountSchema.parse({ ...req.body, userId: req.user.id });
      res.json(await storage.createIsaAccount(validatedData));
    } catch {
      res.status(400).json({ message: "Invalid data" });
    }
  });

  app.patch('/api/isa/:id', isAuthenticated, async (req: any, res) => {
    try {
      res.json(await storage.updateIsaAccount(req.params.id, req.user.id, req.body));
    } catch {
      res.status(500).json({ message: "Failed to update ISA account" });
    }
  });

  app.delete('/api/isa/:id', isAuthenticated, async (req: any, res) => {
    try {
      await storage.deleteIsaAccount(req.params.id, req.user.id);
      res.json({ message: "ISA account deleted" });
    } catch {
      res.status(500).json({ message: "Failed to delete ISA account" });
    }
  });

  // ============================================================================
  // PENSION TRACKER ROUTES
  // ============================================================================

  app.get('/api/pensions', isAuthenticated, async (req: any, res) => {
    try {
      const accounts = await storage.getPensionAccounts(req.user.id);
      const totalValue = accounts.reduce((s, p) => s + Number(p.currentValue), 0);
      res.json({ accounts, totalValue });
    } catch {
      res.status(500).json({ message: "Failed to fetch pension accounts" });
    }
  });

  app.post('/api/pensions', isAuthenticated, async (req: any, res) => {
    try {
      const validatedData = insertPensionAccountSchema.parse({ ...req.body, userId: req.user.id });
      res.json(await storage.createPensionAccount(validatedData));
    } catch {
      res.status(400).json({ message: "Invalid data" });
    }
  });

  app.patch('/api/pensions/:id', isAuthenticated, async (req: any, res) => {
    try {
      res.json(await storage.updatePensionAccount(req.params.id, req.user.id, req.body));
    } catch {
      res.status(500).json({ message: "Failed to update pension account" });
    }
  });

  app.delete('/api/pensions/:id', isAuthenticated, async (req: any, res) => {
    try {
      await storage.deletePensionAccount(req.params.id, req.user.id);
      res.json({ message: "Pension account deleted" });
    } catch {
      res.status(500).json({ message: "Failed to delete pension account" });
    }
  });

  // ============================================================================
  // UK TAX SUMMARY ROUTE
  // ============================================================================

  app.get('/api/tax-summary', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      const grossIncome = Number(user?.grossIncome || 0);
      const isScottish = user?.isScottish ?? false;
      const isSelfEmployed = user?.isSelfEmployed ?? false;

      const personalAllowance = 12570;
      let incomeTax = 0;

      if (grossIncome > personalAllowance) {
        const taxableIncome = Math.min(grossIncome, 125140) - personalAllowance;
        if (isScottish) {
          // Scottish bands 2025/26
          const starter = Math.min(taxableIncome, 2162); // 19%
          const basic = Math.min(Math.max(taxableIncome - 2162, 0), 10956); // 20%
          const intermediate = Math.min(Math.max(taxableIncome - 13118, 0), 18800); // 21%
          const higher = Math.min(Math.max(taxableIncome - 31918, 0), 81482); // 42%
          const advanced = Math.min(Math.max(taxableIncome - 113400, 0), 11560); // 45%
          const top = Math.max(taxableIncome - 124960, 0); // 48%
          incomeTax = starter * 0.19 + basic * 0.20 + intermediate * 0.21 + higher * 0.42 + advanced * 0.45 + top * 0.48;
        } else {
          const basic = Math.min(taxableIncome, 37700); // 20%
          const higher = Math.min(Math.max(taxableIncome - 37700, 0), 75140); // 40%
          const additional = Math.max(taxableIncome - 112840, 0); // 45%
          incomeTax = basic * 0.20 + higher * 0.40 + additional * 0.45;
        }
      }

      let nationalInsurance = 0;
      if (isSelfEmployed) {
        // Class 4 NI 2025/26
        const niLower = 12570;
        const niUpper = 50270;
        if (grossIncome > niLower) {
          const niBasic = Math.min(grossIncome, niUpper) - niLower;
          const niHigher = Math.max(grossIncome - niUpper, 0);
          nationalInsurance = niBasic * 0.09 + niHigher * 0.02;
        }
      } else {
        // Class 1 employee NI
        const niLower = 12570;
        const niUpper = 50270;
        if (grossIncome > niLower) {
          const niBasic = Math.min(grossIncome, niUpper) - niLower;
          const niHigher = Math.max(grossIncome - niUpper, 0);
          nationalInsurance = niBasic * 0.08 + niHigher * 0.02;
        }
      }

      const totalDeductions = incomeTax + nationalInsurance;
      const estimatedTakeHome = grossIncome - totalDeductions;
      const effectiveRate = grossIncome > 0 ? (totalDeductions / grossIncome) * 100 : 0;

      res.json({
        grossIncome, incomeTax, nationalInsurance, totalDeductions,
        estimatedTakeHome, effectiveRate, isScottish, isSelfEmployed, personalAllowance,
      });
    } catch {
      res.status(500).json({ message: "Failed to calculate tax summary" });
    }
  });

  app.patch('/api/user/tax-profile', isAuthenticated, async (req: any, res) => {
    try {
      const { grossIncome, isScottish, isSelfEmployed } = req.body;
      const updated = await storage.updateUserTaxProfile(req.user.id, { grossIncome, isScottish, isSelfEmployed });
      const { password: _, ...safeUser } = updated;
      res.json(safeUser);
    } catch {
      res.status(500).json({ message: "Failed to update tax profile" });
    }
  });

  // ============================================================================
  // DATA EXPORT (GDPR)
  // ============================================================================

  app.get('/api/export', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const [user, incomeSources, allExpenses, goalsList, debtsList, assetsList, billList, isaList, pensionList] = await Promise.all([
        storage.getUser(userId),
        storage.getIncomeSources(userId),
        storage.getExpenses(userId),
        storage.getGoals(userId),
        storage.getDebts(userId),
        storage.getAssets(userId),
        storage.getBills(userId),
        storage.getIsaAccounts(userId),
        storage.getPensionAccounts(userId),
      ]);
      const { password: _, ...safeUser } = user as any;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="finhealth-uk-export.json"');
      res.json({ exportedAt: new Date().toISOString(), user: safeUser, incomeSources, expenses: allExpenses, goals: goalsList, debts: debtsList, assets: assetsList, bills: billList, isaAccounts: isaList, pensionAccounts: pensionList });
    } catch {
      res.status(500).json({ message: "Failed to export data" });
    }
  });

  // ============================================================================
  // STRIPE SUBSCRIPTION ROUTES
  // ============================================================================

  app.get('/api/subscription', isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.id);
      if (!user?.stripeSubscriptionId) return res.json({ subscription: null });
      res.json({ subscription: await storage.getStripeSubscription(user.stripeSubscriptionId) });
    } catch {
      res.status(500).json({ message: "Failed to fetch subscription" });
    }
  });

  app.get('/api/products-with-prices', isAuthenticated, async (req: any, res) => {
    try {
      const rows = await storage.getStripeProductsWithPrices();
      const productsMap = new Map();
      for (const row of rows) {
        if (!productsMap.has(row.product_id)) {
          productsMap.set(row.product_id, { id: row.product_id, name: row.product_name, description: row.product_description, active: row.product_active, metadata: row.product_metadata, prices: [] });
        }
        if (row.price_id) {
          productsMap.get(row.product_id).prices.push({ id: row.price_id, unit_amount: row.unit_amount, currency: row.currency, recurring: row.recurring, active: row.price_active, metadata: row.price_metadata });
        }
      }
      res.json({ data: Array.from(productsMap.values()) });
    } catch {
      res.status(500).json({ message: "Failed to fetch products" });
    }
  });

  app.post('/api/checkout', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      const { priceId } = req.body;
      if (!priceId) return res.status(400).json({ message: "Price ID is required" });
      const { stripeService } = await import('./stripeService');
      let customerId = user?.stripeCustomerId;
      if (!customerId) {
        const customer = await stripeService.createCustomer(user?.email || '', userId);
        await storage.updateUserStripeCustomerId(userId, customer.id);
        customerId = customer.id;
      }
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const session = await stripeService.createCheckoutSession(customerId, priceId, `${baseUrl}/subscription?success=true`, `${baseUrl}/subscription?canceled=true`);
      res.json({ url: session.url });
    } catch {
      res.status(500).json({ message: "Failed to create checkout session" });
    }
  });

  app.post('/api/checkout/verify', isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.id);
      if (!user?.stripeCustomerId) return res.json({ subscription: null });
      const stripe = await getUncachableStripeClient();
      const subscriptions = await stripe.subscriptions.list({ customer: user.stripeCustomerId, limit: 1 });
      const valid = subscriptions.data.filter(s => s.status === 'active' || s.status === 'trialing');
      if (valid.length > 0) {
        await storage.updateUserSubscriptionStatus(req.user.id, valid[0].status, valid[0].id);
        return res.json({ subscription: valid[0] });
      }
      await storage.updateUserSubscriptionStatus(req.user.id, "free", null);
      res.json({ subscription: null });
    } catch {
      res.status(500).json({ message: "Failed to verify checkout" });
    }
  });

  app.post('/api/billing-portal', isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.id);
      if (!user?.stripeCustomerId) return res.status(400).json({ message: "No billing account found" });
      const { stripeService } = await import('./stripeService');
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const session = await stripeService.createCustomerPortalSession(user.stripeCustomerId, `${baseUrl}/subscription`);
      res.json({ url: session.url });
    } catch {
      res.status(500).json({ message: "Failed to create billing portal session" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
