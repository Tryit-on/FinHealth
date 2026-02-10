// DatabaseStorage implementation for FinHealth
import {
  users,
  incomeSources,
  expenses,
  budgets,
  goals,
  debts,
  aiConversations,
  assets,
  netWorthSnapshots,
  notifications,
  linkedAccounts,
  bankTransactions,
  bills,
  type User,
  type UpsertUser,
  type IncomeSource,
  type InsertIncomeSource,
  type Expense,
  type InsertExpense,
  type Budget,
  type InsertBudget,
  type Goal,
  type InsertGoal,
  type Debt,
  type InsertDebt,
  type AiConversation,
  type InsertAiConversation,
  type Asset,
  type InsertAsset,
  type NetWorthSnapshot,
  type InsertNetWorthSnapshot,
  type Notification,
  type InsertNotification,
  type LinkedAccount,
  type InsertLinkedAccount,
  type BankTransaction,
  type InsertBankTransaction,
  type Bill,
  type InsertBill,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, gte, lte, sql } from "drizzle-orm";

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Income operations
  getIncomeSources(userId: string): Promise<IncomeSource[]>;
  createIncomeSource(income: InsertIncomeSource): Promise<IncomeSource>;
  deleteIncomeSource(id: string, userId: string): Promise<void>;
  
  // Expense operations
  getExpenses(userId: string): Promise<Expense[]>;
  createExpense(expense: InsertExpense): Promise<Expense>;
  deleteExpense(id: string, userId: string): Promise<void>;
  
  // Budget operations
  getBudgets(userId: string): Promise<Budget[]>;
  createBudget(budget: InsertBudget): Promise<Budget>;
  deleteBudget(id: string, userId: string): Promise<void>;
  
  // Goal operations
  getGoals(userId: string): Promise<Goal[]>;
  createGoal(goal: InsertGoal): Promise<Goal>;
  updateGoalProgress(id: string, userId: string, amount: number): Promise<Goal>;
  deleteGoal(id: string, userId: string): Promise<void>;
  
  // Debt operations
  getDebts(userId: string): Promise<Debt[]>;
  createDebt(debt: InsertDebt): Promise<Debt>;
  deleteDebt(id: string, userId: string): Promise<void>;
  
  // AI Conversation operations
  getAiConversations(userId: string): Promise<AiConversation[]>;
  createAiConversation(conversation: InsertAiConversation): Promise<AiConversation>;
  
  // Asset operations
  getAssets(userId: string): Promise<Asset[]>;
  createAsset(asset: InsertAsset): Promise<Asset>;
  updateAsset(id: string, userId: string, value: number): Promise<Asset>;
  deleteAsset(id: string, userId: string): Promise<void>;
  
  // Net Worth Snapshot operations
  getNetWorthSnapshots(userId: string): Promise<NetWorthSnapshot[]>;
  createNetWorthSnapshot(snapshot: InsertNetWorthSnapshot): Promise<NetWorthSnapshot>;
  getSnapshotForMonth(userId: string, month: string): Promise<NetWorthSnapshot | undefined>;
  
  // Notification operations
  getNotifications(userId: string): Promise<Notification[]>;
  getUnreadNotifications(userId: string): Promise<Notification[]>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationAsRead(id: string, userId: string): Promise<void>;
  markAllNotificationsAsRead(userId: string): Promise<void>;
  
  // Bank Account Linking operations (Stripe Financial Connections)
  getLinkedAccounts(userId: string): Promise<LinkedAccount[]>;
  getLinkedAccountById(id: string, userId: string): Promise<LinkedAccount | undefined>;
  createLinkedAccount(account: InsertLinkedAccount): Promise<LinkedAccount>;
  updateLinkedAccountBalance(id: string, userId: string, currentBalance: number, availableBalance: number): Promise<void>;
  updateLinkedAccountSyncTime(id: string, userId: string): Promise<void>;
  deactivateLinkedAccount(id: string, userId: string): Promise<void>;
  deleteLinkedAccount(id: string, userId: string): Promise<void>;
  getBankTransactions(userId: string, linkedAccountId?: string): Promise<BankTransaction[]>;
  getBankTransactionByProviderId(providerTransactionId: string): Promise<BankTransaction | undefined>;
  createBankTransaction(transaction: InsertBankTransaction): Promise<BankTransaction>;
  markTransactionAsImported(id: string, userId: string, linkedExpenseId: string): Promise<void>;
  
  // Bill Payment Reminder operations
  getBills(userId: string): Promise<Bill[]>;
  getBillById(id: string, userId: string): Promise<Bill | undefined>;
  getUpcomingBills(userId: string, daysAhead: number): Promise<Bill[]>;
  createBill(bill: InsertBill): Promise<Bill>;
  updateBill(id: string, userId: string, data: Partial<InsertBill>): Promise<Bill>;
  markBillAsPaid(id: string, userId: string): Promise<Bill>;
  deleteBill(id: string, userId: string): Promise<void>;

  // Stripe subscription operations
  updateUserStripeCustomerId(userId: string, stripeCustomerId: string): Promise<User>;
  updateUserStripeSubscriptionId(userId: string, stripeSubscriptionId: string): Promise<User>;
  getStripeProducts(): Promise<any[]>;
  getStripeProductsWithPrices(): Promise<any[]>;
  getStripeSubscription(subscriptionId: string): Promise<any>;
}

export class DatabaseStorage implements IStorage {
  // ============================================================================
  // USER OPERATIONS (Required for Replit Auth)
  // ============================================================================
  
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // ============================================================================
  // INCOME OPERATIONS
  // ============================================================================
  
  async getIncomeSources(userId: string): Promise<IncomeSource[]> {
    return await db
      .select()
      .from(incomeSources)
      .where(eq(incomeSources.userId, userId))
      .orderBy(desc(incomeSources.createdAt));
  }

  async createIncomeSource(income: InsertIncomeSource): Promise<IncomeSource> {
    const [created] = await db
      .insert(incomeSources)
      .values(income)
      .returning();
    return created;
  }

  async deleteIncomeSource(id: string, userId: string): Promise<void> {
    await db
      .delete(incomeSources)
      .where(and(eq(incomeSources.id, id), eq(incomeSources.userId, userId)));
  }

  // ============================================================================
  // EXPENSE OPERATIONS
  // ============================================================================
  
  async getExpenses(userId: string): Promise<Expense[]> {
    return await db
      .select()
      .from(expenses)
      .where(eq(expenses.userId, userId))
      .orderBy(desc(expenses.date));
  }

  async createExpense(expense: InsertExpense): Promise<Expense> {
    const [created] = await db
      .insert(expenses)
      .values(expense)
      .returning();
    return created;
  }

  async deleteExpense(id: string, userId: string): Promise<void> {
    await db
      .delete(expenses)
      .where(and(eq(expenses.id, id), eq(expenses.userId, userId)));
  }

  // ============================================================================
  // BUDGET OPERATIONS
  // ============================================================================
  
  async getBudgets(userId: string): Promise<Budget[]> {
    return await db
      .select()
      .from(budgets)
      .where(eq(budgets.userId, userId))
      .orderBy(budgets.category);
  }

  async createBudget(budget: InsertBudget): Promise<Budget> {
    const [created] = await db
      .insert(budgets)
      .values(budget)
      .returning();
    return created;
  }

  async deleteBudget(id: string, userId: string): Promise<void> {
    await db
      .delete(budgets)
      .where(and(eq(budgets.id, id), eq(budgets.userId, userId)));
  }

  // ============================================================================
  // GOAL OPERATIONS
  // ============================================================================
  
  async getGoals(userId: string): Promise<Goal[]> {
    return await db
      .select()
      .from(goals)
      .where(eq(goals.userId, userId))
      .orderBy(goals.isCompleted, desc(goals.createdAt));
  }

  async createGoal(goal: InsertGoal): Promise<Goal> {
    const [created] = await db
      .insert(goals)
      .values(goal)
      .returning();
    return created;
  }

  async updateGoalProgress(id: string, userId: string, amount: number): Promise<Goal> {
    const [goal] = await db
      .select()
      .from(goals)
      .where(and(eq(goals.id, id), eq(goals.userId, userId)));

    if (!goal) {
      throw new Error("Goal not found");
    }

    const newAmount = Number(goal.currentAmount) + amount;
    const isCompleted = newAmount >= Number(goal.targetAmount);

    const [updated] = await db
      .update(goals)
      .set({
        currentAmount: newAmount.toString(),
        isCompleted,
        updatedAt: new Date(),
      })
      .where(and(eq(goals.id, id), eq(goals.userId, userId)))
      .returning();

    return updated;
  }

  async deleteGoal(id: string, userId: string): Promise<void> {
    await db
      .delete(goals)
      .where(and(eq(goals.id, id), eq(goals.userId, userId)));
  }

  // ============================================================================
  // DEBT OPERATIONS
  // ============================================================================
  
  async getDebts(userId: string): Promise<Debt[]> {
    return await db
      .select()
      .from(debts)
      .where(eq(debts.userId, userId))
      .orderBy(debts.isPaidOff, desc(debts.createdAt));
  }

  async createDebt(debt: InsertDebt): Promise<Debt> {
    const [created] = await db
      .insert(debts)
      .values(debt)
      .returning();
    return created;
  }

  async deleteDebt(id: string, userId: string): Promise<void> {
    await db
      .delete(debts)
      .where(and(eq(debts.id, id), eq(debts.userId, userId)));
  }

  // ============================================================================
  // AI CONVERSATION OPERATIONS
  // ============================================================================
  
  async getAiConversations(userId: string): Promise<AiConversation[]> {
    return await db
      .select()
      .from(aiConversations)
      .where(eq(aiConversations.userId, userId))
      .orderBy(aiConversations.createdAt);
  }

  async createAiConversation(conversation: InsertAiConversation): Promise<AiConversation> {
    const [created] = await db
      .insert(aiConversations)
      .values(conversation)
      .returning();
    return created;
  }

  // ============================================================================
  // ASSET OPERATIONS
  // ============================================================================
  
  async getAssets(userId: string): Promise<Asset[]> {
    return await db
      .select()
      .from(assets)
      .where(eq(assets.userId, userId))
      .orderBy(desc(assets.createdAt));
  }

  async createAsset(asset: InsertAsset): Promise<Asset> {
    const [created] = await db
      .insert(assets)
      .values(asset)
      .returning();
    return created;
  }

  async updateAsset(id: string, userId: string, value: number): Promise<Asset> {
    const [updated] = await db
      .update(assets)
      .set({ 
        value: value.toString(),
        updatedAt: new Date()
      })
      .where(and(eq(assets.id, id), eq(assets.userId, userId)))
      .returning();

    return updated;
  }

  async deleteAsset(id: string, userId: string): Promise<void> {
    await db
      .delete(assets)
      .where(and(eq(assets.id, id), eq(assets.userId, userId)));
  }

  // ============================================================================
  // NET WORTH SNAPSHOT OPERATIONS
  // ============================================================================
  
  async getNetWorthSnapshots(userId: string): Promise<NetWorthSnapshot[]> {
    return await db
      .select()
      .from(netWorthSnapshots)
      .where(eq(netWorthSnapshots.userId, userId))
      .orderBy(netWorthSnapshots.month);
  }

  async createNetWorthSnapshot(snapshot: InsertNetWorthSnapshot): Promise<NetWorthSnapshot> {
    const [created] = await db
      .insert(netWorthSnapshots)
      .values(snapshot)
      .onConflictDoUpdate({
        target: [netWorthSnapshots.userId, netWorthSnapshots.month],
        set: {
          netWorth: snapshot.netWorth,
          totalAssets: snapshot.totalAssets,
          totalLiabilities: snapshot.totalLiabilities,
        },
      })
      .returning();
    return created;
  }

  async getSnapshotForMonth(userId: string, month: string): Promise<NetWorthSnapshot | undefined> {
    const [snapshot] = await db
      .select()
      .from(netWorthSnapshots)
      .where(and(
        eq(netWorthSnapshots.userId, userId),
        eq(netWorthSnapshots.month, month)
      ));
    return snapshot;
  }

  // ============================================================================
  // NOTIFICATION OPERATIONS
  // ============================================================================
  
  async getNotifications(userId: string): Promise<Notification[]> {
    return await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
  }

  async getUnreadNotifications(userId: string): Promise<Notification[]> {
    return await db
      .select()
      .from(notifications)
      .where(and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false)
      ))
      .orderBy(desc(notifications.createdAt));
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [created] = await db
      .insert(notifications)
      .values(notification)
      .returning();
    return created;
  }

  async markNotificationAsRead(id: string, userId: string): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(
        eq(notifications.id, id),
        eq(notifications.userId, userId)
      ));
  }

  async markAllNotificationsAsRead(userId: string): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, userId));
  }

  // ============================================================================
  // BANK ACCOUNT LINKING OPERATIONS (Stripe Financial Connections)
  // ============================================================================

  async getLinkedAccounts(userId: string): Promise<LinkedAccount[]> {
    return await db
      .select()
      .from(linkedAccounts)
      .where(eq(linkedAccounts.userId, userId))
      .orderBy(desc(linkedAccounts.createdAt));
  }

  async getLinkedAccountById(id: string, userId: string): Promise<LinkedAccount | undefined> {
    const [account] = await db
      .select()
      .from(linkedAccounts)
      .where(and(eq(linkedAccounts.id, id), eq(linkedAccounts.userId, userId)));
    return account;
  }

  async createLinkedAccount(account: InsertLinkedAccount): Promise<LinkedAccount> {
    const [created] = await db
      .insert(linkedAccounts)
      .values(account)
      .returning();
    return created;
  }

  async updateLinkedAccountBalance(
    id: string,
    userId: string,
    currentBalance: number,
    availableBalance: number
  ): Promise<void> {
    await db
      .update(linkedAccounts)
      .set({
        currentBalance: currentBalance.toString(),
        availableBalance: availableBalance.toString(),
        lastSyncedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(linkedAccounts.id, id), eq(linkedAccounts.userId, userId)));
  }

  async updateLinkedAccountSyncTime(id: string, userId: string): Promise<void> {
    await db
      .update(linkedAccounts)
      .set({
        lastSyncedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(linkedAccounts.id, id), eq(linkedAccounts.userId, userId)));
  }

  async deactivateLinkedAccount(id: string, userId: string): Promise<void> {
    await db
      .update(linkedAccounts)
      .set({
        isActive: false,
        updatedAt: new Date(),
      })
      .where(and(eq(linkedAccounts.id, id), eq(linkedAccounts.userId, userId)));
  }

  async deleteLinkedAccount(id: string, userId: string): Promise<void> {
    await db
      .delete(linkedAccounts)
      .where(and(eq(linkedAccounts.id, id), eq(linkedAccounts.userId, userId)));
  }

  async getBankTransactions(userId: string, linkedAccountId?: string): Promise<BankTransaction[]> {
    if (linkedAccountId) {
      return await db
        .select()
        .from(bankTransactions)
        .where(
          and(
            eq(bankTransactions.userId, userId),
            eq(bankTransactions.linkedAccountId, linkedAccountId)
          )
        )
        .orderBy(desc(bankTransactions.date));
    }
    return await db
      .select()
      .from(bankTransactions)
      .where(eq(bankTransactions.userId, userId))
      .orderBy(desc(bankTransactions.date));
  }

  async getBankTransactionByProviderId(providerTransactionId: string): Promise<BankTransaction | undefined> {
    const [transaction] = await db
      .select()
      .from(bankTransactions)
      .where(eq(bankTransactions.providerTransactionId, providerTransactionId));
    return transaction;
  }

  async createBankTransaction(transaction: InsertBankTransaction): Promise<BankTransaction> {
    const [created] = await db
      .insert(bankTransactions)
      .values(transaction)
      .returning();
    return created;
  }

  async markTransactionAsImported(id: string, userId: string, linkedExpenseId: string): Promise<void> {
    await db
      .update(bankTransactions)
      .set({
        importedToExpenses: true,
        linkedExpenseId,
      })
      .where(and(eq(bankTransactions.id, id), eq(bankTransactions.userId, userId)));
  }

  // ============================================================================
  // BILL PAYMENT REMINDER OPERATIONS
  // ============================================================================

  async getBills(userId: string): Promise<Bill[]> {
    return await db
      .select()
      .from(bills)
      .where(and(eq(bills.userId, userId), eq(bills.isActive, true)))
      .orderBy(bills.dueDate);
  }

  async getBillById(id: string, userId: string): Promise<Bill | undefined> {
    const [bill] = await db
      .select()
      .from(bills)
      .where(and(eq(bills.id, id), eq(bills.userId, userId)));
    return bill;
  }

  async getUpcomingBills(userId: string, daysAhead: number): Promise<Bill[]> {
    const now = new Date();
    const futureDate = new Date();
    futureDate.setDate(now.getDate() + daysAhead);
    
    return await db
      .select()
      .from(bills)
      .where(
        and(
          eq(bills.userId, userId),
          eq(bills.isActive, true),
          gte(bills.dueDate, now),
          lte(bills.dueDate, futureDate)
        )
      )
      .orderBy(bills.dueDate);
  }

  async createBill(bill: InsertBill): Promise<Bill> {
    const [created] = await db.insert(bills).values(bill).returning();
    return created;
  }

  async updateBill(id: string, userId: string, data: Partial<InsertBill>): Promise<Bill> {
    const [updated] = await db
      .update(bills)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(bills.id, id), eq(bills.userId, userId)))
      .returning();
    return updated;
  }

  async markBillAsPaid(id: string, userId: string): Promise<Bill> {
    const bill = await this.getBillById(id, userId);
    if (!bill) {
      throw new Error("Bill not found");
    }

    const now = new Date();
    let nextDueDate = new Date(bill.dueDate);

    // Calculate next due date based on frequency
    switch (bill.frequency) {
      case "weekly":
        nextDueDate.setDate(nextDueDate.getDate() + 7);
        break;
      case "bi-weekly":
        nextDueDate.setDate(nextDueDate.getDate() + 14);
        break;
      case "monthly":
        nextDueDate.setMonth(nextDueDate.getMonth() + 1);
        break;
      case "quarterly":
        nextDueDate.setMonth(nextDueDate.getMonth() + 3);
        break;
      case "semi-annually":
        nextDueDate.setMonth(nextDueDate.getMonth() + 6);
        break;
      case "annually":
        nextDueDate.setFullYear(nextDueDate.getFullYear() + 1);
        break;
      case "one-time":
        // One-time bills get deactivated after payment
        const [deactivated] = await db
          .update(bills)
          .set({
            lastPaidDate: now,
            isActive: false,
            updatedAt: now,
          })
          .where(and(eq(bills.id, id), eq(bills.userId, userId)))
          .returning();
        return deactivated;
    }

    const [updated] = await db
      .update(bills)
      .set({
        lastPaidDate: now,
        dueDate: nextDueDate,
        updatedAt: now,
      })
      .where(and(eq(bills.id, id), eq(bills.userId, userId)))
      .returning();
    return updated;
  }

  async deleteBill(id: string, userId: string): Promise<void> {
    await db
      .delete(bills)
      .where(and(eq(bills.id, id), eq(bills.userId, userId)));
  }

  // ============================================================================
  // STRIPE SUBSCRIPTION OPERATIONS
  // ============================================================================

  async updateUserStripeCustomerId(userId: string, stripeCustomerId: string): Promise<User> {
    const [updated] = await db
      .update(users)
      .set({ stripeCustomerId, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  }

  async updateUserStripeSubscriptionId(userId: string, stripeSubscriptionId: string): Promise<User> {
    const [updated] = await db
      .update(users)
      .set({ stripeSubscriptionId, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  }

  async getStripeProducts(): Promise<any[]> {
    const result = await db.execute(
      sql`SELECT * FROM stripe.products WHERE active = true ORDER BY name`
    );
    return result.rows;
  }

  async getStripeProductsWithPrices(): Promise<any[]> {
    const result = await db.execute(
      sql`
        SELECT 
          p.id as product_id,
          p.name as product_name,
          p.description as product_description,
          p.active as product_active,
          p.metadata as product_metadata,
          pr.id as price_id,
          pr.unit_amount,
          pr.currency,
          pr.recurring,
          pr.active as price_active,
          pr.metadata as price_metadata
        FROM stripe.products p
        LEFT JOIN stripe.prices pr ON pr.product = p.id AND pr.active = true
        WHERE p.active = true
        ORDER BY p.name, pr.unit_amount
      `
    );
    return result.rows;
  }

  async getStripeSubscription(subscriptionId: string): Promise<any> {
    const result = await db.execute(
      sql`SELECT * FROM stripe.subscriptions WHERE id = ${subscriptionId}`
    );
    return result.rows[0] || null;
  }
}

export const storage = new DatabaseStorage();
