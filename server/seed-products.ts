import { getUncachableStripeClient } from './stripeClient';

async function seedProducts() {
  const stripe = await getUncachableStripeClient();

  console.log('Checking for existing products...');
  const existingProducts = await stripe.products.search({ query: "name:'FinHealth'" });
  
  if (existingProducts.data.length > 0) {
    console.log('Products already exist. Skipping seed.');
    console.log('Existing products:');
    for (const p of existingProducts.data) {
      console.log(`  - ${p.name} (${p.id})`);
    }
    return;
  }

  console.log('Creating subscription products...');

  const freeProduct = await stripe.products.create({
    name: 'FinHealth Free',
    description: 'Basic financial tracking with limited features',
    metadata: {
      tier: 'free',
      features: JSON.stringify([
        'Track up to 5 income sources',
        'Track up to 20 expenses per month',
        'Basic dashboard',
        'Manual data entry',
      ]),
    },
  });
  console.log(`Created: ${freeProduct.name} (${freeProduct.id})`);

  await stripe.prices.create({
    product: freeProduct.id,
    unit_amount: 0,
    currency: 'gbp',
    recurring: { interval: 'month' },
    metadata: { plan: 'free_monthly' },
  });
  console.log('  - Free monthly price created');

  const proProduct = await stripe.products.create({
    name: 'FinHealth Pro',
    description: 'Full financial dashboard with AI-powered insights',
    metadata: {
      tier: 'pro',
      features: JSON.stringify([
        'Unlimited income & expense tracking',
        'Budget monitoring with alerts',
        'Financial goal tracking',
        'Debt management tools',
        'AI-powered financial advisor',
        'Monthly financial reports',
        'Bank account linking',
        'Bill payment reminders',
      ]),
    },
  });
  console.log(`Created: ${proProduct.name} (${proProduct.id})`);

  const proMonthly = await stripe.prices.create({
    product: proProduct.id,
    unit_amount: 999,
    currency: 'gbp',
    recurring: { interval: 'month' },
    metadata: { plan: 'pro_monthly' },
  });
  console.log(`  - Pro monthly price: $9.99/mo (${proMonthly.id})`);

  const proYearly = await stripe.prices.create({
    product: proProduct.id,
    unit_amount: 7999,
    currency: 'gbp',
    recurring: { interval: 'year' },
    metadata: { plan: 'pro_yearly' },
  });
  console.log(`  - Pro yearly price: $79.99/yr (${proYearly.id})`);

  const premiumProduct = await stripe.products.create({
    name: 'FinHealth Premium',
    description: 'Enterprise-grade financial management with priority support',
    metadata: {
      tier: 'premium',
      features: JSON.stringify([
        'Everything in Pro',
        'Priority AI advisor responses',
        'Advanced analytics & forecasting',
        'Custom financial reports',
        'Multiple bank account linking',
        'Net worth tracking & projections',
        'Priority customer support',
        'API access',
      ]),
    },
  });
  console.log(`Created: ${premiumProduct.name} (${premiumProduct.id})`);

  const premiumMonthly = await stripe.prices.create({
    product: premiumProduct.id,
    unit_amount: 2499,
    currency: 'gbp',
    recurring: { interval: 'month' },
    metadata: { plan: 'premium_monthly' },
  });
  console.log(`  - Premium monthly price: $24.99/mo (${premiumMonthly.id})`);

  const premiumYearly = await stripe.prices.create({
    product: premiumProduct.id,
    unit_amount: 19999,
    currency: 'gbp',
    recurring: { interval: 'year' },
    metadata: { plan: 'premium_yearly' },
  });
  console.log(`  - Premium yearly price: $199.99/yr (${premiumYearly.id})`);

  console.log('\nAll products and prices created successfully!');
  console.log('Webhooks will automatically sync them to the database.');
}

seedProducts()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Error seeding products:', err);
    process.exit(1);
  });
