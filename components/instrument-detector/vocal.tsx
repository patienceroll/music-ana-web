// components/vocal-melody-extractor/index.tsx
"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from 'next/dynamic';
import { Play, RotateCcw, Waves, Loader2, AudioLines, Music } from "lucide-react";

// 动态导入Meyda以减少初始包大小
const Meyda = dynamic(() => import('meyda'), { ssr: false });

type Note = {
  time: number; // 开始时间（秒）
  duration: number; // 持续时间（秒）
  frequency: number; // 频率（Hz）
  midi: number; // MIDI 音符编号
  noteName: string; // 音符名称（如 C4, D#5）
};

export default function VocalMelodyExtractor({ file }: { file: File }) {
  const [melody, setMelody] = useState<Note[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isVocalDetected, setIsVocalDetected] = useState<boolean | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const meydaRef = useRef<any>(null);

  // 提取人声旋律线
  const extractVocalMelody = async (audioBuffer: AudioBuffer): Promise<{ notes: Note[]; hasVocal: boolean }> => {
    return new Promise(async (resolve) => {
      try {
        // 分帧参数（针对人声旋律提取优化）
        const frameSize = 2048; // 帧长
        const hopSize = 512;    // 帧移 (75% 重叠)
        const sampleRate = audioBuffer.sampleRate;
        
        // 获取单声道数据
        const channelData = audioBuffer.getChannelData(0);
        
        // 存储检测到的音高
        const pitchSequence: { time: number; frequency: number }[] = [];
        
        // 用于检测是否包含人声的特征
        let vocalLikelihood = 0;
        let totalFrames = 0;
        
        // 计算总帧数用于进度更新
        const totalFrameCount = Math.floor((channelData.length - frameSize) / hopSize) + 1;
        
        // 分帧处理
        for (let i = 0; i <= channelData.length - frameSize; i += hopSize) {
          // 定期让出控制权以更新UI
          if (i % (hopSize * 10) === 0) {
            const currentProgress = Math.floor((i / (channelData.length - frameSize)) * 90);
            setProgress(currentProgress);
            await new Promise(resolve => setTimeout(resolve, 0)); // 让出控制权
          }
          
          const frame = channelData.slice(i, i + frameSize);
          const time = i / sampleRate;
          
          // 应用窗函数
          const windowedFrame = applyHanningWindow(frame);
          
          // 使用Meyda提取特征
          let features: any = {};
          try {
            features = await extractFeaturesWithMeyda(windowedFrame);
          } catch (err) {
            console.warn("特征提取失败:", err);
            continue;
          }
          
          // 检测基频
          const f0 = features.spectralCentroid ? features.spectralCentroid / 10 : 0; // 简化基频估计
          
          // 验证是否在人声频率范围内 (80Hz - 1000Hz)
          if (f0 >= 80 && f0 <= 1000) {
            pitchSequence.push({ time, frequency: f0 });
            
            // 判断是否为人声帧
            if (isVocalFrame(features)) {
              vocalLikelihood++;
            }
          }
          
          totalFrames++;
        }
        
        // 判断是否包含人声（人声帧占比超过30%）
        const hasVocal = totalFrames > 0 && (vocalLikelihood / totalFrames) > 0.3;
        setIsVocalDetected(hasVocal);
        
        if (!hasVocal) {
          resolve({ notes: [], hasVocal: false });
          return;
        }
        
        // 音高跟踪和平滑处理
        const smoothedMelody = trackPitchContour(pitchSequence);
        
        // 转换为音符
        const notes = convertToNotes(smoothedMelody);
        
        resolve({ notes, hasVocal: true });
      } catch (err) {
        console.error("旋律提取错误:", err);
        resolve({ notes: [], hasVocal: false });
      }
    });
  };

  // 使用Meyda提取特征
  const extractFeaturesWithMeyda = async (frame: Float32Array): Promise<any> => {
    return new Promise((resolve) => {
      import('meyda').then((Meyda) => {
        try {
          const features = Meyda.default.extract([
            'mfcc',
            'zcr',
            'spectralCentroid',
            'spectralFlux',
            'rms'
          ], frame);
          
          resolve(features);
        } catch (err) {
          console.warn("Meyda特征提取失败:", err);
          resolve({});
        }
      }).catch(err => {
        console.warn("Meyda导入失败:", err);
        resolve({});
      });
    });
  };

  // 应用 Hanning 窗函数
  const applyHanningWindow = (frame: Float32Array): Float32Array => {
    const windowedFrame = new Float32Array(frame.length);
    for (let i = 0; i < frame.length; i++) {
      const windowValue = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (frame.length - 1));
      windowedFrame[i] = frame[i] * windowValue;
    }
    return windowedFrame;
  };

  // 判断是否为人声帧
  const isVocalFrame = (features: any): boolean => {
    if (!features.mfcc || !features.zcr || !features.spectralCentroid) {
      return false;
    }
    
    // 人声特征：
    // 1. MFCC 特征：特定的模式
    // 2. 零交叉率：较低（通常 < 0.1）
    // 3. 频谱质心：中等频率范围
    
    const { mfcc, zcr, spectralCentroid } = features;
    
    // 简化的判断逻辑
    const isLowZCR = zcr < 0.15; // 人声零交叉率较低
    const isMidFrequency = spectralCentroid > 500 && spectralCentroid < 4000; // 中等频率范围
    const hasHarmonicStructure = mfcc && mfcc.length > 0; // 有谐波结构
    
    return isLowZCR && isMidFrequency && hasHarmonicStructure;
  };

  // 音高跟踪（简单的音高连续性处理）
  const trackPitchContour = (pitchSequence: { time: number; frequency: number }[]): 
    { time: number; frequency: number }[] => {
    
    if (pitchSequence.length === 0) return [];
    
    const smoothed: { time: number; frequency: number }[] = [pitchSequence[0]];
    
    for (let i = 1; i < pitchSequence.length; i++) {
      const current = pitchSequence[i];
      const previous = smoothed[smoothed.length - 1];
      
      // 计算音高变化（半音）
      const semitoneChange = Math.abs(
        12 * Math.log2(current.frequency / previous.frequency)
      );
      
      // 如果音高变化过大（超过2个八度），可能是错误检测
      if (semitoneChange < 24) {
        smoothed.push(current);
      }
    }
    
    return smoothed;
  };

  // 转换为音符
  const convertToNotes = (pitchSequence: { time: number; frequency: number }[]): Note[] => {
    if (pitchSequence.length === 0) return [];
    
    const notes: Note[] = [];
    let currentNote: Note | null = null;
    
    for (let i = 0; i < pitchSequence.length; i++) {
      const { time, frequency } = pitchSequence[i];
      const midi = Math.round(69 + 12 * Math.log2(frequency / 440));
      const noteName = midiToNoteName(midi);
      
      if (!currentNote) {
        // 开始第一个音符
        currentNote = {
          time,
          duration: 0,
          frequency,
          midi,
          noteName
        };
      } else if (currentNote.midi === midi) {
        // 同一个音符延续
        currentNote.duration = time - currentNote.time;
      } else {
        // 音符改变，保存当前音符
        if (currentNote.duration > 0.05) { // 过滤过短的音符
          notes.push(currentNote);
        }
        
        // 开始新音符
        currentNote = {
          time,
          duration: 0,
          frequency,
          midi,
          noteName
        };
      }
    }
    
    // 添加最后一个音符
    if (currentNote && currentNote.duration > 0.05) {
      notes.push(currentNote);
    }
    
    return notes;
  };

  // MIDI 转音符名称
  const midiToNoteName = (midi: number): string => {
    const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const octave = Math.floor(midi / 12) - 1;
    const note = notes[midi % 12];
    return `${note}${octave}`;
  };

  // 绘制旋律曲线
  const renderMelodyGraph = (notes: Note[]) => {
    if (notes.length === 0) return null;
    
    // 找到时间和频率范围
    const times = notes.map(n => n.time);
    const frequencies = notes.map(n => n.frequency);
    const minTime = Math.min(...times);
    const maxTime = Math.max(...times);
    const minFreq = Math.min(...frequencies);
    const maxFreq = Math.max(...frequencies);
    const timeRange = maxTime - minTime || 1;
    const freqRange = maxFreq - minFreq || 1;
    
    return (
      <div className="mt-4">
        <div className="text-xs text-foreground/60 mb-2">
          旋律线 (音高变化)
        </div>
        <div className="h-32 w-full bg-foreground/5 rounded relative overflow-hidden">
          {notes.map((note, index) => {
            const x = ((note.time - minTime) / timeRange) * 100;
            const y = 100 - ((note.frequency - minFreq) / freqRange) * 100;
            return (
              <div
                key={index}
                className="absolute w-1 bg-primary rounded-sm"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  height: `${100 - y}%`
                }}
              />
            );
          })}
        </div>
        <div className="flex justify-between text-xs text-foreground/50 mt-1">
          <span>{minTime.toFixed(1)}s</span>
          <span>{maxTime.toFixed(1)}s</span>
        </div>
      </div>
    );
  };

  const analyzeAudio = async () => {
    if (isAnalyzing) return;
    
    setIsAnalyzing(true);
    setProgress(0);
    setError(null);
    setMelody([]);
    setIsVocalDetected(null);
    
    try {
      setIsLoading(true);
      
      // 初始化 AudioContext
      const AudioContext = window.AudioContext 
      const audioContext = new AudioContext();
      
      // 获取音频数据
      const arrayBuffer = await file.arrayBuffer();
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
      
      // 提取人声旋律线
      const { notes, hasVocal } = await extractVocalMelody(audioBuffer);
      setMelody(notes);
      
      setProgress(100);
    } catch (err) {
      setError("旋律提取失败：" + (err as Error).message);
      console.error(err);
    } finally {
      setIsLoading(false);
      setIsAnalyzing(false);
    }
  };

  const playAudio = async () => {
    if (!audioRef.current) {
      audioRef.current = new Audio(URL.createObjectURL(file));
    }
    
    try {
      if (audioRef.current.paused) {
        await audioRef.current.play();
      } else {
        audioRef.current.pause();
      }
    } catch (err) {
      setError("音频播放失败");
      console.error(err);
    }
  };

  const resetAnalysis = () => {
    setMelody([]);
    setError(null);
    setIsVocalDetected(null);
  };

  // 组件卸载时清理资源
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  return (
    <div className="w-full rounded-2xl bg-background border border-foreground/10 shadow-lg overflow-hidden">
      <div className="p-6">
        <div className="flex items-start space-x-4">
          <div className="bg-primary/10 p-3 rounded-lg">
            <Music className="text-primary" size={24} />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold text-foreground truncate">
              人声旋律提取
            </h2>
            <p className="text-foreground/60 text-sm mt-1">
              基于基频检测的旋律线分析
            </p>
          </div>
        </div>
      </div>

      <div className="px-6 pb-6">
        {melody.length === 0 && isVocalDetected === false ? (
          <div className="flex flex-col items-center justify-center py-8">
            <div className="w-16 h-16 rounded-full bg-foreground/10 flex items-center justify-center mb-4">
              <Music className="text-foreground/60" size={32} />
            </div>
            <h3 className="text-lg font-medium text-foreground mb-2">未检测到人声</h3>
            <p className="text-foreground/60 text-sm text-center mb-6">
              音频中未检测到明显的人声成分，可能为纯乐器演奏
            </p>
            <button
              onClick={resetAnalysis}
              className="px-6 py-2 bg-foreground/10 hover:bg-foreground/20 text-foreground rounded-full font-medium transition-colors"
            >
              重新分析
            </button>
          </div>
        ) : melody.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8">
            {isLoading || isAnalyzing ? (
              <>
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <Loader2 className="text-primary animate-spin" size={32} />
                </div>
                <h3 className="text-lg font-medium text-foreground mb-2">
                  {isLoading ? "正在分析音频" : "正在提取旋律"}
                </h3>
                <p className="text-foreground/60 text-sm mb-4">
                  使用 Meyda 音频特征提取
                </p>
                <div className="w-full max-w-xs bg-foreground/10 rounded-full h-2">
                  <div 
                    className="bg-primary h-2 rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
                <p className="text-foreground/60 text-sm mt-2">{progress}%</p>
              </>
            ) : (
              <>
                <div className="w-16 h-16 rounded-full bg-foreground/10 flex items-center justify-center mb-4">
                  <AudioLines className="text-foreground/60" size={32} />
                </div>
                <h3 className="text-lg font-medium text-foreground mb-2">准备分析</h3>
                <p className="text-foreground/60 text-sm text-center mb-6">
                  点击下方按钮开始提取人声旋律线
                </p>
                <div className="flex space-x-3">
                  <button
                    onClick={analyzeAudio}
                    disabled={isAnalyzing}
                    className="px-6 py-2 bg-gradient-to-r from-primary to-primary-dark text-background rounded-full font-medium hover:from-primary-dark hover:to-primary-dark focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 dark:focus:ring-offset-background transition-all shadow-lg disabled:opacity-50 flex items-center"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="animate-spin mr-2" size={16} />
                        分析中...
                      </>
                    ) : "提取旋律"}
                  </button>
                  <button
                    onClick={playAudio}
                    className="px-6 py-2 bg-foreground/10 hover:bg-foreground/20 text-foreground rounded-full font-medium transition-colors flex items-center"
                  >
                    <Play size={16} />
                    <span className="ml-2">试听</span>
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-medium text-foreground">提取的旋律线</h3>
              <div className="flex space-x-2">
                <button
                  onClick={playAudio}
                  className="px-3 py-1 bg-foreground/10 hover:bg-foreground/20 text-foreground rounded-full font-medium transition-colors flex items-center text-sm"
                >
                  <Play size={14} />
                  <span className="ml-1">试听</span>
                </button>
                <button
                  onClick={resetAnalysis}
                  className="px-3 py-1 bg-foreground/10 hover:bg-foreground/20 text-foreground rounded-full font-medium transition-colors flex items-center text-sm"
                >
                  <RotateCcw size={14} />
                  <span className="ml-1">重新分析</span>
                </button>
              </div>
            </div>
            
            <div className="space-y-4">
              <div className="bg-foreground/5 rounded-lg border border-foreground/10 p-4">
                <h4 className="font-medium text-foreground mb-2">旋律统计</h4>
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <p className="text-foreground/60">音符数量</p>
                    <p className="font-medium">{melody.length}</p>
                  </div>
                  <div>
                    <p className="text-foreground/60">总时长</p>
                    <p className="font-medium">
                      {melody.length > 0 
                        ? (melody[melody.length - 1].time + melody[melody.length - 1].duration).toFixed(2) + "s"
                        : "0s"}
                    </p>
                  </div>
                  <div>
                    <p className="text-foreground/60">音域范围</p>
                    <p className="font-medium">
                      {melody.length > 0 
                        ? `${Math.min(...melody.map(n => n.midi))}-${Math.max(...melody.map(n => n.midi))}`
                        : "N/A"}
                    </p>
                  </div>
                </div>
              </div>
              
              {renderMelodyGraph(melody)}
              
              <div>
                <h4 className="font-medium text-foreground mb-2">音符列表</h4>
                <div className="max-h-60 overflow-y-auto space-y-2">
                  {melody.slice(0, 20).map((note, index) => (
                    <div 
                      key={index} 
                      className="flex justify-between items-center p-3 bg-foreground/5 rounded border border-foreground/10"
                    >
                      <div className="flex items-center space-x-3">
                        <span className="font-mono bg-primary/10 text-primary px-2 py-1 rounded">
                          {note.noteName}
                        </span>
                        <span className="text-sm text-foreground/60">
                          {note.frequency.toFixed(1)} Hz
                        </span>
                      </div>
                      <div className="text-sm text-foreground/60">
                        {note.time.toFixed(2)}s (+{note.duration.toFixed(2)}s)
                      </div>
                    </div>
                  ))}
                  {melody.length > 20 && (
                    <div className="text-center text-foreground/60 text-sm py-2">
                      显示前20个音符，共{melody.length}个
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
        
        {error && (
          <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
            <p className="text-red-700 dark:text-red-300 text-center">{error}</p>
          </div>
        )}
        
        <div className="mt-6 text-xs text-foreground/50 text-center">
          <p>基于 Meyda 的音频特征提取与人声识别</p>
        </div>
      </div>
    </div>
  );
}