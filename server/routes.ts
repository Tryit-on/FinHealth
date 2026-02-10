// API Routes for FinHealth Financial Dashboard
import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { getFinancialAdvice } from "./openai";
import { getUncachableStripeClient, getStripePublishableKey } from "./stripeClient";
import { 
  insertIncomeSourceSchema,
  insertExpenseSchema,
  insertBudgetSchema,
  insertGoalSchema,
  insertDebtSchema,
  insertLinkedAccountSchema,
  insertBillSchema,
} from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware setup
  await setupAuth(app);

  // ============================================================================
  // AUTH ROUTES
  // ============================================================================
  
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // ============================================================================
  // INCOME ROUTES
  // ============================================================================
  
  app.get('/api/income', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const incomeSources = await storage.getIncomeSources(userId);
      res.json(incomeSources);
    } catch (error) {
      console.error("Error fetching income sources:", error);
      res.status(500).json({ message: "Failed to fetch income sources" });
    }
  });

  app.post('/api/income', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validatedData = insertIncomeSourceSchema.parse({
        ...req.body,
        userId,
      });
      const created = await storage.createIncomeSource(validatedData);
      res.json(created);
    } catch (error) {
      console.error("Error creating income source:", error);
      if (error instanceof Error && error.name === "ZodError") {
        res.status(400).json({ message: "Validation failed", errors: error });
      } else {
        res.status(400).json({ message: "Invalid data" });
      }
    }
  });

  app.delete('/api/income/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      await storage.deleteIncomeSource(id, userId);
      res.json({ message: "Income source deleted" });
    } catch (error) {
      console.error("Error deleting income source:", error);
      res.status(500).json({ message: "Failed to delete income source" });
    }
  });

  // ============================================================================
  // EXPENSE ROUTES
  // ============================================================================
  
  app.get('/api/expenses', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const expenses = await storage.getExpenses(userId);
      res.json(expenses);
    } catch (error) {
      console.error("Error fetching expenses:", error);
      res.status(500).json({ message: "Failed to fetch expenses" });
    }
  });

  app.post('/api/expenses', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      // Convert date string to Date object before validation
      const requestData = {
        ...req.body,
        userId,
        date: req.body.date ? new Date(req.body.date) : undefined,
      };
      const validatedData = insertExpenseSchema.parse(requestData);
      const created = await storage.createExpense(validatedData);
      
      // Check if this expense exceeds any budget
      const budgets = await storage.getBudgets(userId);
      const categoryBudget = budgets.find(b => b.category === created.category);
      
      if (categoryBudget) {
        // Calculate current month spending for this category
        const expenses = await storage.getExpenses(userId);
        const now = new Date();
        const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        
        const categoryExpenses = expenses.filter(expense => {
          const expenseDate = new Date(expense.date);
          return expense.category === created.category &&
                 expenseDate >= currentMonthStart &&
                 expenseDate <= currentMonthEnd;
        });
        
        const totalSpent = categoryExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
        const budgetLimit = Number(categoryBudget.monthlyLimit);
        const warningThreshold = budgetLimit * (Number(categoryBudget.alertThreshold) / 100);
        
        // Check for existing notifications for this budget
        const existingNotifications = await storage.getNotifications(userId);
        const hasExceededNotification = existingNotifications.some(
          n => n.relatedEntityId === categoryBudget.id && n.type === "budget_exceeded" && !n.isRead
        );
        const hasWarningNotification = existingNotifications.some(
          n => n.relatedEntityId === categoryBudget.id && n.type === "budget_warning" && !n.isRead
        );
        
        // Create notification only if one doesn't already exist
        if (totalSpent >= budgetLimit && !hasExceededNotification) {
          await storage.createNotification({
            userId,
            type: "budget_exceeded",
            message: `Budget exceeded for ${created.category}! Spent $${totalSpent.toFixed(2)} of $${budgetLimit.toFixed(2)} this month.`,
            isRead: false,
            relatedEntityId: categoryBudget.id,
          });
        } else if (totalSpent >= warningThreshold && !hasWarningNotification && !hasExceededNotification) {
          await storage.createNotification({
            userId,
            type: "budget_warning",
            message: `Warning: You've spent $${totalSpent.toFixed(2)} of $${budgetLimit.toFixed(2)} on ${created.category} this month.`,
            isRead: false,
            relatedEntityId: categoryBudget.id,
          });
        }
      }
      
      res.json(created);
    } catch (error) {
      console.error("Error creating expense:", error);
      if (error instanceof Error && error.name === "ZodError") {
        res.status(400).json({ message: "Validation failed", errors: error });
      } else {
        res.status(400).json({ message: "Invalid data" });
      }
    }
  });

  app.delete('/api/expenses/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      await storage.deleteExpense(id, userId);
      res.json({ message: "Expense deleted" });
    } catch (error) {
      console.error("Error deleting expense:", error);
      res.status(500).json({ message: "Failed to delete expense" });
    }
  });

  // ============================================================================
  // BUDGET ROUTES
  // ============================================================================
  
  app.get('/api/budgets', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const budgets = await storage.getBudgets(userId);
      const expenses = await storage.getExpenses(userId);
      
      // Calculate current month spending for each budget category
      const now = new Date();
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      
      const budgetsWithSpending = budgets.map(budget => {
        const categoryExpenses = expenses.filter(expense => {
          const expenseDate = new Date(expense.date);
          return expense.category === budget.category &&
                 expenseDate >= currentMonthStart &&
                 expenseDate <= currentMonthEnd;
        });
        
        const spent = categoryExpenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
        const percentageUsed = (spent / Number(budget.monthlyLimit)) * 100;
        
        return {
          ...budget,
          spent,
          percentageUsed,
        };
      });
      
      res.json(budgetsWithSpending);
    } catch (error) {
      console.error("Error fetching budgets:", error);
      res.status(500).json({ message: "Failed to fetch budgets" });
    }
  });

  app.post('/api/budgets', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validatedData = insertBudgetSchema.parse({
        ...req.body,
        userId,
      });
      const created = await storage.createBudget(validatedData);
      res.json(created);
    } catch (error) {
      console.error("Error creating budget:", error);
      res.status(400).json({ message: "Invalid data" });
    }
  });

  app.delete('/api/budgets/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      await storage.deleteBudget(id, userId);
      res.json({ message: "Budget deleted" });
    } catch (error) {
      console.error("Error deleting budget:", error);
      res.status(500).json({ message: "Failed to delete budget" });
    }
  });

  // ============================================================================
  // GOAL ROUTES
  // ============================================================================
  
  app.get('/api/goals', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const goals = await storage.getGoals(userId);
      res.json(goals);
    } catch (error) {
      console.error("Error fetching goals:", error);
      res.status(500).json({ message: "Failed to fetch goals" });
    }
  });

  app.post('/api/goals', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validatedData = insertGoalSchema.parse({
        ...req.body,
        userId,
      });
      const created = await storage.createGoal(validatedData);
      res.json(created);
    } catch (error) {
      console.error("Error creating goal:", error);
      res.status(400).json({ message: "Invalid data" });
    }
  });

  app.post('/api/goals/:id/contribute', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      const { amount } = req.body;
      
      if (typeof amount !== 'number' || amount <= 0) {
        return res.status(400).json({ message: "Invalid contribution amount" });
      }
      
      const updated = await storage.updateGoalProgress(id, userId, amount);
      res.json(updated);
    } catch (error) {
      console.error("Error updating goal:", error);
      res.status(500).json({ message: "Failed to update goal" });
    }
  });

  app.delete('/api/goals/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      await storage.deleteGoal(id, userId);
      res.json({ message: "Goal deleted" });
    } catch (error) {
      console.error("Error deleting goal:", error);
      res.status(500).json({ message: "Failed to delete goal" });
    }
  });

  // ============================================================================
  // DEBT ROUTES
  // ============================================================================
  
  app.get('/api/debts', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const debts = await storage.getDebts(userId);
      res.json(debts);
    } catch (error) {
      console.error("Error fetching debts:", error);
      res.status(500).json({ message: "Failed to fetch debts" });
    }
  });

  app.post('/api/debts', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validatedData = insertDebtSchema.parse({
        ...req.body,
        userId,
      });
      const created = await storage.createDebt(validatedData);
      res.json(created);
    } catch (error) {
      console.error("Error creating debt:", error);
      res.status(400).json({ message: "Invalid data" });
    }
  });

  app.delete('/api/debts/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      await storage.deleteDebt(id, userId);
      res.json({ message: "Debt deleted" });
    } catch (error) {
      console.error("Error deleting debt:", error);
      res.status(500).json({ message: "Failed to delete debt" });
    }
  });

  // ============================================================================
  // AI ADVISOR ROUTES
  // ============================================================================
  
  app.get('/api/advisor', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const conversations = await storage.getAiConversations(userId);
      res.json(conversations);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ message: "Failed to fetch conversations" });
    }
  });

  app.post('/api/advisor', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { message } = req.body;
      
      if (!message || typeof message !== 'string') {
        return res.status(400).json({ message: "Invalid message" });
      }
      
      // Get user's financial data for context
      const [incomeSources, expenses, goals, debts] = await Promise.all([
        storage.getIncomeSources(userId),
        storage.getExpenses(userId),
        storage.getGoals(userId),
        storage.getDebts(userId),
      ]);
      
      // Calculate financial metrics
      const totalIncome = incomeSources.reduce((sum, source) => {
        if (!source.isActive) return sum;
        const amount = Number(source.amount);
        if (source.frequency === 'monthly') return sum + amount;
        if (source.frequency === 'yearly') return sum + amount / 12;
        return sum;
      }, 0);
      
      const now = new Date();
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const totalExpenses = expenses
        .filter(e => new Date(e.date) >= currentMonthStart)
        .reduce((sum, expense) => sum + Number(expense.amount), 0);
      
      const totalDebt = debts.reduce((sum, debt) => sum + Number(debt.currentBalance), 0);
      const activeGoals = goals.filter(g => !g.isCompleted).length;
      const netWorth = totalIncome - totalExpenses - totalDebt;
      
      // Get AI advice
      const response = await getFinancialAdvice(message, {
        totalIncome,
        totalExpenses,
        netWorth,
        activeGoals,
        totalDebt,
      });
      
      // Save conversation
      const conversation = await storage.createAiConversation({
        userId,
        message,
        response,
      });
      
      res.json(conversation);
    } catch (error) {
      console.error("Error getting financial advice:", error);
      res.status(500).json({ message: "Failed to get financial advice" });
    }
  });

  // ============================================================================
  // DASHBOARD & ANALYTICS ROUTES
  // ============================================================================
  
  app.get('/api/dashboard', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      const [incomeSources, expenses, goals, debts, assets] = await Promise.all([
        storage.getIncomeSources(userId),
        storage.getExpenses(userId),
        storage.getGoals(userId),
        storage.getDebts(userId),
        storage.getAssets(userId),
      ]);
      
      // Calculate total monthly income
      const totalIncome = incomeSources.reduce((sum, source) => {
        if (!source.isActive) return sum;
        const amount = Number(source.amount);
        if (source.frequency === 'monthly') return sum + amount;
        if (source.frequency === 'yearly') return sum + amount / 12;
        return sum;
      }, 0);
      
      // Calculate current month expenses
      const now = new Date();
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const currentMonthExpenses = expenses.filter(e => new Date(e.date) >= currentMonthStart);
      const totalExpenses = currentMonthExpenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
      
      // Calculate net worth (total assets - total liabilities)
      const totalAssets = assets.reduce((sum, asset) => sum + Number(asset.value), 0);
      const totalDebt = debts.reduce((sum, debt) => sum + Number(debt.currentBalance), 0);
      const netWorth = totalAssets - totalDebt;
      
      // Active goals count
      const activeGoalsCount = goals.filter(g => !g.isCompleted).length;
      
      // Expense breakdown by category
      const monthlyExpensesByCategory = currentMonthExpenses.reduce((acc, expense) => {
        const existing = acc.find(item => item.category === expense.category);
        if (existing) {
          existing.amount += Number(expense.amount);
        } else {
          acc.push({ category: expense.category, amount: Number(expense.amount) });
        }
        return acc;
      }, [] as { category: string; amount: number }[]);
      
      // Recent transactions
      const recentTransactions = [
        ...expenses.slice(0, 5).map(e => ({
          id: e.id,
          description: e.description,
          amount: Number(e.amount),
          date: e.date,
          type: 'expense' as const,
        })),
      ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 10);
      
      // Net worth history - get snapshots from database
      const snapshots = await storage.getNetWorthSnapshots(userId);
      const netWorthHistory = snapshots.map(snapshot => ({
        month: new Date(snapshot.month + '-01').toLocaleDateString('en-US', { month: 'short' }),
        netWorth: Number(snapshot.netWorth),
      }));
      
      // If no snapshots exist, create one for current month
      if (snapshots.length === 0 && (totalAssets > 0 || totalDebt > 0)) {
        const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        await storage.createNetWorthSnapshot({
          userId,
          month,
          netWorth: netWorth.toString(),
          totalAssets: totalAssets.toString(),
          totalLiabilities: totalDebt.toString(),
        });
        netWorthHistory.push({
          month: now.toLocaleDateString('en-US', { month: 'short' }),
          netWorth: netWorth,
        });
      }
      
      res.json({
        totalIncome,
        totalExpenses,
        netWorth,
        activeGoalsCount,
        monthlyExpensesByCategory,
        recentTransactions,
        netWorthHistory,
      });
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      res.status(500).json({ message: "Failed to fetch dashboard data" });
    }
  });

  // ========================================================================
  // ASSET ROUTES
  // ========================================================================
  
  app.get('/api/assets', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const assets = await storage.getAssets(userId);
      res.json(assets);
    } catch (error) {
      console.error("Error fetching assets:", error);
      res.status(500).json({ message: "Failed to fetch assets" });
    }
  });

  app.post('/api/assets', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { name, category, value, description } = req.body;
      
      const asset = await storage.createAsset({
        userId,
        name,
        category,
        value,
        description,
      });
      
      res.status(201).json(asset);
    } catch (error) {
      console.error("Error creating asset:", error);
      res.status(500).json({ message: "Failed to create asset" });
    }
  });

  app.patch('/api/assets/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      const { value } = req.body;
      
      const updated = await storage.updateAsset(id, userId, Number(value));
      res.json(updated);
    } catch (error) {
      console.error("Error updating asset:", error);
      res.status(500).json({ message: "Failed to update asset" });
    }
  });

  app.delete('/api/assets/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      
      await storage.deleteAsset(id, userId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting asset:", error);
      res.status(500).json({ message: "Failed to delete asset" });
    }
  });

  // ========================================================================
  // NET WORTH SNAPSHOT ROUTES
  // ========================================================================
  
  app.get('/api/snapshots', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const snapshots = await storage.getNetWorthSnapshots(userId);
      res.json(snapshots);
    } catch (error) {
      console.error("Error fetching snapshots:", error);
      res.status(500).json({ message: "Failed to fetch snapshots" });
    }
  });

  app.post('/api/snapshots/generate', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      // Get current month in YYYY-MM format
      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      
      // Calculate current net worth
      const [assets, debts] = await Promise.all([
        storage.getAssets(userId),
        storage.getDebts(userId),
      ]);
      
      const totalAssets = assets.reduce((sum, asset) => sum + Number(asset.value), 0);
      const totalLiabilities = debts.reduce((sum, debt) => sum + Number(debt.currentBalance), 0);
      const netWorth = totalAssets - totalLiabilities;
      
      // Create or update snapshot for this month
      const snapshot = await storage.createNetWorthSnapshot({
        userId,
        month,
        netWorth: netWorth.toString(),
        totalAssets: totalAssets.toString(),
        totalLiabilities: totalLiabilities.toString(),
      });
      
      res.json(snapshot);
    } catch (error) {
      console.error("Error generating snapshot:", error);
      res.status(500).json({ message: "Failed to generate snapshot" });
    }
  });

  // ========================================================================
  // NOTIFICATION ROUTES
  // ========================================================================
  
  app.get('/api/notifications', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const notifications = await storage.getNotifications(userId);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  app.get('/api/notifications/unread', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const notifications = await storage.getUnreadNotifications(userId);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching unread notifications:", error);
      res.status(500).json({ message: "Failed to fetch unread notifications" });
    }
  });

  app.patch('/api/notifications/:id/read', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      await storage.markNotificationAsRead(id, userId);
      res.json({ message: "Notification marked as read" });
    } catch (error) {
      console.error("Error marking notification as read:", error);
      res.status(500).json({ message: "Failed to mark notification as read" });
    }
  });

  app.patch('/api/notifications/read-all', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      await storage.markAllNotificationsAsRead(userId);
      res.json({ message: "All notifications marked as read" });
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
      res.status(500).json({ message: "Failed to mark all notifications as read" });
    }
  });

  app.get('/api/reports', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      const [incomeSources, expenses] = await Promise.all([
        storage.getIncomeSources(userId),
        storage.getExpenses(userId),
      ]);
      
      // Calculate monthly income
      const monthlyIncome = incomeSources.reduce((sum, source) => {
        if (!source.isActive) return sum;
        const amount = Number(source.amount);
        if (source.frequency === 'monthly') return sum + amount;
        if (source.frequency === 'yearly') return sum + amount / 12;
        return sum;
      }, 0);
      
      // Generate last 6 months of reports
      const now = new Date();
      const reports = [];
      
      for (let i = 5; i >= 0; i--) {
        const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
        const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);
        
        const monthExpenses = expenses.filter(e => {
          const expenseDate = new Date(e.date);
          return expenseDate >= monthStart && expenseDate <= monthEnd;
        });
        
        const totalExpenses = monthExpenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
        const savings = monthlyIncome - totalExpenses;
        const netChange = savings;
        
        reports.push({
          month: monthDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
          income: monthlyIncome,
          expenses: totalExpenses,
          savings,
          netChange,
        });
      }
      
      res.json(reports);
    } catch (error) {
      console.error("Error fetching reports:", error);
      res.status(500).json({ message: "Failed to fetch reports" });
    }
  });

  // ============================================================================
  // BANK ACCOUNT LINKING ROUTES (Stripe Financial Connections)
  // ============================================================================

  // Get Stripe publishable key for frontend
  app.get('/api/stripe/publishable-key', isAuthenticated, async (req: any, res) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ publishableKey });
    } catch (error) {
      console.error("Error fetching Stripe publishable key:", error);
      res.status(500).json({ message: "Failed to fetch Stripe configuration" });
    }
  });

  // Create Financial Connections session
  app.post('/api/bank-accounts/create-session', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const stripe = await getUncachableStripeClient();
      
      // Create a Financial Connections session
      const session = await stripe.financialConnections.sessions.create({
        account_holder: {
          type: 'customer',
          customer: undefined, // Will create customer if needed
        },
        permissions: ['balances', 'transactions'],
        filters: {
          countries: ['US'],
        },
      });

      res.json({ 
        clientSecret: session.client_secret,
        sessionId: session.id 
      });
    } catch (error) {
      console.error("Error creating Financial Connections session:", error);
      res.status(500).json({ message: "Failed to create bank connection session" });
    }
  });

  // Exchange session for linked accounts
  app.post('/api/bank-accounts/link', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { sessionId, accountIds } = req.body;

      if (!accountIds || !Array.isArray(accountIds) || accountIds.length === 0) {
        return res.status(400).json({ message: "No accounts selected" });
      }

      const stripe = await getUncachableStripeClient();
      const linkedAccounts = [];

      for (const accountId of accountIds) {
        // Get account details from Stripe
        const account = await stripe.financialConnections.accounts.retrieve(accountId);
        
        // Store in our database
        const balance = account.balance as any;
        const linkedAccount = await storage.createLinkedAccount({
          userId,
          provider: "stripe",
          providerAccountId: account.id,
          institutionName: account.institution_name || "Unknown Bank",
          accountName: account.display_name || account.last4 || "Account",
          accountType: account.subcategory || account.category || "checking",
          accountSubtype: account.subcategory || null,
          mask: account.last4 || null,
          currentBalance: balance?.current ? (Number(balance.current) / 100).toString() : null,
          availableBalance: balance?.cash?.available ? (Number(balance.cash.available) / 100).toString() : null,
          isActive: true,
          lastSyncedAt: new Date(),
        });

        linkedAccounts.push(linkedAccount);
      }

      res.json({ linkedAccounts });
    } catch (error) {
      console.error("Error linking bank accounts:", error);
      res.status(500).json({ message: "Failed to link bank accounts" });
    }
  });

  // Get linked accounts
  app.get('/api/bank-accounts', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const accounts = await storage.getLinkedAccounts(userId);
      res.json(accounts);
    } catch (error) {
      console.error("Error fetching linked accounts:", error);
      res.status(500).json({ message: "Failed to fetch linked accounts" });
    }
  });

  // Sync account balances
  app.post('/api/bank-accounts/:id/sync', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;

      const account = await storage.getLinkedAccountById(id, userId);
      if (!account) {
        return res.status(404).json({ message: "Account not found" });
      }

      const stripe = await getUncachableStripeClient();
      
      // Refresh balances from Stripe
      const stripeAccount = await stripe.financialConnections.accounts.retrieve(account.providerAccountId);
      const balance = stripeAccount.balance as any;
      
      await storage.updateLinkedAccountBalance(
        id,
        userId,
        balance?.current ? Number(balance.current) / 100 : 0,
        balance?.cash?.available ? Number(balance.cash.available) / 100 : 0
      );

      const updatedAccount = await storage.getLinkedAccountById(id, userId);
      res.json(updatedAccount);
    } catch (error) {
      console.error("Error syncing account:", error);
      res.status(500).json({ message: "Failed to sync account" });
    }
  });

  // Get transactions for a linked account
  app.get('/api/bank-accounts/:id/transactions', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;

      const account = await storage.getLinkedAccountById(id, userId);
      if (!account) {
        return res.status(404).json({ message: "Account not found" });
      }

      const transactions = await storage.getBankTransactions(userId, id);
      res.json(transactions);
    } catch (error) {
      console.error("Error fetching transactions:", error);
      res.status(500).json({ message: "Failed to fetch transactions" });
    }
  });

  // Sync transactions from Stripe
  app.post('/api/bank-accounts/:id/sync-transactions', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;

      const account = await storage.getLinkedAccountById(id, userId);
      if (!account) {
        return res.status(404).json({ message: "Account not found" });
      }

      const stripe = await getUncachableStripeClient();
      
      // Fetch transactions from Stripe Financial Connections
      const transactions = await stripe.financialConnections.transactions.list({
        account: account.providerAccountId,
        limit: 100,
      });

      const syncedTransactions = [];
      for (const txn of transactions.data) {
        // Check if we already have this transaction
        const existing = await storage.getBankTransactionByProviderId(txn.id);
        if (existing) continue;

        const txnData = txn as any;
        const bankTransaction = await storage.createBankTransaction({
          userId,
          linkedAccountId: id,
          providerTransactionId: txn.id,
          amount: (txn.amount / 100).toString(),
          date: new Date(txn.transacted_at * 1000),
          description: txn.description,
          merchantName: null,
          category: txnData.category || null,
          status: txn.status,
          transactionType: txn.amount < 0 ? 'debit' : 'credit',
          isoCurrencyCode: txn.currency?.toUpperCase() || 'USD',
          importedToExpenses: false,
        });

        syncedTransactions.push(bankTransaction);
      }

      await storage.updateLinkedAccountSyncTime(id, userId);

      res.json({ 
        message: `Synced ${syncedTransactions.length} new transactions`,
        transactions: syncedTransactions 
      });
    } catch (error) {
      console.error("Error syncing transactions:", error);
      res.status(500).json({ message: "Failed to sync transactions" });
    }
  });

  // Import transaction as expense
  app.post('/api/bank-transactions/:id/import', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      const { category } = req.body;

      const transactions = await storage.getBankTransactions(userId);
      const transaction = transactions.find(t => t.id === id);
      
      if (!transaction) {
        return res.status(404).json({ message: "Transaction not found" });
      }

      if (transaction.importedToExpenses) {
        return res.status(400).json({ message: "Transaction already imported" });
      }

      // Create expense from transaction
      const expense = await storage.createExpense({
        userId,
        category: category || "Other",
        description: transaction.description,
        amount: Math.abs(Number(transaction.amount)).toString(),
        date: new Date(transaction.date),
        isRecurring: false,
      });

      // Mark transaction as imported
      await storage.markTransactionAsImported(id, userId, expense.id);

      res.json({ expense });
    } catch (error) {
      console.error("Error importing transaction:", error);
      res.status(500).json({ message: "Failed to import transaction" });
    }
  });

  // Deactivate linked account
  app.delete('/api/bank-accounts/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;

      const account = await storage.getLinkedAccountById(id, userId);
      if (!account) {
        return res.status(404).json({ message: "Account not found" });
      }

      await storage.deactivateLinkedAccount(id, userId);
      res.json({ message: "Account disconnected" });
    } catch (error) {
      console.error("Error disconnecting account:", error);
      res.status(500).json({ message: "Failed to disconnect account" });
    }
  });

  // ============================================================================
  // BILL PAYMENT REMINDER ROUTES
  // ============================================================================

  // Get all bills for user
  app.get('/api/bills', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const bills = await storage.getBills(userId);
      res.json(bills);
    } catch (error) {
      console.error("Error fetching bills:", error);
      res.status(500).json({ message: "Failed to fetch bills" });
    }
  });

  // Get upcoming bills (next X days)
  app.get('/api/bills/upcoming', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const daysAhead = parseInt(req.query.days as string) || 7;
      const bills = await storage.getUpcomingBills(userId, daysAhead);
      res.json(bills);
    } catch (error) {
      console.error("Error fetching upcoming bills:", error);
      res.status(500).json({ message: "Failed to fetch upcoming bills" });
    }
  });

  // Create a new bill
  app.post('/api/bills', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const requestData = {
        ...req.body,
        userId,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined,
        lastPaidDate: req.body.lastPaidDate ? new Date(req.body.lastPaidDate) : undefined,
      };
      const validatedData = insertBillSchema.parse(requestData);
      const created = await storage.createBill(validatedData);
      res.json(created);
    } catch (error) {
      console.error("Error creating bill:", error);
      if (error instanceof Error && error.name === "ZodError") {
        res.status(400).json({ message: "Validation failed", errors: error });
      } else {
        res.status(400).json({ message: "Invalid data" });
      }
    }
  });

  // Update a bill
  app.patch('/api/bills/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      
      const bill = await storage.getBillById(id, userId);
      if (!bill) {
        return res.status(404).json({ message: "Bill not found" });
      }

      const updateData = {
        ...req.body,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined,
        lastPaidDate: req.body.lastPaidDate ? new Date(req.body.lastPaidDate) : undefined,
      };
      
      const updated = await storage.updateBill(id, userId, updateData);
      res.json(updated);
    } catch (error) {
      console.error("Error updating bill:", error);
      res.status(500).json({ message: "Failed to update bill" });
    }
  });

  // Mark a bill as paid
  app.post('/api/bills/:id/pay', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      
      const bill = await storage.getBillById(id, userId);
      if (!bill) {
        return res.status(404).json({ message: "Bill not found" });
      }

      const updated = await storage.markBillAsPaid(id, userId);
      res.json(updated);
    } catch (error) {
      console.error("Error marking bill as paid:", error);
      res.status(500).json({ message: "Failed to mark bill as paid" });
    }
  });

  // Delete a bill
  app.delete('/api/bills/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      
      const bill = await storage.getBillById(id, userId);
      if (!bill) {
        return res.status(404).json({ message: "Bill not found" });
      }

      await storage.deleteBill(id, userId);
      res.json({ message: "Bill deleted" });
    } catch (error) {
      console.error("Error deleting bill:", error);
      res.status(500).json({ message: "Failed to delete bill" });
    }
  });

  // Check for upcoming bill reminders and create notifications
  app.post('/api/bills/check-reminders', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // Get all active bills
      const bills = await storage.getBills(userId);
      const notifications = [];

      for (const bill of bills) {
        const dueDate = new Date(bill.dueDate);
        dueDate.setHours(0, 0, 0, 0);
        
        const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        // Skip bills that have already been paid this cycle (auto-pay handled separately)
        if (bill.isAutoPay) continue;

        if (daysUntilDue < 0) {
          // Bill is overdue
          const notification = await storage.createNotification({
            userId,
            type: "bill_overdue",
            message: `${bill.name} bill of $${Number(bill.amount).toFixed(2)} was due ${Math.abs(daysUntilDue)} day(s) ago!`,
            isRead: false,
            relatedEntityId: bill.id,
          });
          notifications.push(notification);
        } else if (daysUntilDue === 0) {
          // Bill is due today
          const notification = await storage.createNotification({
            userId,
            type: "bill_due_today",
            message: `${bill.name} bill of $${Number(bill.amount).toFixed(2)} is due today!`,
            isRead: false,
            relatedEntityId: bill.id,
          });
          notifications.push(notification);
        } else if (daysUntilDue <= 3) {
          // Bill is due within 3 days
          const notification = await storage.createNotification({
            userId,
            type: "bill_due_soon",
            message: `${bill.name} bill of $${Number(bill.amount).toFixed(2)} is due in ${daysUntilDue} day(s).`,
            isRead: false,
            relatedEntityId: bill.id,
          });
          notifications.push(notification);
        } else if (daysUntilDue <= 7) {
          // Bill is due within 7 days
          const notification = await storage.createNotification({
            userId,
            type: "bill_due_soon",
            message: `${bill.name} bill of $${Number(bill.amount).toFixed(2)} is due in ${daysUntilDue} days.`,
            isRead: false,
            relatedEntityId: bill.id,
          });
          notifications.push(notification);
        }
      }

      res.json({ notifications, count: notifications.length });
    } catch (error) {
      console.error("Error checking bill reminders:", error);
      res.status(500).json({ message: "Failed to check bill reminders" });
    }
  });

  // ============================================================================
  // STRIPE SUBSCRIPTION ROUTES
  // ============================================================================

  app.get('/api/subscription', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user?.stripeSubscriptionId) {
        return res.json({ subscription: null });
      }

      const subscription = await storage.getStripeSubscription(user.stripeSubscriptionId);
      res.json({ subscription });
    } catch (error) {
      console.error("Error fetching subscription:", error);
      res.status(500).json({ message: "Failed to fetch subscription" });
    }
  });

  app.get('/api/products-with-prices', isAuthenticated, async (req: any, res) => {
    try {
      const rows = await storage.getStripeProductsWithPrices();

      const productsMap = new Map();
      for (const row of rows) {
        if (!productsMap.has(row.product_id)) {
          productsMap.set(row.product_id, {
            id: row.product_id,
            name: row.product_name,
            description: row.product_description,
            active: row.product_active,
            metadata: row.product_metadata,
            prices: [],
          });
        }
        if (row.price_id) {
          productsMap.get(row.product_id).prices.push({
            id: row.price_id,
            unit_amount: row.unit_amount,
            currency: row.currency,
            recurring: row.recurring,
            active: row.price_active,
            metadata: row.price_metadata,
          });
        }
      }

      res.json({ data: Array.from(productsMap.values()) });
    } catch (error) {
      console.error("Error fetching products:", error);
      res.status(500).json({ message: "Failed to fetch products" });
    }
  });

  app.post('/api/checkout', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const { priceId } = req.body;

      if (!priceId) {
        return res.status(400).json({ message: "Price ID is required" });
      }

      const { stripeService } = await import('./stripeService');

      let customerId = user?.stripeCustomerId;
      if (!customerId) {
        const customer = await stripeService.createCustomer(user?.email || '', userId);
        await storage.updateUserStripeCustomerId(userId, customer.id);
        customerId = customer.id;
      }

      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const session = await stripeService.createCheckoutSession(
        customerId,
        priceId,
        `${baseUrl}/subscription?success=true`,
        `${baseUrl}/subscription?canceled=true`
      );

      res.json({ url: session.url });
    } catch (error) {
      console.error("Error creating checkout session:", error);
      res.status(500).json({ message: "Failed to create checkout session" });
    }
  });

  app.post('/api/checkout/verify', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user?.stripeCustomerId) {
        return res.json({ subscription: null });
      }

      const stripe = await getUncachableStripeClient();
      const subscriptions = await stripe.subscriptions.list({
        customer: user.stripeCustomerId,
        limit: 1,
      });

      const validSubscriptions = subscriptions.data.filter(
        (s) => s.status === 'active' || s.status === 'trialing'
      );

      if (validSubscriptions.length > 0) {
        const subscription = validSubscriptions[0];
        await storage.updateUserStripeSubscriptionId(userId, subscription.id);
        return res.json({ subscription });
      }

      res.json({ subscription: null });
    } catch (error) {
      console.error("Error verifying checkout:", error);
      res.status(500).json({ message: "Failed to verify checkout" });
    }
  });

  app.post('/api/billing-portal', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user?.stripeCustomerId) {
        return res.status(400).json({ message: "No billing account found" });
      }

      const { stripeService } = await import('./stripeService');
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const session = await stripeService.createCustomerPortalSession(
        user.stripeCustomerId,
        `${baseUrl}/subscription`
      );

      res.json({ url: session.url });
    } catch (error) {
      console.error("Error creating billing portal session:", error);
      res.status(500).json({ message: "Failed to create billing portal session" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
