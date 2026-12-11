/**
 * Client-side media compression for Finetroubles.
 * Keeps uploads small (fast sends, less data) while preserving good quality.
 *
 * - Images  → canvas re-encode (max 1920px long edge, JPEG/WebP q0.82)
 * - Video   → best-effort re-encode via MediaRecorder at a lower bitrate
 *             (Chrome/Edge/Android). If the browser can't re-encode, the
 *             original file is returned untouched so sending never fails.
 * - Audio   → voice notes are already tiny (webm/opus), passed through.
 */

export type CompressResult = {
  file: File;
  originalSize: number;
  compressedSize: number;
  skipped: boolean;
};

const MAX_IMAGE_EDGE = 1920;
const IMAGE_QUALITY = 0.82;
export const MAX_UPLOAD_BYTES = 200 * 1024 * 1024; // 200MB server limit

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Compress an image file, keeping good visual quality. */
async function compressImage(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", IMAGE_QUALITY)
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

/**
 * Best-effort video re-encode at a friendlier bitrate/size.
 * Plays the file through a hidden <video>, captures the stream and re-records
 * it with MediaRecorder at a lower bitrate (with audio when present).
 */
async function compressVideo(file: File, onProgress?: (pct: number) => void): Promise<File> {
  if (typeof window === "undefined") return file;
  if (typeof MediaRecorder === "undefined" || !("captureStream" in HTMLMediaElement.prototype)) return file;

  return new Promise<File>((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.src = url;
    video.muted = true;
    video.playsInline = true;

    let recorder: MediaRecorder | null = null;
    const chunks: BlobPart[] = [];
    let settled = false;

    const cleanup = () => {
      URL.revokeObjectURL(url);
      try { video.pause(); } catch { /* noop */ }
      try { (video.srcObject as MediaStream | null)?.getTracks?.().forEach((t) => t.stop()); } catch { /* noop */ }
    };

    const finish = (out: File) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(out);
    };

    const fail = () => finish(file);

    const timer = setTimeout(fail, 90_000); // never hang the sender

    video.onerror = () => { clearTimeout(timer); fail(); };

    video.onloadedmetadata = () => {
      try {
        const stream = (video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream?.();
        if (!stream) { clearTimeout(timer); fail(); return; }

        // Prefer a browser-supported mp4/webm codec at a good-quality bitrate
        const candidates = [
          "video/webm;codecs=vp9,opus",
          "video/webm;codecs=vp8,opus",
          "video/webm",
          "video/mp4",
        ];
        const mimeType = candidates.find((t) => MediaRecorder.isTypeSupported(t)) || "";
        const targetBitrate = file.size > 80 * 1024 * 1024 ? 1_800_000 : 2_600_000; // ~good quality
        try {
          recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: targetBitrate } : { videoBitsPerSecond: targetBitrate });
        } catch {
          clearTimeout(timer);
          fail();
          return;
        }

        recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
        recorder.onstop = () => {
          clearTimeout(timer);
          try {
            const type = recorder?.mimeType || "video/webm";
            const blob = new Blob(chunks, { type });
            if (!blob.size || blob.size >= file.size) return finish(file);
            const ext = type.includes("mp4") ? "mp4" : "webm";
            finish(new File([blob], file.name.replace(/\.[^.]+$/, "") + `-compressed.${ext}`, { type }));
          } catch {
            finish(file);
          }
        };

        recorder.start(1000);
        void video.play();

        const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
        const tick = setInterval(() => {
          if (duration) onProgress?.(Math.min(95, Math.round((video.currentTime / duration) * 100)));
        }, 400);

        video.onended = () => {
          clearInterval(tick);
          onProgress?.(99);
          try { recorder?.stop(); } catch { /* noop */ }
        };
      } catch {
        clearTimeout(timer);
        fail();
      }
    };
  });
}

/** Compress any media file before upload. Returns the best file to send. */
export async function compressBeforeUpload(
  file: File,
  onProgress?: (pct: number, label: string) => void
): Promise<CompressResult> {
  const originalSize = file.size;
  const type = file.type || "";

  onProgress?.(4, "Preparing…");

  if (type.startsWith("image/")) {
    onProgress?.(30, "Optimising image…");
    const out = await compressImage(file);
    onProgress?.(80, "Image ready");
    return { file: out, originalSize, compressedSize: out.size, skipped: out === file };
  }

  if (type.startsWith("video/")) {
    onProgress?.(15, "Compressing video…");
    const out = await compressVideo(file, (p) => onProgress?.(15 + Math.round(p * 0.7), "Compressing video…"));
    onProgress?.(88, "Video ready");
    return { file: out, originalSize, compressedSize: out.size, skipped: out === file };
  }

  // Audio & other files pass through untouched
  onProgress?.(80, "Ready");
  return { file, originalSize, compressedSize: originalSize, skipped: true };
}
