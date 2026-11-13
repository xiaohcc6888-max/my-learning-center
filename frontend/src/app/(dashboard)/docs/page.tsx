import { requireAuth } from "@/lib/auth-utils";
import { backendFetch } from "@/lib/backend";
import type { Document } from "@/types/models";
import { DocsClient } from "./docs-client";

export default async function DocsPage() {
  const user = await requireAuth();
  const { documents: docs } = await backendFetch<{ documents: Document[] }>("/documents");

  return (
    <div className="product-page product-page--redesigned">
      <header className="product-header">
        <div>
          <p className="product-eyebrow">Doc studio</p>
          <h1 className="product-title">文档</h1>

        </div>
      </header>

      <DocsClient
        documents={docs.map((d) => ({
          id: d.id,
          title: d.title,
          updatedAt: d.updatedAt.toISOString(),
        }))}
      />
    </div>
  );
}
