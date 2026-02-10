// Schema for FinHealth Financial Dashboard
// Includes: Auth (Replit), Income, Expenses, Budgets, Goals, Debts, Transactions
import { sql } from 'drizzle-orm';
import { relations } from 'drizzle-orm';
import {
  index,
  uniqueIndex,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  numeric,
  integer,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ============================================================================
// SESSION & USER TABLES (Required for Replit Auth)
// ============================================================================

// Session storage table - MANDATORY for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table - MANDATORY for Replit Auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

// ============================================================================
// INCOME TRACKING
// ============================================================================

export const incomeCategories = [
  "Salary",
  "Freelance",
  "Business",
  "Investment Returns",
  "Rental Income",
  "Dividends",
  "Interest",
  "Side Hustle",
  "Gifts",
  "Other"
] as const;

export const incomeSources = pgTable("income_sources", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  frequency: text("frequency").notNull(), // "monthly", "yearly", "one-time"
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertIncomeSourceSchema = createInsertSchema(incomeSources).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertIncomeSource = z.infer<typeof insertIncomeSourceSchema>;
export type IncomeSource = typeof incomeSources.$inferSelect;

// ============================================================================
// EXPENSE TRACKING
// ============================================================================

export const expenseCategories = [
  "Housing",
  "Transportation",
  "Food & Dining",
  "Utilities",
  "Healthcare",
  "Insurance",
  "Entertainment",
  "Shopping",
  "Travel",
  "Education",
  "Personal Care",
  "Subscriptions",
  "Debt Payments",
  "Savings",
  "Other"
] as const;

export const expenses = pgTable("expenses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  category: text("category").notNull(),
  description: text("description").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  date: timestamp("date").notNull(),
  isRecurring: boolean("is_recurring").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertExpenseSchema = createInsertSchema(expenses).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertExpense = z.infer<typeof insertExpenseSchema>;
export type Expense = typeof expenses.$inferSelect;

// ============================================================================
// BUDGET MANAGEMENT
// ============================================================================

export const budgets = pgTable("budgets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  category: text("category").notNull(),
  monthlyLimit: numeric("monthly_limit", { precision: 12, scale: 2 }).notNull(),
  alertThreshold: integer("alert_threshold").default(80).notNull(), // Percentage (e.g., 80%)
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBudgetSchema = createInsertSchema(budgets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertBudget = z.infer<typeof insertBudgetSchema>;
export type Budget = typeof budgets.$inferSelect;

// ============================================================================
// FINANCIAL GOALS
// ============================================================================

export const goalTypes = [
  "Emergency Fund",
  "Retirement",
  "Home Purchase",
  "Vacation",
  "Education",
  "Debt Payoff",
  "Investment",
  "Wedding",
  "Car Purchase",
  "Other"
] as const;

export const goals = pgTable("goals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: text("type").notNull(),
  targetAmount: numeric("target_amount", { precision: 12, scale: 2 }).notNull(),
  currentAmount: numeric("current_amount", { precision: 12, scale: 2 }).default("0").notNull(),
  targetDate: timestamp("target_date"),
  isCompleted: boolean("is_completed").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertGoalSchema = createInsertSchema(goals).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertGoal = z.infer<typeof insertGoalSchema>;
export type Goal = typeof goals.$inferSelect;

// ============================================================================
// DEBT TRACKING
// ============================================================================

export const debtTypes = [
  "Credit Card",
  "Student Loan",
  "Mortgage",
  "Auto Loan",
  "Personal Loan",
  "Medical Debt",
  "Other"
] as const;

export const debts = pgTable("debts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: text("type").notNull(),
  originalAmount: numeric("original_amount", { precision: 12, scale: 2 }).notNull(),
  currentBalance: numeric("current_balance", { precision: 12, scale: 2 }).notNull(),
  interestRate: numeric("interest_rate", { precision: 5, scale: 2 }), // Percentage
  minimumPayment: numeric("minimum_payment", { precision: 12, scale: 2 }),
  dueDate: integer("due_date"), // Day of month (1-31)
  isPaidOff: boolean("is_paid_off").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertDebtSchema = createInsertSchema(debts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertDebt = z.infer<typeof insertDebtSchema>;
export type Debt = typeof debts.$inferSelect;

// ============================================================================
// AI ADVISOR CHAT
// ============================================================================

export const aiConversations = pgTable("ai_conversations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  response: text("response").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAiConversationSchema = createInsertSchema(aiConversations).omit({
  id: true,
  createdAt: true,
});

export type InsertAiConversation = z.infer<typeof insertAiConversationSchema>;
export type AiConversation = typeof aiConversations.$inferSelect;

// ============================================================================
// ASSET TRACKING
// ============================================================================

export const assetCategories = [
  "Checking Account",
  "Savings Account",
  "Investment Account",
  "Retirement Account",
  "Real Estate",
  "Vehicle",
  "Cryptocurrency",
  "Cash",
  "Business",
  "Other"
] as const;

export const assets = pgTable("assets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").notNull(),
  value: numeric("value", { precision: 12, scale: 2 }).notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAssetSchema = createInsertSchema(assets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertAsset = z.infer<typeof insertAssetSchema>;
export type Asset = typeof assets.$inferSelect;

// ============================================================================
// NET WORTH SNAPSHOTS (Monthly Historical Tracking)
// ============================================================================

export const netWorthSnapshots = pgTable(
  "net_worth_snapshots",
  {
    id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    month: varchar("month").notNull(), // Format: "YYYY-MM"
    netWorth: numeric("net_worth", { precision: 12, scale: 2 }).notNull(),
    totalAssets: numeric("total_assets", { precision: 12, scale: 2 }).notNull(),
    totalLiabilities: numeric("total_liabilities", { precision: 12, scale: 2 }).notNull(),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [
    uniqueIndex("user_month_unique").on(table.userId, table.month),
  ],
);

export const insertNetWorthSnapshotSchema = createInsertSchema(netWorthSnapshots).omit({
  id: true,
  createdAt: true,
});

export type InsertNetWorthSnapshot = z.infer<typeof insertNetWorthSnapshotSchema>;
export type NetWorthSnapshot = typeof netWorthSnapshots.$inferSelect;

// ============================================================================
// NOTIFICATIONS (Budget Alerts & Alerts)
// ============================================================================

export const notificationTypes = [
  "budget_exceeded",
  "budget_warning",
  "goal_achieved",
  "debt_reminder",
  "bill_due_soon",
  "bill_due_today",
  "bill_overdue",
] as const;

export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false).notNull(),
  relatedEntityId: varchar("related_entity_id"), // Reference to budget, goal, debt, etc.
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
});

export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;

// ============================================================================
// BILL PAYMENT REMINDERS
// ============================================================================

export const billFrequencies = [
  "weekly",
  "bi-weekly",
  "monthly",
  "quarterly",
  "semi-annually",
  "annually",
  "one-time",
] as const;

export const billCategories = [
  "Housing",
  "Utilities",
  "Insurance",
  "Subscriptions",
  "Transportation",
  "Healthcare",
  "Debt Payments",
  "Other",
] as const;

export const bills = pgTable("bills", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  dueDate: timestamp("due_date").notNull(), // Next due date
  frequency: text("frequency").notNull(), // weekly, monthly, yearly, one-time, etc.
  category: text("category").notNull(),
  isAutoPay: boolean("is_auto_pay").default(false).notNull(),
  lastPaidDate: timestamp("last_paid_date"),
  notes: text("notes"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBillSchema = createInsertSchema(bills).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertBill = z.infer<typeof insertBillSchema>;
export type Bill = typeof bills.$inferSelect;

// ============================================================================
// BANK ACCOUNT LINKING (Stripe Financial Connections)
// ============================================================================

export const bankConnectionProviders = ["stripe", "manual"] as const;

export const linkedAccounts = pgTable("linked_accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  provider: text("provider").notNull().default("stripe"), // stripe, manual
  providerAccountId: varchar("provider_account_id").notNull(), // Stripe Financial Connections account ID
  institutionName: text("institution_name").notNull(),
  accountName: text("account_name"),
  accountType: text("account_type").notNull(), // checking, savings, credit, etc.
  accountSubtype: text("account_subtype"),
  mask: varchar("mask"), // Last 4 digits
  currentBalance: numeric("current_balance", { precision: 12, scale: 2 }),
  availableBalance: numeric("available_balance", { precision: 12, scale: 2 }),
  isActive: boolean("is_active").default(true).notNull(),
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertLinkedAccountSchema = createInsertSchema(linkedAccounts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertLinkedAccount = z.infer<typeof insertLinkedAccountSchema>;
export type LinkedAccount = typeof linkedAccounts.$inferSelect;

export const bankTransactions = pgTable("bank_transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  linkedAccountId: varchar("linked_account_id").notNull().references(() => linkedAccounts.id, { onDelete: "cascade" }),
  providerTransactionId: varchar("provider_transaction_id").unique().notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  date: timestamp("date").notNull(),
  description: text("description").notNull(),
  merchantName: text("merchant_name"),
  category: text("category"),
  status: text("status").default("posted"), // pending, posted
  transactionType: text("transaction_type"), // debit, credit
  isoCurrencyCode: varchar("iso_currency_code").default("USD"),
  linkedExpenseId: varchar("linked_expense_id").references(() => expenses.id),
  importedToExpenses: boolean("imported_to_expenses").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBankTransactionSchema = createInsertSchema(bankTransactions).omit({
  id: true,
  createdAt: true,
});

export type InsertBankTransaction = z.infer<typeof insertBankTransactionSchema>;
export type BankTransaction = typeof bankTransactions.$inferSelect;

// ============================================================================
// RELATIONS
// ============================================================================

export const usersRelations = relations(users, ({ many }) => ({
  incomeSources: many(incomeSources),
  expenses: many(expenses),
  budgets: many(budgets),
  goals: many(goals),
  debts: many(debts),
  aiConversations: many(aiConversations),
  assets: many(assets),
  netWorthSnapshots: many(netWorthSnapshots),
  notifications: many(notifications),
  bills: many(bills),
}));

export const incomeSourcesRelations = relations(incomeSources, ({ one }) => ({
  user: one(users, {
    fields: [incomeSources.userId],
    references: [users.id],
  }),
}));

export const expensesRelations = relations(expenses, ({ one }) => ({
  user: one(users, {
    fields: [expenses.userId],
    references: [users.id],
  }),
}));

export const budgetsRelations = relations(budgets, ({ one }) => ({
  user: one(users, {
    fields: [budgets.userId],
    references: [users.id],
  }),
}));

export const goalsRelations = relations(goals, ({ one }) => ({
  user: one(users, {
    fields: [goals.userId],
    references: [users.id],
  }),
}));

export const debtsRelations = relations(debts, ({ one }) => ({
  user: one(users, {
    fields: [debts.userId],
    references: [users.id],
  }),
}));

export const aiConversationsRelations = relations(aiConversations, ({ one }) => ({
  user: one(users, {
    fields: [aiConversations.userId],
    references: [users.id],
  }),
}));

export const assetsRelations = relations(assets, ({ one }) => ({
  user: one(users, {
    fields: [assets.userId],
    references: [users.id],
  }),
}));

export const netWorthSnapshotsRelations = relations(netWorthSnapshots, ({ one }) => ({
  user: one(users, {
    fields: [netWorthSnapshots.userId],
    references: [users.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
}));

export const linkedAccountsRelations = relations(linkedAccounts, ({ one, many }) => ({
  user: one(users, {
    fields: [linkedAccounts.userId],
    references: [users.id],
  }),
  transactions: many(bankTransactions),
}));

export const bankTransactionsRelations = relations(bankTransactions, ({ one }) => ({
  user: one(users, {
    fields: [bankTransactions.userId],
    references: [users.id],
  }),
  linkedAccount: one(linkedAccounts, {
    fields: [bankTransactions.linkedAccountId],
    references: [linkedAccounts.id],
  }),
  linkedExpense: one(expenses, {
    fields: [bankTransactions.linkedExpenseId],
    references: [expenses.id],
  }),
}));

export const billsRelations = relations(bills, ({ one }) => ({
  user: one(users, {
    fields: [bills.userId],
    references: [users.id],
  }),
}));
