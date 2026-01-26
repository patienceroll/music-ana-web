# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a **music analysis tool** (音乐分析工具) focused on **local audio processing and instrument detection** (本地音色识别). The application emphasizes complete client-side processing without server dependencies.

**Tech Stack:**
- Next.js 16.0.6 with App Router
- React 19.2.0 + TypeScript
- Tailwind CSS v4
- Static export (SSG) for deployment

**Language:** Chinese (zh-CN) - All UI text and metadata are in Chinese.

## Development Commands

```bash
yarn dev          # Start development server on http://localhost:3000
yarn build        # Build for production (static export)
yarn start        # Start production server
yarn lint         # Run ESLint
```

**Package Manager:** Yarn (evidenced by `yarn.lock` - always use `yarn` commands, not npm).

## Architecture Notes

### Static Export Configuration

This project is configured for **static site generation** (SSG) via `output: 'export'` in [next.config.ts](next.config.ts). Important implications:

- `assetPrefix: '.'` - All assets use relative paths
- `images.unoptimized: true` - Next.js Image Optimization is disabled
- `trailingSlash: true` - All routes require trailing slashes
- No API routes or server-side features can be used

### Path Aliases

TypeScript path alias is configured: `@/*` maps to the project root ([tsconfig.json:21-23](tsconfig.json#L21-L23)).

### Styling

- **Tailwind CSS v4** with inline configuration in [app/globals.css](app/globals.css)
- Custom CSS variables for theming
- Dark mode support via CSS
- Custom scrollbar styling

### App Structure

```
app/
├── layout.tsx     # Root layout with Chinese metadata
├── page.tsx       # Main page entry point
└── globals.css    # Global styles + Tailwind v4 config
```

**Font:** Geist Sans and Geist Mono from `next/font/google` (auto-optimized).

## Audio Processing Context

When implementing audio analysis features:
- Emphasize **local processing** - no server dependencies
- Consider using Web Audio API for browser-based audio analysis
- The project previously had instrument detection components (deleted in recent commits)
- Focus on client-side ML/inference capabilities (e.g., TensorFlow.js, ONNX Runtime)

## Chinese Language Support

All user-facing text should be in Chinese. The root layout sets `lang="zh-CN"`.
