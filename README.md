# Hyundai Automotive AI Assistant (RAG)

An AI-powered automotive assistant that answers questions about Hyundai vehicles using information extracted from uploaded PDF brochures.

## 1. System Architecture

The application uses Retrieval-Augmented Generation (RAG) to provide answers grounded in Hyundai vehicle brochures.

### Architecture Components

- **Next.js App Router:** Frontend dashboard, login page, and backend API routes.
- **Supabase Authentication:** Email and password authentication.
- **Supabase Storage:** Private `brochures` bucket for PDF files.
- **Supabase PostgreSQL:** Stores document metadata and extracted text chunks.
- **pgvector:** Performs similarity searches using vector embeddings.
- **Google Gemini API:** Generates embeddings and AI responses.
- **Vercel:** Deployment and hosting platform.

### Application Workflow

1. User logs in to the application.
2. User uploads a Hyundai vehicle brochure in PDF format.
3. The application extracts text from the PDF.
4. Text is divided into smaller chunks.
5. Gemini generates 768-dimensional embeddings.
6. Embeddings are stored in Supabase using pgvector.
7. When a user asks a question, relevant document chunks are retrieved.
8. Gemini generates an answer using the retrieved brochure information.

## 2. Tech Stack

- Next.js (App Router)
- TypeScript
- Tailwind CSS
- Supabase (`@supabase/ssr`, `@supabase/supabase-js`)
- PostgreSQL and pgvector
- Google Gemini API (`@google/genai`)
- `gemini-embedding-001` for embeddings
- `gemini-2.5-flash` for AI responses
- `pdf-parse` for PDF text extraction
- `react-markdown` and `remark-gfm` for Markdown rendering
- `lucide-react` for icons

## 3. Main Features

- Email and password authentication
- PDF brochure upload and indexing
- Vehicle model selection
- Semantic search using vector embeddings
- AI-powered question answering
- Cross-model comparisons
- Variant comparisons
- Source-based answers
- Hallucination guardrails
- Protected dashboard routes

## 4. Local Setup

### Prerequisites

- Node.js (LTS version)
- npm
- Git
- Supabase account
- Google AI Studio API key

### Installation

Clone the repository:

```bash
git clone https://github.com/YOUR_USERNAME/hyundai-ai-assistant.git
```

Open the project folder:

```bash
cd hyundai-ai-assistant
```

Install dependencies:

```bash
npm install
```

Create a `.env.local` file in the project root and add the required environment variables.

Start the development server:

```bash
npm run dev
```

Open the application:

```text
http://localhost:3000
```

## 5. Environment Variables

Create a `.env.local` file with these variable names:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
GEMINI_API_KEY=
```

**Security:** Never commit `.env.local` or expose API keys and service-role credentials in source code or public repositories.

## 6. Supabase Configuration

Create the following resources in Supabase:

- Private Storage bucket: `brochures`
- Table: `documents`
- Table: `document_chunks`
- Vector search function: `match_brochure_chunks`

Enable the pgvector extension for similarity search.

## 7. Demo Login

- **Email:** demo@hyundai.com
- **Password:** Demo@1234

Use these credentials only if the demo account has been created and configured in Supabase Authentication.

## 8. API Routes

| API Route | Purpose |
|---|---|
| `/api/documents/upload` | Uploads and indexes PDF brochures |
| `/api/chat` | Retrieves relevant content and generates AI answers |

## 9. Live Application

Add your deployed application URL here after deployment:

```text
https://YOUR-PROJECT.vercel.app
```

## 10. Project Goal

The goal of this project is to build an intelligent automotive assistant that helps users understand Hyundai vehicles, compare models and variants, and make informed decisions using information retrieved from official vehicle brochures.