# FinHealth Design Guidelines

## Design Approach
**Selected Approach:** Design System - Material Design with Fintech Refinement

**Justification:** Financial dashboards require data-dense displays, clear hierarchies, and user trust. Drawing from Material Design's proven patterns while incorporating the clean aesthetics of modern fintech apps like Robinhood and Stripe creates a professional, trustworthy experience.

**Key Design Principles:**
- Clarity over decoration - financial data demands precision
- Hierarchical information architecture for complex data
- Generous whitespace despite information density
- Consistent patterns build user confidence

## Typography

**Font Families:**
- Primary: Inter (headings, UI labels, navigation)
- Secondary: SF Mono or Roboto Mono (financial figures, data tables)

**Type Scale:**
- Hero/Dashboard Title: text-4xl font-bold (36px)
- Section Headers: text-2xl font-semibold (24px)
- Card Titles: text-lg font-semibold (18px)
- Body Text: text-base font-normal (16px)
- Data Labels: text-sm font-medium (14px)
- Metadata/Captions: text-xs font-normal (12px)
- Large Financial Figures: text-5xl font-bold (48px) in mono font

## Layout System

**Spacing Primitives:** Tailwind units of 2, 4, 6, 8, 12, 16
- Micro spacing (elements within cards): p-4, gap-2
- Component padding: p-6, p-8
- Section spacing: py-12, py-16
- Grid gaps: gap-6, gap-8

**Grid Structure:**
- Dashboard main layout: Sidebar (w-64 fixed) + Main content (flex-1)
- Card grids: grid-cols-1 md:grid-cols-2 lg:grid-cols-3 with gap-6
- Data visualization section: Full-width with max-w-7xl container
- Mobile: Single column stack with pb-20 for bottom navigation

## Component Library

### Navigation
**Desktop Sidebar:**
- Fixed left sidebar (w-64)
- Logo/app name at top (p-6)
- Vertical navigation list with icons + labels
- Active state: subtle background treatment, font-semibold
- Grouped sections: Dashboard, Accounts, Goals, Reports, Settings

**Mobile Bottom Navigation:**
- Fixed bottom bar with 5 key items
- Icon + label combination
- Active indicator above icon

### Dashboard Cards
**Metric Cards:**
- Elevated cards with rounded-xl corners
- Header: Icon + Title (text-lg font-semibold) with optional action button
- Large numeric display (text-3xl to text-5xl font-bold, mono font)
- Subtitle showing change percentage with trend indicator
- Padding: p-6

**Chart Cards:**
- Same card treatment as metric cards
- Chart area with min-h-64 to min-h-80
- Legend below or beside chart
- Time period selector in top-right (dropdown or tabs)

### Data Visualization Components
**Chart Types to Include:**
- Donut/Pie charts for expense category breakdown
- Line graphs for trends over time (net worth, spending)
- Horizontal bar charts for budget vs actual comparisons
- Stacked bar charts for income/expense monthly view
- Progress rings for goal tracking

**Chart Styling Principles:**
- Clean axes with minimal grid lines
- Clear data labels on hover/tap
- Consistent visual weights for data elements
- Accessible contrast ratios

### Forms & Inputs
**Input Fields:**
- Standard height h-12
- Border with rounded-lg corners
- Labels above inputs (text-sm font-medium)
- Currency inputs with prefix symbol ($)
- Numeric keypad for mobile financial inputs
- Helper text below (text-xs)

**Category Selectors:**
- Dropdown with icons for expense categories
- Quick-select chips for common categories
- Color-coded category indicators

### Buttons & Actions
**Primary Actions:**
- Large touch targets (h-12 minimum)
- Rounded-lg corners
- Font weight: font-semibold
- Full width on mobile, auto on desktop

**Secondary Actions:**
- Outlined style with transparent background
- Same sizing as primary

**Icon Buttons:**
- Circular or rounded-lg, min w-10 h-10
- Used for card actions, filters

### Goal Progress Components
**Progress Bars:**
- Height h-3, rounded-full
- Show percentage and dollar amounts
- Current/target labels below

**Goal Cards:**
- Icon representing goal type
- Goal name and target amount
- Progress bar with completion percentage
- Time remaining indicator
- Quick action: "Add funds" button

### Alert & Notification Cards
**Alert Banners:**
- Distinct visual treatment
- Icon on left indicating type
- Dismissible with X button
- Padding: p-4
- Positioned at top of content area

**In-App Notifications:**
- Icon + brief message + timestamp
- Clickable to view details
- Badge count on navigation icon

### Reports Section
**Monthly Report Card:**
- PDF-style summary card
- Header with month/year
- Key metrics grid (2x2 or 3x3)
- Download/share actions
- Preview of charts

## Icons
**Library:** Heroicons (via CDN)
- Financial icons: currency-dollar, chart-bar, credit-card, banknote
- UI icons: chevron, plus, x-mark, cog
- Status icons: check-circle, exclamation-triangle, information-circle

## Images

**Hero Section Image:**
- Abstract financial/growth visualization or clean lifestyle imagery
- Position: Right side on desktop (50% width), full-width background on mobile
- Treatment: Subtle overlay gradient for text legibility
- Blurred background for any overlaid CTAs

**Educational Content:**
- Illustrative graphics for financial concepts (optional)
- Team/support section photos showing approachability

## Animations
Use sparingly - limited to:
- Skeleton loading states for charts and cards
- Smooth number count-up on metric cards (first load only)
- Chart data transitions (300ms ease)
- Page transitions (slide for mobile navigation)

## Accessibility
- Minimum touch targets: 44x44px on mobile
- ARIA labels for all interactive elements
- Keyboard navigation for all actions
- Chart data available in table format as alternative
- High contrast mode support for all data visualizations

## Page Structures

**Dashboard Home:**
- Quick stats row (4 metric cards in grid)
- Net worth chart (full-width)
- Recent transactions list
- Upcoming bills section
- Quick actions panel

**Expense Tracking:**
- Month selector at top
- Category breakdown donut chart
- Expense list by category (collapsible sections)
- Add expense FAB (mobile) or button (desktop)

**Goals Page:**
- Active goals grid (2-3 columns)
- Add new goal CTA
- Completed goals archive section

**Reports:**
- Monthly report cards grid
- Filter by date range
- Download all option