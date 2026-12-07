
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { GoogleGenAI } from "@google/genai";
import pdf from "pdf-parse";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

function chunkText(
  text: string,
  chunkSize = 1000,
  overlap = 200
): string[] {
  const cleanText = text.replace(/\s+/g, " ").trim();
  const chunks: string[] = [];
  let start = 0;

  while (start < cleanText.length) {
    chunks.push(cleanText.slice(start, start + chunkSize));
    start += chunkSize - overlap;
  }

  return chunks;
}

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

    const formData = await req.formData();
    const file = formData.get("file") as File;
    const vehicleModel = formData.get("vehicleModel") as string;

    if (!file || !vehicleModel) {
      return NextResponse.json(
        { error: "File and vehicle model required" },
        { status: 400 }
      );
    }

    if (file.type !== "application/pdf") {
      return NextResponse.json(
        { error: "Only PDF files are allowed" },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const storagePath = `${user.id}/${Date.now()}_${file.name}`;

    // 1. Upload PDF to Supabase Storage
    const { error: uploadError } = await supabaseAdmin.storage
      .from("brochures")
      .upload(storagePath, buffer, {
        contentType: "application/pdf",
      });

    if (uploadError) throw uploadError;

    // 2. Insert Document record with processing status
    const { data: docRecord, error: docError } =
      await supabaseAdmin
        .from("documents")
        .insert({
          user_id: user.id,
          file_name: file.name,
          vehicle_model: vehicleModel,
          storage_path: storagePath,
          status: "processing",
        })
        .select()
        .single();

    if (docError) throw docError;

    try {
      // 3. Extract text from the PDF
      const pdfData = await pdf(buffer);

      // Split text into chunks and add vehicle metadata
      const chunks = chunkText(pdfData.text).map(
        (chunk) =>
          `[Vehicle: Hyundai ${vehicleModel} | Source: ${file.name}]\n${chunk}`
      );

      if (chunks.length === 0) {
        throw new Error("No readable text found in the PDF");
      }

      // 4. Generate Gemini embeddings in batches
      const rows: {
        document_id: string;
        vehicle_model: string;
        file_name: string;
        content: string;
        embedding: number[];
      }[] = [];

      const BATCH_SIZE = 20;

      for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
        const batch = chunks.slice(i, i + BATCH_SIZE);

        const embedRes = await ai.models.embedContent({
          model: "gemini-embedding-001",
          contents: batch,
          config: {
            outputDimensionality: 768,
          },
        });

        batch.forEach((content, j) => {
          const embedding = embedRes.embeddings?.[j]?.values;

          if (!embedding || embedding.length !== 768) {
            throw new Error("Gemini returned an invalid embedding");
          }

          rows.push({
            document_id: docRecord.id,
            vehicle_model: vehicleModel,
            file_name: file.name,
            content,
            embedding,
          });
        });
      }

      // 5. Store chunks and embeddings in Supabase
      const { error: chunkError } = await supabaseAdmin
        .from("document_chunks")
        .insert(rows);

      if (chunkError) throw chunkError;

      // 6. Mark the brochure as indexed
      const { error: updateError } = await supabaseAdmin
        .from("documents")
        .update({ status: "indexed" })
        .eq("id", docRecord.id);

      if (updateError) throw updateError;

      return NextResponse.json({
        success: true,
        documentId: docRecord.id,
        chunks: rows.length,
      });
    } catch (indexError) {
      await supabaseAdmin
        .from("documents")
        .update({ status: "failed" })
        .eq("id", docRecord.id);

      throw indexError;
    }
  } catch (error: unknown) {
    console.error("Upload error:", error);

    const message =
      error instanceof Error ? error.message : "Upload failed";

    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

// Allow up to 60 seconds for brochure processing
export const maxDuration = 60;
