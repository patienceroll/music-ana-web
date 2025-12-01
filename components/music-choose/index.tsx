// components/music-choose/index.tsx
"use client";

import { useState, useRef } from "react";
import { Upload, FileAudio } from "lucide-react";

export default function MusicChoose({
  onFileSelect,
}: {
  onFileSelect?: (file: File) => void;
}) {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function onFileChange(file: File) {
    // 检查是否为音频文件
    const allowedTypes = [
      "audio/mpeg",
      "audio/wav",
      "audio/mp3",
      "audio/flac",
      "audio/aac",
      "audio/ogg",
    ];
    if (!allowedTypes.includes(file.type)) {
      alert("请选择有效的音频文件 (mp3, wav, flac, aac, ogg)");
      return;
    }

    onFileSelect?.(file);
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (files && files.length > 0) {
      onFileChange(files[0]);
    }
  }

  function onDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(true);
  }

  function onDragLeave() {
    setIsDragOver(false);
  }

  function onClick() {
    fileInputRef.current?.click();
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      onFileChange(files[0]);
    }
  }

  return (
    <div className="flex flex-col items-center justify-center">
      <div
        className={`w-full max-w-2xl h-96 rounded-2xl shadow-xl flex flex-col items-center justify-center transition-all duration-300 ease-in-out cursor-pointer
          ${
            isDragOver
              ? "bg-primary/10 border-2 border-dashed border-primary scale-105"
              : "bg-background border-2 border-dashed border-foreground/30 hover:border-foreground/50"
          }
          `}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={onClick}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={onInputChange}
          accept="audio/*"
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center space-y-6 p-8">
          <div
            className={`w-20 h-20 rounded-full flex items-center justify-center
            ${
              isDragOver
                ? "bg-primary text-background"
                : "bg-primary/10 text-primary"
            }
          `}
          >
            {isDragOver ? <Upload size={40} /> : <FileAudio size={40} />}
          </div>

          <div className="text-center">
            <h3 className="text-2xl font-bold text-foreground">
              {isDragOver ? "释放文件以上传" : "选择音乐文件"}
            </h3>
            <p className="text-foreground/70 mt-2">
              {isDragOver ? "将文件拖放到此处" : "点击或将音乐文件拖拽到此区域"}
            </p>
            <p className="text-foreground/50 text-sm mt-4">
              支持 MP3, WAV, FLAC, AAC, OGG 格式
            </p>
          </div>

          <button
            type="button"
            className="px-6 py-3 bg-gradient-to-r from-primary to-primary-dark text-background rounded-full font-medium hover:from-primary-dark hover:to-primary-dark focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 dark:focus:ring-offset-background transition-all transform hover:scale-105 shadow-lg"
          >
            浏览文件
          </button>
        </div>
      </div>
    </div>
  );
}