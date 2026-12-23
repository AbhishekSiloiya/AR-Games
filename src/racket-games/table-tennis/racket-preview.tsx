import { useEffect, useRef, type RefObject } from 'react';
import { racketTracker } from './racket-tracker.ts';

export function RacketPreview({ video, target = false }: { video: RefObject<HTMLVideoElement | null>; target?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let last = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 50) return;
      last = now;
      const source = video.current;
      ctx.clearRect(0, 0, 640, 360);
      if (source && source.readyState >= 2) {
        ctx.save();
        ctx.translate(640, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(source, 0, 0, 640, 360);
        ctx.restore();
      }
      const { observation: o, ready, calibratingSide } = racketTracker.snapshot();
      if (target) {
        ctx.strokeStyle = calibratingSide === 'back' ? '#c084fc' : '#ffdd66';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(320, 162, 31, 39, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (o && now - o.capturedAt <= 280) {
        const b = o.bounds;
        const color = !ready ? '#ffdd66' : o.face === 'back' ? '#c084fc' : '#7ef7df';
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.strokeRect((1 - b.x - b.w) * 640, b.y * 360, b.w * 640, b.h * 360);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc((1 - o.x) * 640, o.y * 360, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [target, video]);
  return (
    <canvas
      className="racket-preview"
      ref={ref}
      width={640}
      height={360}
      aria-label="Mirrored camera with physical racket tracking box"
    />
  );
}
