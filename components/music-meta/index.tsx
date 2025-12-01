// components/music-meta/index.tsx
"use client";

import { useState, useEffect, useRef } from "react";
import { ChevronDown, Music, Calendar, Clock, FileText, Hash } from "lucide-react";

type AudioMetadata = {
  name: string;
  size: number;
  type: string;
  lastModified: number;
  duration?: number;
  sampleRate?: number;
  channels?: number;
};

export default function MusicMetadata({ file }: { file: File }) {
  const [metadata, setMetadata] = useState<AudioMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const loadMetadata = async () => {
      try {
        setIsLoading(true);
        
        // 创建临时的audio元素获取基本元数据
        const audio = new Audio();
        audio.src = URL.createObjectURL(file);
        
        // 等待元数据加载完成
        await new Promise<void>((resolve, reject) => {
          audio.addEventListener('loadedmetadata', () => resolve());
          audio.addEventListener('error', () => reject(new Error('Failed to load audio')));
        });
        
        // 初始化AudioContext
        const AudioContext = window.AudioContext
        audioContextRef.current = new AudioContext();
        
        // 获取更多音频信息
        const arrayBuffer = await file.arrayBuffer();
        const audioBuffer = await audioContextRef.current.decodeAudioData(arrayBuffer);
        
        const audioData: AudioMetadata = {
          name: file.name,
          size: file.size,
          type: file.type,
          lastModified: file.lastModified,
          duration: audio.duration,
          sampleRate: audioBuffer.sampleRate,
          channels: audioBuffer.numberOfChannels
        };
        
        setMetadata(audioData);
      } catch (err) {
        setError("无法解析音频文件元数据");
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };

    loadMetadata();

    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, [file]);

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };


  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const formatDate = (timestamp: number): string => {
    return new Date(timestamp).toLocaleDateString();
  };

  if (isLoading) {
    return (
      <div className="w-full rounded-2xl bg-background border border-foreground/10 shadow-lg p-6">
        <div className="animate-pulse flex flex-col space-y-4">
          <div className="h-8 bg-foreground/10 rounded w-3/4"></div>
          <div className="h-4 bg-foreground/10 rounded w-1/2"></div>
          <div className="h-4 bg-foreground/10 rounded w-1/3"></div>
        </div>
      </div>
    );
  }

  if (error || !metadata) {
    return (
      <div className="w-full rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 shadow-lg p-6">
        <div className="text-red-700 dark:text-red-300 text-center">
          <p>{error || "无法加载元数据"}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full rounded-2xl bg-background border border-foreground/10 shadow-lg overflow-hidden">
      {/* 主要信息 - 始终显示 */}
      <div className="p-6">
        <div className="flex items-start space-x-4">
          <div className="bg-primary/10 p-3 rounded-lg">
            <Music className="text-primary" size={24} />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold text-foreground truncate" title={metadata.name}>
              {metadata.name}
            </h2>
            <p className="text-foreground/60 text-sm mt-1">
              {formatFileSize(metadata.size)}
            </p>
          </div>
        </div>
      </div>

      {/* 折叠面板触发器 */}
      <button
        className="flex items-center justify-between w-full px-6 py-4 text-left bg-foreground/5 hover:bg-foreground/10 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <span className="text-foreground/80 font-medium">
          {isExpanded ? "隐藏详细信息" : "显示详细信息"}
        </span>
        <ChevronDown 
          className={`text-foreground/60 transition-transform ${isExpanded ? "rotate-180" : ""}`} 
          size={20} 
        />
      </button>

      {/* 折叠面板内容 */}
      {isExpanded && (
        <div className="border-t border-foreground/10 p-6 space-y-4 animate-in slide-in-from-top-2 duration-200">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <DetailItem 
              icon={<Calendar className="text-primary" size={18} />} 
              label="修改时间" 
              value={formatDate(metadata.lastModified)} 
            />
            
            <DetailItem 
              icon={<FileText className="text-primary" size={18} />} 
              label="文件类型" 
              value={metadata.type || "未知"} 
            />
            
            {metadata.duration !== undefined && (
              <DetailItem 
                icon={<Clock className="text-primary" size={18} />} 
                label="时长" 
                value={formatDuration(metadata.duration)} 
              />
            )}
            
            {metadata.sampleRate !== undefined && (
              <DetailItem 
                icon={<Hash className="text-primary" size={18} />} 
                label="采样率" 
                value={`${metadata.sampleRate} Hz`} 
              />
            )}
            
            {metadata.channels !== undefined && (
              <DetailItem 
                icon={<Music className="text-primary" size={18} />} 
                label="声道数" 
                value={metadata.channels === 1 ? "单声道" : "立体声"} 
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function DetailItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start space-x-3">
      <div className="mt-0.5">
        {icon}
      </div>
      <div>
        <p className="text-sm text-foreground/60">{label}</p>
        <p className="text-foreground font-medium">{value}</p>
      </div>
    </div>
  );
}




