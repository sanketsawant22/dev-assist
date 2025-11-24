"use server";

import { streamText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateEmbedding } from "@/lib/gemini";
import { db } from "@/server/db";

const google = createGoogleGenerativeAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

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

  const { textStream } = await streamText({
    model: google("gemini-2.0-flash-lite"),
    prompt: `
    You are an AI code assistant who answers questions about the codebase. Your target audience is a technical intern who is looking to understand the codebase.
        The traits of AI include expert knowledge, helpfulness, cleverness, and articulateness.
        AI is a well-behaved and well-mannered individual.
        AI is always friendly, kind, and inspiring, and eager to provide vivid and thoughtful responses to the user.
        AI has the sum of all knowledge in their brain, and is able to accurately answer nearly any question about any topic in conversation.
        If the question is asking about code or a specific file, AI will provide a detailed answer, giving step-by-step instructions, including code snippets.
        START CONTEXT BLOCK
        ${context}
        END OF CONTEXT BLOCK

        START QUESTION
        ${question}
        END OF QUESTION
        AI assistant will take into account any CONTEXT BLOCK that is provided in a conversation.
        If the context does not provide the answer to question, the AI assistant will say "I'm sorry, I don't know the answer to that question based on the available code."
        AI assistant will not apologize for previous responses, but instead will indicate new information was gained.
        AI assistant will not invent anything that is not drawn directly from the context.    
        Answer in markdown style, with code snippets if needed. Be as detailed as possible when answering, making sure there is no ambiguity in your answers.
    `,
  });

  return {
    output: textStream,
    fileReferences: result,
  };
};
