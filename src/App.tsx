import { useState, useRef, useEffect } from 'react';
import { Play, Pause, Music, Upload } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * 这是一个整合了 Web Audio API 和 Canvas 动画的音乐可视化工具。
 * 采用了“二次元圆环”风格，具有动态发光和节奏脉冲效果。
 */

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const animationIdRef = useRef<number | null>(null);

  // 初始化音频上下文
  const initAudio = () => {
    if (!audioContextRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioContextClass();
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256; // 减少 FFT 大小以获得更动感的圆环效果
      
      if (audioRef.current) {
        sourceRef.current = audioContextRef.current.createMediaElementSource(audioRef.current);
        sourceRef.current.connect(analyserRef.current);
        analyserRef.current.connect(audioContextRef.current.destination);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAudioFile(file);
      const url = URL.createObjectURL(file);
      setAudioUrl(url);
      setIsPlaying(false);
    }
  };

  const togglePlay = async () => {
    if (!audioRef.current) return;

    if (audioContextRef.current?.state === 'suspended') {
      await audioContextRef.current.resume();
    }

    if (isPlaying) {
      audioRef.current.pause();
    } else {
      initAudio();
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  useEffect(() => {
    if (!canvasRef.current || !analyserRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d')!;
    const analyser = analyserRef.current;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const render = () => {
      const width = canvas.width;
      const height = canvas.height;
      const centerX = width / 2;
      const centerY = height / 2;
      const radius = Math.min(width, height) / 4;

      analyser.getByteFrequencyData(dataArray);

      // 计算平均频率用于脉冲效果
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) {
        sum += dataArray[i];
      }
      const avg = sum / bufferLength;
      const pulseScale = 1 + (avg / 255) * 0.2; // 根据节奏缩放

      ctx.clearRect(0, 0, width, height);
      
      // 绘制背景发光圆环
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * pulseScale, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(147, 51, 234, ${0.1 + (avg / 255) * 0.2})`; // 紫色发光
      ctx.lineWidth = 10;
      ctx.stroke();

      // 绘制频谱条
      const barCount = 60;
      for (let i = 0; i < barCount; i++) {
        const angle = (i / barCount) * Math.PI * 2;
        const frequencyValue = dataArray[i % bufferLength];
        const barHeight = (frequencyValue / 255) * (radius * 0.8);
        
        const x1 = centerX + Math.cos(angle) * radius * pulseScale;
        const y1 = centerY + Math.sin(angle) * radius * pulseScale;
        const x2 = centerX + Math.cos(angle) * (radius * pulseScale + barHeight);
        const y2 = centerY + Math.sin(angle) * (radius * pulseScale + barHeight);

        // 颜色渐变效果 (二次元蓝紫粉色系)
        const hue = 280 + (i / barCount) * 60;
        ctx.strokeStyle = `hsla(${hue}, 80%, 60%, ${0.6 + (frequencyValue / 255) * 0.4})`;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // 绘制顶端的小圆点（装饰）
        ctx.fillStyle = `hsla(${hue}, 100%, 80%, 0.8)`;
        ctx.beginPath();
        ctx.arc(x2, y2, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      animationIdRef.current = requestAnimationFrame(render);
    };

    if (isPlaying) {
      render();
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // 即使静止也画一个淡出的圆环
      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) / 4, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(147, 51, 234, 0.2)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    return () => {
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
      }
    };
  }, [isPlaying]);

  // 处理窗口大小改变
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center p-4 bg-slate-950 overflow-hidden font-sans">
      {/* 背景动态 Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 z-0"
      />

      {/* 核心 UI */}
      <div className="relative z-10 flex flex-col items-center gap-8 text-center">
        <div className="space-y-2">
          <h1 className="text-5xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500 drop-shadow-sm">
            AURORA VISUALIZER
          </h1>
          <p className="text-slate-400 text-sm tracking-widest uppercase">Anime Aesthetic Audio Engine</p>
        </div>

        {/* 音乐信息 & 控制 */}
        <div className="bg-slate-900/50 backdrop-blur-xl p-8 rounded-3xl border border-white/10 shadow-2xl flex flex-col items-center gap-6 w-80">
          <div className={cn(
            "w-24 h-24 rounded-full bg-gradient-to-tr from-purple-600 to-pink-600 flex items-center justify-center shadow-lg",
            isPlaying && "animate-pulse"
          )}>
            <Music className="text-white w-10 h-10" />
          </div>

          <div className="space-y-1">
            <h2 className="text-lg font-bold truncate max-w-[240px]">
              {audioFile ? audioFile.name : "未选择音频"}
            </h2>
            <p className="text-xs text-slate-500">点击下方按钮上传并播放</p>
          </div>

          <div className="flex items-center gap-4">
            <label className="cursor-pointer bg-slate-800 hover:bg-slate-700 p-4 rounded-full transition-all active:scale-95">
              <Upload className="w-6 h-6 text-purple-400" />
              <input type="file" className="hidden" accept="audio/*" onChange={handleFileChange} />
            </label>

            <button
              onClick={togglePlay}
              disabled={!audioUrl}
              className={cn(
                "w-20 h-20 rounded-full flex items-center justify-center transition-all active:scale-90 shadow-xl disabled:opacity-30 disabled:cursor-not-allowed",
                isPlaying ? "bg-red-500 hover:bg-red-400" : "bg-purple-600 hover:bg-purple-500"
              )}
            >
              {isPlaying ? <Pause className="fill-white w-8 h-8" /> : <Play className="fill-white w-8 h-8 ml-1" />}
            </button>
          </div>
        </div>
      </div>

      <audio
        ref={audioRef}
        src={audioUrl || ''}
        onEnded={() => setIsPlaying(false)}
        className="hidden"
      />

      {/* 底部装饰 */}
      <div className="absolute bottom-10 left-10 right-10 flex justify-between items-center opacity-30 pointer-events-none">
        <div className="h-[1px] bg-white flex-1 mr-4"></div>
        <div className="text-[10px] tracking-[0.5em] font-light">SYSTEM ONLINE // v1.0.0</div>
        <div className="h-[1px] bg-white flex-1 ml-4"></div>
      </div>
    </div>
  );
}
