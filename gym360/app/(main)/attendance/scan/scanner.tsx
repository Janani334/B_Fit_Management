"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { qrScanAction, type ScanResult } from "../actions";

const STYLE: Record<ScanResult["kind"], string> = {
  in: "border-emerald-400 bg-emerald-500/15 text-emerald-200",
  out: "border-sky-400 bg-sky-500/15 text-sky-200",
  info: "border-neutral-500 bg-white/5 text-neutral-200",
  error: "border-red-400 bg-red-500/15 text-red-200",
};

function beep(ok: boolean) {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    osc.frequency.value = ok ? 880 : 220;
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // sound is optional
  }
}

export function Scanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const busy = useRef(false);
  const last = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;

    async function handle(text: string) {
      busy.current = true;
      last.current = { text, at: Date.now() };
      try {
        const res = await qrScanAction(text, crypto.randomUUID());
        setResult(res);
        beep(res.kind === "in" || res.kind === "out");
      } catch {
        setResult({ kind: "error", title: "Could not reach the server", message: "Check the internet connection." });
        beep(false);
      } finally {
        busy.current = false;
      }
    }

    function tick() {
      if (stopped) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA && !busy.current) {
        const width = 480;
        const height = Math.round((video.videoHeight / video.videoWidth) * width) || 360;
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, width, height);
          const image = ctx.getImageData(0, 0, width, height);
          const code = jsQR(image.data, width, height, { inversionAttempts: "dontInvert" });
          if (code?.data) {
            const sameAsLast = code.data === last.current.text && Date.now() - last.current.at < 5000;
            if (!sameAsLast) void handle(code.data);
          }
        }
      }
      frame = requestAnimationFrame(tick);
    }

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera not available. On a phone, the app must be opened over HTTPS (see the instructions).");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        frame = requestAnimationFrame(tick);
      } catch {
        setCameraError("Camera permission was denied. Allow camera access in the browser and reload the page.");
      }
    }

    void start();
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#FFC107] bg-black">
        <video ref={videoRef} playsInline muted className="aspect-square w-full object-cover" />
        <div className="pointer-events-none absolute inset-10 rounded-xl border-4 border-dashed border-[#FFC107]/70" />
        <canvas ref={canvasRef} className="hidden" />
      </div>

      {cameraError && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">{cameraError}</p>
      )}

      {result ? (
        <div className={`rounded-2xl border-2 p-5 text-center ${STYLE[result.kind]}`}>
          <p className="text-2xl font-extrabold uppercase">{result.title}</p>
          {result.member && (
            <div className="mt-3 flex items-center justify-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFC107] text-lg font-extrabold text-black">
                {result.member.name.slice(0, 1).toUpperCase()}
              </span>
              <div className="text-left">
                <p className="text-lg font-bold text-white">{result.member.name}</p>
                <p className="font-mono text-sm text-[#FFC107]">{result.member.code}</p>
              </div>
            </div>
          )}
          {result.message && (
            <p className={`mt-3 text-sm ${result.status && result.status !== "ACTIVE" ? "text-base font-bold text-amber-300" : ""}`}>
              {result.message}
            </p>
          )}
        </div>
      ) : (
        !cameraError && <p className="text-center text-sm text-neutral-400">Point the camera at a member&apos;s QR card…</p>
      )}
    </div>
  );
}