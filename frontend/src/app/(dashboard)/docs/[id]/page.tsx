import { requireAuth } from "@/lib/auth-utils";
import { backendFetch } from "@/lib/backend";
import type { Document } from "@/types/models";
import { notFound } from "next/navigation";
import { DocStudioClient } from "./doc-studio-client";

export const dynamic = "force-dynamic";

export default async function DocStudioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuth();
  const { id } = await params;

  const { document: doc, readOnly: indexed } = await backendFetch<{ document: Document; readOnly: boolean }>(`/documents/${encodeURIComponent(id)}`);

  return (
    <DocStudioClient
      docId={doc.id}
      title={doc.title}
      initialContent={doc.content}
      initialUpdatedAt={doc.updatedAt.toISOString()}
      readOnly={Boolean(indexed)}
      backHref="/docs"
      backLabel={indexed ? "返回文档列表（已加入知识库，只读）" : "返回文档列表"}
    />
  );
}
