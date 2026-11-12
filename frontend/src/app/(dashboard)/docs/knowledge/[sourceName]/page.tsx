import { requireAuth } from "@/lib/auth-utils";
import { backendFetch } from "@/lib/backend";
import { notFound } from "next/navigation";
import { DocStudioClient } from "../../[id]/doc-studio-client";

export const dynamic = "force-dynamic";

function toTitle(sourceName: string) {
  return sourceName.replace(/\.(txt|md|markdown)$/i, "") || sourceName;
}

export default async function KnowledgeDocReadPage({
  params,
}: {
  params: Promise<{ sourceName: string }>;
}) {
  const user = await requireAuth();
  const { sourceName } = await params;
  const decoded = decodeURIComponent(sourceName);

  const { document } = await backendFetch<{ document: {sourceName:string;content:string} }>(`/knowledge/documents/${encodeURIComponent(decoded)}`);
  const content = document.content;

  return (
    <DocStudioClient
      docId={`knowledge:${encodeURIComponent(decoded)}`}
      title={toTitle(document.sourceName)}
      initialContent={content}
      readOnly
      backHref="/docs"
      backLabel="返回知识库"
      backNavigation="replace"
    />
  );
}
