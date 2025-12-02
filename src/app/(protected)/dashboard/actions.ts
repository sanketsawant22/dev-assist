"use server";

import { generateText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateEmbedding } from "@/lib/gemini";
import { db } from "@/server/db";

const google = createGoogleGenerativeAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

// Helper to simulate streaming from a complete text
async function* streamTextFromString(text: string) {
  // Split into chunks for smoother streaming
  const chunkSize = 5; // characters per chunk
  for (let i = 0; i < text.length; i += chunkSize) {
    yield text.slice(i, i + chunkSize);
    // Small delay to simulate streaming (adjust for faster/slower)
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

export const askQuestion = async (question: string, projectId: string) => {
  // Make embedding
  const queryVector = await generateEmbedding(question);
  const vectorQuery = `[${queryVector.join(",")}]`;

  // Fetch relevant files
  const result = await db.$queryRaw<{ fileName: string; sourceCode: string; summary: string }[]>`
    SELECT "fileName", "sourceCode", "summary",
    1 - ("summaryEmbedding" <=> ${vectorQuery}::vector) AS similarity
    FROM "SourceCodeEmbedding"
    WHERE "projectId" = ${projectId}
    AND 1 - ("summaryEmbedding" <=> ${vectorQuery}::vector) > 0.5
    ORDER BY similarity DESC
    LIMIT 10;
  `;

  // Build context
  let context = "";
  for (const doc of result) {
    context += `
        source: ${doc.fileName}
        code content: ${doc.sourceCode}
        summary: ${doc.summary}
        `;
  }

  // Use generateText to get complete response first, ensuring completion
  const { text } = await generateText({
    model: google("gemini-2.5-flash-lite"),
    temperature: 0.3,
    prompt: `
You are an AI code assistant who answers questions about the codebase. Your target audience is a technical intern who is looking to understand the codebase.

CRITICAL: Provide a CONCISE, SUMMARY-STYLE answer. Be brief but complete. Focus on key points only. Avoid lengthy explanations and unnecessary details.

START CONTEXT BLOCK
${context}
END OF CONTEXT BLOCK

START QUESTION
${question}
END OF QUESTION

RESPONSE STYLE:
- Keep responses SHORT and TO THE POINT (2-4 paragraphs maximum)
- Use bullet points for lists instead of long paragraphs
- Focus on WHAT and WHERE, not extensive HOW explanations
- Mention key files, functions, or components briefly
- Only include code snippets if absolutely necessary for understanding
- Use markdown formatting (headings, bullets, backticks for code references)

RESPONSE STRUCTURE:
1. Brief overview (1-2 sentences)
2. Key points (3-5 bullet points)

IMPORTANT RULES:
- Be concise - aim for 150-300 words total
- Complete your answer - don't cut off mid-sentence
- Focus on the essential information only
- Avoid repeating information
- Don't explain every detail - just the key concepts

If the context does not provide enough information, say: "I'm sorry, I don't have enough information in the codebase to answer this question."

Now provide your concise, summary-style answer:
    `,
  });

  console.log("Generated complete response, length:", text.length);

  return {
    output: streamTextFromString(text),
    fileReferences: result,
  };
};
