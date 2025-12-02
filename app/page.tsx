// app/page.tsx
"use client";

import { useState, useRef } from "react";
import { Music, Upload, FileAudio, X } from "lucide-react";

import Musicchoose from "@/components/music-choose";
import MusicMeta from "@/components/music-meta";
import InstrumentDetector from "@/components/instrument-detector";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  return (
    <div className="min-h-screen bg-linear-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-black font-sans">
      <main className="container mx-auto px-4 py-8 sm:py-12 md:py-16">
        {!file && <Musicchoose onFileSelect={setFile} />}
        {file && <MusicMeta file={file} />}
        {file && <InstrumentDetector file={file} />}
      </main>
    </div>
  );
}
