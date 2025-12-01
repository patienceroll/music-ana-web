import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'export',  // 关键：启用静态导出
  trailingSlash: true,  // 确保链接正确
  images: {
    unoptimized: true,  // 不使用 Next.js 图片优化
  },
  assetPrefix: '.',  // 关键：使用相对路径
};

export default nextConfig;
