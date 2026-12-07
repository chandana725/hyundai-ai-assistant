
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

export async function POST(req: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { message, history } = await req.json();

    if (typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { error: "A message is required" },
        { status: 400 }
      );
    }

    // 1. Embed user question
    const embedRes = await ai.models.embedContent({
      model: "gemini-embedding-001",
      contents: message,
      config: { outputDimensionality: 768 },
    });

    const queryEmbedding = embedRes.embeddings?.[0]?.values;

    if (!queryEmbedding || queryEmbedding.length !== 768) {
      throw new Error("Failed to generate a valid question embedding");
    }

    // 2. Retrieve the 12 most relevant brochure chunks
    const { data: chunks, error: retrievalError } =
      await supabaseAdmin.rpc("match_brochure_chunks", {
        query_embedding: queryEmbedding,
        match_threshold: 0.3,
        match_count: 12,
      });

    if (retrievalError) throw retrievalError;

    const contextText =
      chunks && chunks.length > 0
        ? chunks
            .map((c: { content: string }) => c.content)
            .join("\n\n---\n\n")
        : "NO RELEVANT BROCHURE DATA FOUND.";

    // 3. Instructions for grounded answers
    const systemInstruction = `
You are an expert Hyundai Automotive Consultant.

Answer customer questions strictly using ONLY the provided brochure excerpts below.

RULES:

1. GROUNDING:
Do NOT invent, assume, or extrapolate any specifications, features, prices, or engine figures.
If spaces are available, compare them and give a recommendation.

2. FORMATTING:
- When comparing vehicles or variants, output a clean Markdown comparison table covering Engine/Performance, Safety, Comfort, and Technology where available.
- When listing features, use structured bullet points grouped by category.
- When recommending a vehicle, map the customer's stated requirements directly to verified brochure features.

3. CITATIONS:
Cite the exact brochure file name at the end of claims or table sections.
Example: [Source: Hyundai_Alcazar_Brochure.pdf]

BROCHURE EXCERPTS:
${contextText}
`;

    // 4. Prepare conversation history
    const chatHistory = (Array.isArray(history) ? history : [])
      .filter(
        (msg: { role?: string; text?: string }) =>
          (msg.role === "user" || msg.role === "model") &&
          typeof msg.text === "string"
      )
      .map((msg: { role: string; text: string }) => ({
        role: msg.role as "user" | "model",
        parts: [{ text: msg.text }],
      }));

    // 5. Generate a strictly grounded answer
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: [
        ...chatHistory,
        { role: "user", parts: [{ text: message }] },
      ],
      config: {
        systemInstruction,
        temperature: 0.2,
      },
    });

    return NextResponse.json({
      reply: response.text ?? "No response generated.",
    });
  } catch (error: unknown) {
    console.error("Chat error:", error);

    const errorMessage =
      error instanceof Error ? error.message : "Chat failed";

    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
