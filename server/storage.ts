// DatabaseStorage implementation for FinHealth UK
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
  truelayerConnections,
  isaAccounts,
  pensionAccounts,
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
  type TruelayerConnection,
  type InsertTruelayerConnection,
  type IsaAccount,
  type InsertIsaAccount,
  type PensionAccount,
  type InsertPensionAccount,
  type Bill,
  type InsertBill,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, gte, lte } from "drizzle-orm";

export class DatabaseStorage {
  // ============================================================================
  // USER OPERATIONS
  // ============================================================================

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(data: { email: string; password: string; firstName?: string | null; lastName?: string | null }): Promise<User> {
    const [user] = await db.insert(users).values(data).returning();
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db.insert(users).values(userData).onConflictDoUpdate({
      target: users.id,
      set: { ...userData, updatedAt: new Date() },
    }).returning();
    return user;
  }

  async updateUserStripeCustomerId(userId: string, stripeCustomerId: string): Promise<User> {
    const [updated] = await db.update(users).set({ stripeCustomerId, updatedAt: new Date() }).where(eq(users.id, userId)).returning();
    return updated;
  }

  async updateUserStripeSubscriptionId(userId: string, stripeSubscriptionId: string): Promise<User> {
    const [updated] = await db.update(users).set({ stripeSubscriptionId, updatedAt: new Date() }).where(eq(users.id, userId)).returning();
    return updated;
  }

  async getUserByStripeCustomerId(customerId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.stripeCustomerId, customerId));
    return user;
  }

  async updateUserSubscriptionStatus(userId: string, status: string, subscriptionId?: string | null): Promise<User> {
    const [updated] = await db.update(users).set({
      subscriptionStatus: status,
      ...(subscriptionId !== undefined && { stripeSubscriptionId: subscriptionId }),
      updatedAt: new Date(),
    }).where(eq(users.id, userId)).returning();
    return updated;
  }

  async setPasswordResetToken(userId: string, token: string, expiry: Date): Promise<void> {
    await db.update(users).set({ resetToken: token, resetTokenExpiry: expiry, updatedAt: new Date() }).where(eq(users.id, userId));
  }

  async getUserByResetToken(token: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.resetToken, token));
    return user;
  }

  async clearPasswordResetToken(userId: string, newHashedPassword: string): Promise<void> {
    await db.update(users).set({ resetToken: null, resetTokenExpiry: null, password: newHashedPassword, updatedAt: new Date() }).where(eq(users.id, userId));
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async upsertEmailedNotification(userId: string, type: string, message: string): Promise<void> {
    const existing = await db.select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.type, type))).orderBy(desc(notifications.createdAt)).limit(1);
    if (existing.length > 0) {
      await db.update(notifications).set({ emailedAt: new Date(), message }).where(eq(notifications.id, existing[0].id));
    } else {
      await db.insert(notifications).values({ userId, type, message, isRead: false, emailedAt: new Date() });
    }
  }

  async getLastEmailedAt(userId: string, type: string): Promise<Date | null> {
    const [row] = await db.select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.type, type))).orderBy(desc(notifications.emailedAt)).limit(1);
    return row?.emailedAt ?? null;
  }

  async updateUserTaxProfile(userId: string, data: { grossIncome?: number | null; isScottish?: boolean; isSelfEmployed?: boolean }): Promise<User> {
    const [updated] = await db.update(users).set({
      ...(data.grossIncome !== undefined && { grossIncome: data.grossIncome?.toString() }),
      ...(data.isScottish !== undefined && { isScottish: data.isScottish }),
      ...(data.isSelfEmployed !== undefined && { isSelfEmployed: data.isSelfEmployed }),
      updatedAt: new Date(),
    }).where(eq(users.id, userId)).returning();
    return updated;
  }

  // ============================================================================
  // INCOME OPERATIONS
  // ============================================================================

  async getIncomeSources(userId: string): Promise<IncomeSource[]> {
    return await db.select().from(incomeSources).where(eq(incomeSources.userId, userId)).orderBy(desc(incomeSources.createdAt));
  }

  async createIncomeSource(income: InsertIncomeSource): Promise<IncomeSource> {
    const [created] = await db.insert(incomeSources).values(income).returning();
    return created;
  }

  async updateIncomeSource(id: string, userId: string, data: Partial<InsertIncomeSource>): Promise<IncomeSource> {
    const [updated] = await db.update(incomeSources).set({ ...data, updatedAt: new Date() }).where(and(eq(incomeSources.id, id), eq(incomeSources.userId, userId))).returning();
    return updated;
  }

  async deleteIncomeSource(id: string, userId: string): Promise<void> {
    await db.delete(incomeSources).where(and(eq(incomeSources.id, id), eq(incomeSources.userId, userId)));
  }

  // ============================================================================
  // EXPENSE OPERATIONS
  // ============================================================================

  async getExpenses(userId: string): Promise<Expense[]> {
    return await db.select().from(expenses).where(eq(expenses.userId, userId)).orderBy(desc(expenses.date));
  }

  async createExpense(expense: InsertExpense): Promise<Expense> {
    const [created] = await db.insert(expenses).values(expense).returning();
    return created;
  }

  async deleteExpense(id: string, userId: string): Promise<void> {
    await db.delete(expenses).where(and(eq(expenses.id, id), eq(expenses.userId, userId)));
  }

  // ============================================================================
  // BUDGET OPERATIONS
  // ============================================================================

  async getBudgets(userId: string): Promise<Budget[]> {
    return await db.select().from(budgets).where(eq(budgets.userId, userId)).orderBy(budgets.category);
  }

  async createBudget(budget: InsertBudget): Promise<Budget> {
    const [created] = await db.insert(budgets).values(budget).returning();
    return created;
  }

  async deleteBudget(id: string, userId: string): Promise<void> {
    await db.delete(budgets).where(and(eq(budgets.id, id), eq(budgets.userId, userId)));
  }

  // ============================================================================
  // GOAL OPERATIONS
  // ============================================================================

  async getGoals(userId: string): Promise<Goal[]> {
    return await db.select().from(goals).where(eq(goals.userId, userId)).orderBy(goals.isCompleted, desc(goals.createdAt));
  }

  async createGoal(goal: InsertGoal): Promise<Goal> {
    const [created] = await db.insert(goals).values(goal).returning();
    return created;
  }

  async updateGoalProgress(id: string, userId: string, amount: number): Promise<Goal> {
    const [goal] = await db.select().from(goals).where(and(eq(goals.id, id), eq(goals.userId, userId)));
    if (!goal) throw new Error("Goal not found");
    const newAmount = Number(goal.currentAmount) + amount;
    const [updated] = await db.update(goals).set({ currentAmount: newAmount.toString(), isCompleted: newAmount >= Number(goal.targetAmount), updatedAt: new Date() }).where(and(eq(goals.id, id), eq(goals.userId, userId))).returning();
    return updated;
  }

  async deleteGoal(id: string, userId: string): Promise<void> {
    await db.delete(goals).where(and(eq(goals.id, id), eq(goals.userId, userId)));
  }

  // ============================================================================
  // DEBT OPERATIONS
  // ============================================================================

  async getDebts(userId: string): Promise<Debt[]> {
    return await db.select().from(debts).where(eq(debts.userId, userId)).orderBy(debts.isPaidOff, desc(debts.createdAt));
  }

  async createDebt(debt: InsertDebt): Promise<Debt> {
    const [created] = await db.insert(debts).values(debt).returning();
    return created;
  }

  async updateDebt(id: string, userId: string, data: Partial<InsertDebt>): Promise<Debt> {
    const [updated] = await db.update(debts).set({ ...data, updatedAt: new Date() }).where(and(eq(debts.id, id), eq(debts.userId, userId))).returning();
    return updated;
  }

  async deleteDebt(id: string, userId: string): Promise<void> {
    await db.delete(debts).where(and(eq(debts.id, id), eq(debts.userId, userId)));
  }

  // ============================================================================
  // AI CONVERSATION OPERATIONS
  // ============================================================================

  async getAiConversations(userId: string): Promise<AiConversation[]> {
    return await db.select().from(aiConversations).where(eq(aiConversations.userId, userId)).orderBy(aiConversations.createdAt);
  }

  async createAiConversation(conversation: InsertAiConversation): Promise<AiConversation> {
    const [created] = await db.insert(aiConversations).values(conversation).returning();
    return created;
  }

  // ============================================================================
  // ASSET OPERATIONS
  // ============================================================================

  async getAssets(userId: string): Promise<Asset[]> {
    return await db.select().from(assets).where(eq(assets.userId, userId)).orderBy(desc(assets.createdAt));
  }

  async createAsset(asset: InsertAsset): Promise<Asset> {
    const [created] = await db.insert(assets).values(asset).returning();
    return created;
  }

  async updateAsset(id: string, userId: string, value: number): Promise<Asset> {
    const [updated] = await db.update(assets).set({ value: value.toString(), updatedAt: new Date() }).where(and(eq(assets.id, id), eq(assets.userId, userId))).returning();
    return updated;
  }

  async deleteAsset(id: string, userId: string): Promise<void> {
    await db.delete(assets).where(and(eq(assets.id, id), eq(assets.userId, userId)));
  }

  // ============================================================================
  // NET WORTH SNAPSHOT OPERATIONS
  // ============================================================================

  async getNetWorthSnapshots(userId: string): Promise<NetWorthSnapshot[]> {
    return await db.select().from(netWorthSnapshots).where(eq(netWorthSnapshots.userId, userId)).orderBy(netWorthSnapshots.month);
  }

  async createNetWorthSnapshot(snapshot: InsertNetWorthSnapshot): Promise<NetWorthSnapshot> {
    const [created] = await db.insert(netWorthSnapshots).values(snapshot).onConflictDoUpdate({
      target: [netWorthSnapshots.userId, netWorthSnapshots.month],
      set: { netWorth: snapshot.netWorth, totalAssets: snapshot.totalAssets, totalLiabilities: snapshot.totalLiabilities },
    }).returning();
    return created;
  }

  async getSnapshotForMonth(userId: string, month: string): Promise<NetWorthSnapshot | undefined> {
    const [snap] = await db.select().from(netWorthSnapshots).where(and(eq(netWorthSnapshots.userId, userId), eq(netWorthSnapshots.month, month)));
    return snap;
  }

  // ============================================================================
  // NOTIFICATION OPERATIONS
  // ============================================================================

  async getNotifications(userId: string): Promise<Notification[]> {
    return await db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt));
  }

  async getUnreadNotifications(userId: string): Promise<Notification[]> {
    return await db.select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.isRead, false))).orderBy(desc(notifications.createdAt));
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [created] = await db.insert(notifications).values(notification).returning();
    return created;
  }

  async markNotificationAsRead(id: string, userId: string): Promise<void> {
    await db.update(notifications).set({ isRead: true }).where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
  }

  async markAllNotificationsAsRead(userId: string): Promise<void> {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, userId));
  }

  // ============================================================================
  // TRUELAYER CONNECTION OPERATIONS
  // ============================================================================

  async createTruelayerConnection(data: InsertTruelayerConnection): Promise<string> {
    const [created] = await db.insert(truelayerConnections).values(data).returning();
    return created.id;
  }

  async getTruelayerConnection(id: string, userId: string): Promise<TruelayerConnection | undefined> {
    const [conn] = await db.select().from(truelayerConnections).where(and(eq(truelayerConnections.id, id), eq(truelayerConnections.userId, userId)));
    return conn;
  }

  async updateTruelayerTokens(id: string, userId: string, tokens: { encryptedAccessToken: string; encryptedRefreshToken: string; tokenExpiry: Date }): Promise<void> {
    await db.update(truelayerConnections).set({ ...tokens, updatedAt: new Date() }).where(and(eq(truelayerConnections.id, id), eq(truelayerConnections.userId, userId)));
  }

  async deleteTruelayerConnection(id: string, userId: string): Promise<void> {
    await db.delete(truelayerConnections).where(and(eq(truelayerConnections.id, id), eq(truelayerConnections.userId, userId)));
  }

  async countTruelayerConnections(userId: string): Promise<number> {
    const rows = await db.select().from(truelayerConnections).where(eq(truelayerConnections.userId, userId));
    return rows.length;
  }

  // ============================================================================
  // BANK ACCOUNT LINKING OPERATIONS
  // ============================================================================

  async getLinkedAccounts(userId: string): Promise<LinkedAccount[]> {
    return await db.select().from(linkedAccounts).where(and(eq(linkedAccounts.userId, userId), eq(linkedAccounts.isActive, true))).orderBy(desc(linkedAccounts.createdAt));
  }

  async getLinkedAccountById(id: string, userId: string): Promise<LinkedAccount | undefined> {
    const [account] = await db.select().from(linkedAccounts).where(and(eq(linkedAccounts.id, id), eq(linkedAccounts.userId, userId)));
    return account;
  }

  async createLinkedAccount(account: InsertLinkedAccount): Promise<LinkedAccount> {
    const [created] = await db.insert(linkedAccounts).values(account).returning();
    return created;
  }

  async updateLinkedAccountBalance(id: string, userId: string, currentBalance: number, availableBalance: number): Promise<void> {
    await db.update(linkedAccounts).set({ currentBalance: currentBalance.toString(), availableBalance: availableBalance.toString(), lastSyncedAt: new Date(), updatedAt: new Date() }).where(and(eq(linkedAccounts.id, id), eq(linkedAccounts.userId, userId)));
  }

  async updateLinkedAccountSyncTime(id: string, userId: string): Promise<void> {
    await db.update(linkedAccounts).set({ lastSyncedAt: new Date(), updatedAt: new Date() }).where(and(eq(linkedAccounts.id, id), eq(linkedAccounts.userId, userId)));
  }

  async deactivateLinkedAccount(id: string, userId: string): Promise<void> {
    await db.update(linkedAccounts).set({ isActive: false, updatedAt: new Date() }).where(and(eq(linkedAccounts.id, id), eq(linkedAccounts.userId, userId)));
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  async deleteLinkedAccount(id: string, userId: string): Promise<void> {
    await db.delete(linkedAccounts).where(and(eq(linkedAccounts.id, id), eq(linkedAccounts.userId, userId)));
  }

  async getBankTransactions(userId: string, linkedAccountId?: string): Promise<BankTransaction[]> {
    if (linkedAccountId) {
      return await db.select().from(bankTransactions).where(and(eq(bankTransactions.userId, userId), eq(bankTransactions.linkedAccountId, linkedAccountId))).orderBy(desc(bankTransactions.date));
    }
    return await db.select().from(bankTransactions).where(eq(bankTransactions.userId, userId)).orderBy(desc(bankTransactions.date));
  }

  async getBankTransactionByProviderId(providerTransactionId: string): Promise<BankTransaction | undefined> {
    const [txn] = await db.select().from(bankTransactions).where(eq(bankTransactions.providerTransactionId, providerTransactionId));
    return txn;
  }

  async createBankTransaction(transaction: InsertBankTransaction): Promise<BankTransaction> {
    const [created] = await db.insert(bankTransactions).values(transaction).returning();
    return created;
  }

  async markTransactionAsImported(id: string, userId: string, linkedExpenseId: string): Promise<void> {
    await db.update(bankTransactions).set({ importedToExpenses: true, linkedExpenseId }).where(and(eq(bankTransactions.id, id), eq(bankTransactions.userId, userId)));
  }

  // ============================================================================
  // ISA ACCOUNT OPERATIONS
  // ============================================================================

  async getIsaAccounts(userId: string): Promise<IsaAccount[]> {
    return await db.select().from(isaAccounts).where(eq(isaAccounts.userId, userId)).orderBy(desc(isaAccounts.createdAt));
  }

  async createIsaAccount(account: InsertIsaAccount): Promise<IsaAccount> {
    const [created] = await db.insert(isaAccounts).values(account).returning();
    return created;
  }

  async updateIsaAccount(id: string, userId: string, data: Partial<InsertIsaAccount>): Promise<IsaAccount> {
    const [updated] = await db.update(isaAccounts).set({ ...data, updatedAt: new Date() }).where(and(eq(isaAccounts.id, id), eq(isaAccounts.userId, userId))).returning();
    return updated;
  }

  async deleteIsaAccount(id: string, userId: string): Promise<void> {
    await db.delete(isaAccounts).where(and(eq(isaAccounts.id, id), eq(isaAccounts.userId, userId)));
  }

  // ============================================================================
  // PENSION ACCOUNT OPERATIONS
  // ============================================================================

  async getPensionAccounts(userId: string): Promise<PensionAccount[]> {
    return await db.select().from(pensionAccounts).where(eq(pensionAccounts.userId, userId)).orderBy(desc(pensionAccounts.createdAt));
  }

  async createPensionAccount(account: InsertPensionAccount): Promise<PensionAccount> {
    const [created] = await db.insert(pensionAccounts).values(account).returning();
    return created;
  }

  async updatePensionAccount(id: string, userId: string, data: Partial<InsertPensionAccount>): Promise<PensionAccount> {
    const [updated] = await db.update(pensionAccounts).set({ ...data, updatedAt: new Date() }).where(and(eq(pensionAccounts.id, id), eq(pensionAccounts.userId, userId))).returning();
    return updated;
  }

  async deletePensionAccount(id: string, userId: string): Promise<void> {
    await db.delete(pensionAccounts).where(and(eq(pensionAccounts.id, id), eq(pensionAccounts.userId, userId)));
  }

  // ============================================================================
  // BILL PAYMENT REMINDER OPERATIONS
  // ============================================================================

  async getBills(userId: string): Promise<Bill[]> {
    return await db.select().from(bills).where(and(eq(bills.userId, userId), eq(bills.isActive, true))).orderBy(bills.dueDate);
  }

  async getBillById(id: string, userId: string): Promise<Bill | undefined> {
    const [bill] = await db.select().from(bills).where(and(eq(bills.id, id), eq(bills.userId, userId)));
    return bill;
  }

  async getUpcomingBills(userId: string, daysAhead: number): Promise<Bill[]> {
    const now = new Date();
    const future = new Date();
    future.setDate(now.getDate() + daysAhead);
    return await db.select().from(bills).where(and(eq(bills.userId, userId), eq(bills.isActive, true), gte(bills.dueDate, now), lte(bills.dueDate, future))).orderBy(bills.dueDate);
  }

  async createBill(bill: InsertBill): Promise<Bill> {
    const [created] = await db.insert(bills).values(bill).returning();
    return created;
  }

  async updateBill(id: string, userId: string, data: Partial<InsertBill>): Promise<Bill> {
    const [updated] = await db.update(bills).set({ ...data, updatedAt: new Date() }).where(and(eq(bills.id, id), eq(bills.userId, userId))).returning();
    return updated;
  }

  async markBillAsPaid(id: string, userId: string): Promise<Bill> {
    const bill = await this.getBillById(id, userId);
    if (!bill) throw new Error("Bill not found");
    const now = new Date();
    let nextDueDate = new Date(bill.dueDate);
    switch (bill.frequency) {
      case "weekly": nextDueDate.setDate(nextDueDate.getDate() + 7); break;
      case "bi-weekly": nextDueDate.setDate(nextDueDate.getDate() + 14); break;
      case "monthly": nextDueDate.setMonth(nextDueDate.getMonth() + 1); break;
      case "quarterly": nextDueDate.setMonth(nextDueDate.getMonth() + 3); break;
      case "semi-annually": nextDueDate.setMonth(nextDueDate.getMonth() + 6); break;
      case "annually": nextDueDate.setFullYear(nextDueDate.getFullYear() + 1); break;
      case "one-time": {
        const [deactivated] = await db.update(bills).set({ lastPaidDate: now, isActive: false, updatedAt: now }).where(and(eq(bills.id, id), eq(bills.userId, userId))).returning();
        return deactivated;
      }
    }
    const [updated] = await db.update(bills).set({ lastPaidDate: now, dueDate: nextDueDate, updatedAt: now }).where(and(eq(bills.id, id), eq(bills.userId, userId))).returning();
    return updated;
  }

  async deleteBill(id: string, userId: string): Promise<void> {
    await db.delete(bills).where(and(eq(bills.id, id), eq(bills.userId, userId)));
  }

  // ============================================================================
  // STRIPE SUBSCRIPTION OPERATIONS
  // ============================================================================

  async getStripeProducts(): Promise<any[]> {
    const { stripe } = await import('./stripeClient');
    const products = await stripe.products.list({ active: true });
    return products.data;
  }

  async getStripeProductsWithPrices(): Promise<any[]> {
    const { stripe } = await import('./stripeClient');
    const [productsRes, pricesRes] = await Promise.all([stripe.products.list({ active: true }), stripe.prices.list({ active: true })]);
    const rows: any[] = [];
    for (const product of productsRes.data) {
      const productPrices = pricesRes.data.filter(p => p.product === product.id);
      if (productPrices.length === 0) {
        rows.push({ product_id: product.id, product_name: product.name, product_description: product.description, product_active: product.active, product_metadata: product.metadata, price_id: null, unit_amount: null, currency: null, recurring: null, price_active: null, price_metadata: null });
      } else {
        for (const price of productPrices) {
          rows.push({ product_id: product.id, product_name: product.name, product_description: product.description, product_active: product.active, product_metadata: product.metadata, price_id: price.id, unit_amount: price.unit_amount, currency: price.currency, recurring: price.recurring, price_active: price.active, price_metadata: price.metadata });
        }
      }
    }
    return rows;
  }

  async getStripeSubscription(subscriptionId: string): Promise<any> {
    try {
      const { stripe } = await import('./stripeClient');
      return await stripe.subscriptions.retrieve(subscriptionId);
    } catch {
      return null;
    }
  }
}

export const storage = new DatabaseStorage();
