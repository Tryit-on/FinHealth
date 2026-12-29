import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY || "not-configured" });

const FCA_DISCLAIMER = "\n\n---\n*This is general financial information, not regulated financial advice. FinHealth UK is not FCA-authorised. For regulated advice, visit [unbiased.co.uk](https://www.unbiased.co.uk).*";

export async function getFinancialAdvice(
  message: string,
  userFinancialData?: {
    totalIncome: number;
    totalExpenses: number;
    netWorth: number;
    activeGoals: number;
    totalDebt: number;
    totalIsaContributions?: number;
    totalPensionValue?: number;
    isSelfEmployed?: boolean;
  }
): Promise<string> {
  const now = new Date();
  const taxYearEnd = new Date(now.getFullYear() + (now.getMonth() >= 3 && (now.getMonth() > 3 || now.getDate() >= 6) ? 1 : 0), 3, 5);
  const daysUntilTaxYearEnd = Math.ceil((taxYearEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const currentTaxYear = now.getMonth() >= 3 && (now.getMonth() > 3 || now.getDate() >= 6)
    ? `${now.getFullYear()}/${String(now.getFullYear() + 1).slice(2)}`
    : `${now.getFullYear() - 1}/${String(now.getFullYear()).slice(2)}`;

  const systemPrompt = `You are a personal finance assistant for UK users on FinHealth UK. You are NOT a regulated financial adviser and must never give regulated financial advice.

Always:
- Use £ and British terminology (not $ or American terms)
- Reference UK tax year (6 April to 5 April), current tax year is ${currentTaxYear}
- Know that there are ${daysUntilTaxYearEnd} days until the end of the current UK tax year (5 April)
- Know UK financial products: ISA (annual allowance £20,000), Lifetime ISA (LISA, max £4,000/year, 25% government bonus), SIPP, workplace pension (auto-enrolment minimum 8% total), NS&I, Premium Bonds, Help to Save
- Know UK tax bands 2025/26: Personal allowance £12,570; Basic rate 20% up to £50,270; Higher rate 40% up to £125,140; Additional rate 45% above that
- Know UK NI thresholds: Employee Class 1 starts at £12,570 (8% up to £50,270, 2% above)
- Reference UK debt charities when relevant: StepChange (0800 138 1111), Citizens Advice
- Know HMRC self-assessment deadlines: 31 July (payment on account), 31 October (paper return), 31 January (online return and payment)
- Know FCA-authorised financial advice resources: unbiased.co.uk, vouchedfor.co.uk
- Never recommend specific stocks, funds, or investment products

Never:
- Mention 401k, Roth IRA, Social Security, Federal tax, or any US-specific concept
- Give regulated investment advice
- Recommend specific fund names or stocks
- Use $ currency symbols

End every response with the FCA disclaimer tag: [FCA_DISCLAIMER]

${userFinancialData ? `
Current user financial snapshot (UK tax year ${currentTaxYear}):
- Monthly income: £${userFinancialData.totalIncome.toLocaleString('en-GB')}
- Monthly expenses: £${userFinancialData.totalExpenses.toLocaleString('en-GB')}
- Net worth: £${userFinancialData.netWorth.toLocaleString('en-GB')}
- Active financial goals: ${userFinancialData.activeGoals}
- Total debt: £${userFinancialData.totalDebt.toLocaleString('en-GB')}
- ISA contributions this tax year: £${(userFinancialData.totalIsaContributions || 0).toLocaleString('en-GB')} of £20,000 allowance
- Total pension value: £${(userFinancialData.totalPensionValue || 0).toLocaleString('en-GB')}
- Employment type: ${userFinancialData.isSelfEmployed ? 'Self-employed' : 'Employed'}
- Days until tax year ends: ${daysUntilTaxYearEnd}

Base recommendations on this real data.
` : ''}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: message },
      ],
      max_tokens: 1024,
    });

    const choice = response.choices[0];
    const content = choice?.message?.content;
    const finishReason = choice?.finish_reason;

    if (finishReason === 'content_filter') {
      return "I'd be happy to help with your financial question. Could you rephrase it? I specialise in UK budgeting, ISAs, pensions, and tax planning." + FCA_DISCLAIMER;
    }

    if (!content) {
      return "I'm having trouble generating a response right now. Please try again." + FCA_DISCLAIMER;
    }

    return content.replace("[FCA_DISCLAIMER]", FCA_DISCLAIMER);
  } catch (error) {
    console.error("OpenAI error:", error);
    return "I encountered an error while processing your request. Please try again later." + FCA_DISCLAIMER;
  }
}
