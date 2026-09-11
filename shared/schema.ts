// Schema for FinHealth UK Financial Dashboard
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
// SESSION & USER TABLES
// ============================================================================

export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  password: varchar("password"),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  subscriptionStatus: varchar("subscription_status").default("free").notNull(),
  isSelfEmployed: boolean("is_self_employed").default(false).notNull(),
  isScottish: boolean("is_scottish").default(false).notNull(),
  grossIncome: numeric("gross_income", { precision: 12, scale: 2 }),
  resetToken: text("reset_token"),
  resetTokenExpiry: timestamp("reset_token_expiry"),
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
  "Council Tax",
  "Transportation",
  "Food & Dining",
  "Utilities",
  "Energy",
  "Broadband",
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
  "TV Licence",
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
  alertThreshold: integer("alert_threshold").default(80).notNull(),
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
  "ISA Top-Up",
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
  "Buy Now Pay Later",
  "Overdraft",
  "Other"
] as const;

export const debts = pgTable("debts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: text("type").notNull(),
  originalAmount: numeric("original_amount", { precision: 12, scale: 2 }).notNull(),
  currentBalance: numeric("current_balance", { precision: 12, scale: 2 }).notNull(),
  interestRate: numeric("interest_rate", { precision: 5, scale: 2 }),
  minimumPayment: numeric("minimum_payment", { precision: 12, scale: 2 }),
  dueDate: integer("due_date"),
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
  "Current Account",
  "Savings Account",
  "ISA",
  "Investment Account",
  "Pension",
  "Property",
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
// NET WORTH SNAPSHOTS
// ============================================================================

export const netWorthSnapshots = pgTable(
  "net_worth_snapshots",
  {
    id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    month: varchar("month").notNull(),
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
// NOTIFICATIONS
// ============================================================================

export const notificationTypes = [
  "budget_exceeded",
  "budget_warning",
  "goal_achieved",
  "debt_reminder",
  "bill_due_soon",
  "bill_due_today",
  "bill_overdue",
  "isa_allowance_warning",
  "hmrc_deadline",
  "contract_expiry",
] as const;

export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false).notNull(),
  relatedEntityId: varchar("related_entity_id"),
  emailedAt: timestamp("emailed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
});

export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;

// ============================================================================
// BILL PAYMENT REMINDERS (UK-enhanced)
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
  "Council Tax",
  "Energy",
  "Water",
  "Broadband",
  "Mobile",
  "TV Licence",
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
  dueDate: timestamp("due_date").notNull(),
  frequency: text("frequency").notNull(),
  category: text("category").notNull(),
  isAutoPay: boolean("is_auto_pay").default(false).notNull(),
  lastPaidDate: timestamp("last_paid_date"),
  contractEndDate: timestamp("contract_end_date"),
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
// TRUELAYER OPEN BANKING CONNECTIONS
// ============================================================================

export const truelayerConnections = pgTable("truelayer_connections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  encryptedAccessToken: text("encrypted_access_token").notNull(),
  encryptedRefreshToken: text("encrypted_refresh_token").notNull(),
  tokenExpiry: timestamp("token_expiry").notNull(),
  providerName: text("provider_name"),
  providerLogoUrl: text("provider_logo_url"),
  connectedAt: timestamp("connected_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertTruelayerConnectionSchema = createInsertSchema(truelayerConnections).omit({
  id: true,
  connectedAt: true,
  updatedAt: true,
});

export type InsertTruelayerConnection = z.infer<typeof insertTruelayerConnectionSchema>;
export type TruelayerConnection = typeof truelayerConnections.$inferSelect;

// ============================================================================
// BANK ACCOUNT LINKING (TrueLayer)
// ============================================================================

export const linkedAccounts = pgTable("linked_accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  connectionId: varchar("connection_id").references(() => truelayerConnections.id, { onDelete: "cascade" }),
  provider: text("provider").notNull().default("truelayer"),
  providerAccountId: varchar("provider_account_id").notNull(),
  institutionName: text("institution_name").notNull(),
  accountName: text("account_name"),
  accountType: text("account_type").notNull(),
  accountSubtype: text("account_subtype"),
  mask: varchar("mask"),
  sortCode: varchar("sort_code"),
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
  status: text("status").default("posted"),
  transactionType: text("transaction_type"),
  isoCurrencyCode: varchar("iso_currency_code").default("GBP"),
  pending: boolean("pending").default(false).notNull(),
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
// ISA TRACKER
// ============================================================================

export const isaTypes = [
  "Cash ISA",
  "Stocks & Shares ISA",
  "Lifetime ISA (LISA)",
  "Innovative Finance ISA",
] as const;

export const ISA_ANNUAL_ALLOWANCE = 20000;
export const LISA_ANNUAL_ALLOWANCE = 4000;
export const LISA_BONUS_RATE = 0.25;

export const isaAccounts = pgTable("isa_accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  isaType: text("isa_type").notNull(),
  providerName: text("provider_name").notNull(),
  currentBalance: numeric("current_balance", { precision: 12, scale: 2 }).notNull().default("0"),
  taxYearContributions: numeric("tax_year_contributions", { precision: 12, scale: 2 }).notNull().default("0"),
  taxYear: varchar("tax_year").notNull(),
  targetBalance: numeric("target_balance", { precision: 12, scale: 2 }),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertIsaAccountSchema = createInsertSchema(isaAccounts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertIsaAccount = z.infer<typeof insertIsaAccountSchema>;
export type IsaAccount = typeof isaAccounts.$inferSelect;

// ============================================================================
// PENSION TRACKER
// ============================================================================

export const pensionTypes = [
  "Workplace (Defined Contribution)",
  "SIPP",
  "Defined Benefit",
] as const;

export const pensionAccounts = pgTable("pension_accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  pensionType: text("pension_type").notNull(),
  providerName: text("provider_name").notNull(),
  employerContributionPct: numeric("employer_contribution_pct", { precision: 5, scale: 2 }),
  employeeContributionPct: numeric("employee_contribution_pct", { precision: 5, scale: 2 }),
  currentValue: numeric("current_value", { precision: 12, scale: 2 }).notNull().default("0"),
  retirementAge: integer("retirement_age").default(67),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPensionAccountSchema = createInsertSchema(pensionAccounts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPensionAccount = z.infer<typeof insertPensionAccountSchema>;
export type PensionAccount = typeof pensionAccounts.$inferSelect;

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
  truelayerConnections: many(truelayerConnections),
  linkedAccounts: many(linkedAccounts),
  bankTransactions: many(bankTransactions),
  isaAccounts: many(isaAccounts),
  pensionAccounts: many(pensionAccounts),
}));

export const incomeSourcesRelations = relations(incomeSources, ({ one }) => ({
  user: one(users, { fields: [incomeSources.userId], references: [users.id] }),
}));

export const expensesRelations = relations(expenses, ({ one }) => ({
  user: one(users, { fields: [expenses.userId], references: [users.id] }),
}));

export const budgetsRelations = relations(budgets, ({ one }) => ({
  user: one(users, { fields: [budgets.userId], references: [users.id] }),
}));

export const goalsRelations = relations(goals, ({ one }) => ({
  user: one(users, { fields: [goals.userId], references: [users.id] }),
}));

export const debtsRelations = relations(debts, ({ one }) => ({
  user: one(users, { fields: [debts.userId], references: [users.id] }),
}));

export const aiConversationsRelations = relations(aiConversations, ({ one }) => ({
  user: one(users, { fields: [aiConversations.userId], references: [users.id] }),
}));

export const assetsRelations = relations(assets, ({ one }) => ({
  user: one(users, { fields: [assets.userId], references: [users.id] }),
}));

export const netWorthSnapshotsRelations = relations(netWorthSnapshots, ({ one }) => ({
  user: one(users, { fields: [netWorthSnapshots.userId], references: [users.id] }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, { fields: [notifications.userId], references: [users.id] }),
}));

export const billsRelations = relations(bills, ({ one }) => ({
  user: one(users, { fields: [bills.userId], references: [users.id] }),
}));

export const truelayerConnectionsRelations = relations(truelayerConnections, ({ one, many }) => ({
  user: one(users, { fields: [truelayerConnections.userId], references: [users.id] }),
  accounts: many(linkedAccounts),
}));

export const linkedAccountsRelations = relations(linkedAccounts, ({ one, many }) => ({
  user: one(users, { fields: [linkedAccounts.userId], references: [users.id] }),
  connection: one(truelayerConnections, { fields: [linkedAccounts.connectionId], references: [truelayerConnections.id] }),
  transactions: many(bankTransactions),
}));

export const bankTransactionsRelations = relations(bankTransactions, ({ one }) => ({
  user: one(users, { fields: [bankTransactions.userId], references: [users.id] }),
  linkedAccount: one(linkedAccounts, { fields: [bankTransactions.linkedAccountId], references: [linkedAccounts.id] }),
  linkedExpense: one(expenses, { fields: [bankTransactions.linkedExpenseId], references: [expenses.id] }),
}));

export const isaAccountsRelations = relations(isaAccounts, ({ one }) => ({
  user: one(users, { fields: [isaAccounts.userId], references: [users.id] }),
}));

export const pensionAccountsRelations = relations(pensionAccounts, ({ one }) => ({
  user: one(users, { fields: [pensionAccounts.userId], references: [users.id] }),
}));
