import { requireAuth } from "@/lib/auth-utils";
import { backendFetch } from "@/lib/backend";
import type { Document } from "@/types/models";
import { DocsClient } from "./docs-client";

export default async function DocsPage() {
  await requireAuth();
  const { documents: docs } = await backendFetch<{ documents: Document[] }>("/documents");

  return (
    <div className="product-page product-page--redesigned">
      <header className="product-header">
        <div>
          <p className="product-eyebrow">学习资料与笔记</p>
          <h1 className="product-title">阅读与文档</h1>
          <p className="product-subtitle">记录课堂笔记、错题复盘与阅读摘录，支持导入导出 Markdown 文件。</p>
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
