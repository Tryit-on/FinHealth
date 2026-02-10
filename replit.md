# FinHealth - Personal Financial Dashboard

## Overview

FinHealth is a comprehensive financial health tracking application that helps users manage their personal finances through an intuitive dashboard. The application provides tools for tracking income, expenses, budgets, financial goals, and debts, while offering AI-powered financial advice. Users can visualize their financial data through interactive charts and receive personalized recommendations to improve their financial health.

The application follows a modern full-stack architecture with a React frontend, Express backend, and PostgreSQL database, all integrated with Replit's authentication and AI services.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: React 18+ with TypeScript using Vite as the build tool

**UI Component Library**: shadcn/ui components built on Radix UI primitives, providing a comprehensive set of accessible, customizable components following the "new-york" style variant

**Design System**: Material Design principles adapted for fintech applications, emphasizing clarity, hierarchical information architecture, and generous whitespace. The design uses Inter for general UI and Roboto Mono for financial figures to ensure optimal readability of numerical data.

**Styling**: Tailwind CSS with a custom theme system supporting light/dark modes via CSS variables. The color palette centers around a primary green color (hsl(142 76% 36%)) suggesting financial growth and health.

**State Management**: TanStack Query (React Query) for server state management with infinite stale time and disabled refetching, providing optimistic UI updates and centralized API request handling

**Routing**: Wouter for lightweight client-side routing with authentication-based route guards

**Data Visualization**: Recharts library for rendering financial charts (bar charts, pie charts, line charts) to display spending patterns, net worth trends, and budget utilization

**Form Handling**: React Hook Form with Zod schema validation for type-safe form management

### Backend Architecture

**Runtime**: Node.js with TypeScript using ES modules

**Framework**: Express.js for HTTP server and API routing

**Session Management**: Express sessions stored in PostgreSQL using connect-pg-simple, configured with a 1-week session TTL and secure cookies

**API Design**: RESTful API structure with route handlers organized by domain (income, expenses, budgets, goals, debts, advisor, reports, dashboard)

**Error Handling**: Centralized error handling with specific 401 Unauthorized detection for authentication flows, triggering automatic re-authentication on the client

**Request Logging**: Custom middleware logging all API requests with method, path, status code, duration, and response preview

**Development Server**: Vite dev server in middleware mode for hot module replacement during development, with custom error overlays and Replit-specific development tools

### Database Design

**Database**: PostgreSQL accessed via Neon's serverless driver with WebSocket support

**ORM**: Drizzle ORM for type-safe database queries and schema management

**Schema Organization**: Shared schema definitions between client and server located in `/shared/schema.ts`

**Key Tables**:
- `sessions`: Stores user session data (required for Replit Auth)
- `users`: User profiles with email, name, and profile image
- `income_sources`: Tracks income by category, amount, and frequency
- `expenses`: Records spending with categories, dates, and recurring flags
- `budgets`: Monthly spending limits by category with alert thresholds
- `goals`: Financial goals with target amounts, current progress, and deadlines
- `debts`: Debt tracking with original amounts, current balances, interest rates, and payment schedules
- `ai_conversations`: Stores messages between users and the AI financial advisor
- `linked_accounts`: Bank accounts linked via Stripe Financial Connections with provider-neutral schema
- `bank_transactions`: Transactions imported from linked bank accounts with import status tracking

**Data Types**: Extensive use of numeric types for financial precision, JSONB for flexible metadata storage, and enums for categorization (income categories, expense categories, debt types, goal types)

**Relationships**: All financial records are linked to users via userId foreign keys with cascading deletes to maintain referential integrity

### Authentication & Authorization

**Provider**: Replit Auth using OpenID Connect (OIDC) standard

**Implementation**: Passport.js with openid-client strategy for OAuth flows

**Session Storage**: PostgreSQL-backed sessions with automatic session refresh using refresh tokens

**Protected Routes**: `isAuthenticated` middleware guard on all API endpoints except landing page

**User Management**: Automatic user creation/update (upsert pattern) on login with profile synchronization from Replit identity

**Security**: HTTP-only secure cookies, CSRF protection via session secrets, and token-based authentication for API requests

### External Dependencies

**Replit AI Integrations**: OpenAI GPT-5 API accessed through Replit's AI proxy service (no API key management required, billed to Replit credits). Used for AI financial advisor feature providing personalized financial advice based on user financial data snapshots.

**Replit PostgreSQL Database**: Replit-hosted PostgreSQL database (migrated from Neon on Dec 15, 2025) providing reliable database connectivity

**Replit Authentication**: OpenID Connect authentication service providing secure user identity management

**shadcn/ui Component Registry**: Pre-built accessible React components sourced from shadcn's component registry, customized via the components.json configuration

**Font Services**: Google Fonts CDN for Inter and Roboto Mono typefaces

**Development Tools**: Replit-specific Vite plugins for runtime error modals, cartographer (dependency visualization), and development banners

**Stripe Financial Connections**: Used for bank account linking, enabling users to connect their bank accounts securely. The integration uses a provider-neutral architecture (`linked_accounts` and `bank_transactions` tables) to support potential future providers. Key files: `server/stripeClient.ts`, `server/webhookHandlers.ts`

**Stripe Subscription Billing**: Three-tier subscription system (Free $0/mo, Pro $9.99/mo or $79.99/yr, Premium $24.99/mo or $199.99/yr) using `stripe-replit-sync` for webhook processing and data synchronization. Products are seeded via `server/seed-products.ts`. Subscription data is synced to PostgreSQL `stripe` schema (stripe.products, stripe.prices, stripe.subscriptions). Key files: `server/stripeService.ts`, `server/seed-products.ts`, `client/src/pages/subscription.tsx`. Critical: webhook route must be registered BEFORE express.json() middleware; never insert directly into stripe schema tables.