import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // Docker 部署: 生成自包含的最小运行时目录
  output: "standalone",
  turbopack: { root: process.cwd() },
  async rewrites() {
    return { beforeFiles: [{ source: "/api/:path*", destination: `${process.env.INTERNAL_API_URL || "http://127.0.0.1:8001"}/api/:path*` }] };
  },
  // ali-oss 的依赖树（urllib/proxy-agent）有 Turbopack 静态分析不了的老式 require，
  // 标记为服务端外部包，构建不打包、运行时由 Node 从 node_modules 直接 require。
  serverExternalPackages: ["ali-oss"],
};

export default nextConfig;
