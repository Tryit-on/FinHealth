// OpenAI integration for AI Financial Advisor
// This uses Replit's AI Integrations service (no API key required, billed to credits)
import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY
});

export async function getFinancialAdvice(
  message: string,
  userFinancialData?: {
    totalIncome: number;
    totalExpenses: number;
    netWorth: number;
    activeGoals: number;
    totalDebt: number;
  }
): Promise<string> {
  const systemPrompt = `You are a professional financial advisor AI assistant providing personal finance guidance and budgeting recommendations to users of a financial wellness application called FinHealth.

Your expertise covers: budgeting, saving strategies, debt management, financial goal planning, expense tracking, and income optimization.

Guidelines for responses:
- Provide clear, actionable financial planning advice
- Be concise and practical
- Focus on budgeting and money management strategies
- Use encouraging and supportive language
- Explain concepts in simple terms
- Consider both immediate and long-term financial wellness

${userFinancialData ? `
User's current financial summary:
- Monthly Income: $${userFinancialData.totalIncome.toLocaleString()}
- Monthly Expenses: $${userFinancialData.totalExpenses.toLocaleString()}
- Net Worth: $${userFinancialData.netWorth.toLocaleString()}
- Active Financial Goals: ${userFinancialData.activeGoals}
- Total Debt: $${userFinancialData.totalDebt.toLocaleString()}

Base your financial recommendations on this data.
` : ''}`;

  try {
    // the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
    const response = await openai.chat.completions.create({
      model: "gpt-5",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: message }
      ],
      max_completion_tokens: 4096, // Increased to allow for longer responses with financial context
    });

    const choice = response.choices[0];
    const content = choice?.message?.content;
    const finishReason = choice?.finish_reason;
    
    // Handle different finish reasons
    if (finishReason === 'content_filter') {
      console.warn("OpenAI content filter triggered. Request may have been misinterpreted.");
      return "I'd be happy to help with your financial question. Could you please rephrase it? I specialize in budgeting, saving, and financial planning advice.";
    }
    
    if (finishReason === 'length') {
      console.warn("OpenAI response truncated due to token limit.");
      // Return partial content if available, otherwise suggest shorter question
      return content || "I apologize, but my response was too long. Could you ask a more specific question?";
    }
    
    if (!content) {
      console.error("OpenAI returned empty response:", JSON.stringify(response));
      return "I apologize, but I'm having trouble generating a response right now. Please try again.";
    }
    
    return content;
  } catch (error) {
    console.error("Error getting financial advice:", error);
    return "I apologize, but I encountered an error while processing your request. Please try again later.";
  }
}
