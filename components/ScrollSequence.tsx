"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type Beat = {
  text: string;
  /** Scroll progress (0 to 1) where the line appears */
  from: number;
  /** Scroll progress where it leaves. Leave out to keep it on screen */
  to?: number;
};

type Props = {
  /** Path before the frame number, e.g. "/seq/desktop/" */
  desktop: string;
  mobile: string;
  frames: number;
  digits?: number;
  ext?: "webp" | "jpg" | "avif";
  /** Scroll length in viewport heights */
  length?: number;
  beats?: Beat[];
};

const PARALLEL_LOADS = 6;
const FADE = 0.05;

/** First and last frame, then midpoints, so early scrolling already covers the whole clip. */
function loadOrder(count: number) {
  const order = new Set([0, count - 1]);
  const ranges: [number, number][] = [[0, count - 1]];
  for (const [a, b] of ranges) {
    if (b - a < 2) continue;
    const mid = (a + b) >> 1;
    order.add(mid);
    ranges.push([a, mid], [mid, b]);
  }
  return [...order];
}

export default function ScrollSequence({
  desktop,
  mobile,
  frames,
  digits = 3,
  ext = "webp",
  length = 4,
  beats = [],
}: Props) {
  const wrapRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const src = (base: string, i: number) =>
    `${base}${String(i).padStart(digits, "0")}.${ext}`;

  useGSAP(
    () => {
      const wrap = wrapRef.current!;
      const canvas = canvasRef.current!;
      const ctx = canvas.getContext("2d")!;
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const base = matchMedia("(max-width: 767px)").matches ? mobile : desktop;

      const images: (HTMLImageElement | undefined)[] = new Array(frames);
      const playhead = { frame: 0 };
      let drawn = -1;
      let disposed = false;

      const nearestLoaded = (i: number) => {
        for (let d = 0; d < frames; d++) {
          if (images[i - d]) return i - d;
          if (images[i + d]) return i + d;
        }
        return -1;
      };

      // Draws the closest loaded frame, cropped like object-fit: cover
      const draw = (force = false) => {
        const i = nearestLoaded(Math.round(playhead.frame));
        if (i < 0 || (i === drawn && !force)) return;
        const img = images[i]!;
        const scale = Math.max(
          canvas.width / img.naturalWidth,
          canvas.height / img.naturalHeight,
        );
        const w = img.naturalWidth * scale;
        const h = img.naturalHeight * scale;
        ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
        drawn = i;
      };

      // Pixel ratio is capped at 2: 3x phones cost far more to paint for no visible gain
      const resize = new ResizeObserver(() => {
        const dpr = Math.min(devicePixelRatio || 1, 2);
        canvas.width = Math.round(canvas.clientWidth * dpr);
        canvas.height = Math.round(canvas.clientHeight * dpr);
        draw(true);
      });
      resize.observe(canvas);

      // Reduced motion keeps the poster and the text, and downloads no frames
      if (!reduced) {
        const queue = loadOrder(frames);
        const next = () => {
          const i = queue.shift();
          if (i === undefined || disposed) return;
          const img = new Image();
          img.src = src(base, i);
          img
            .decode()
            .then(() => {
              if (disposed) return;
              images[i] = img;
              draw();
            })
            .catch(() => console.warn(`Frame failed to load: ${img.src}`))
            .finally(next);
        };
        for (let n = 0; n < PARALLEL_LOADS; n++) next();
      }

      // One timeline, 0 to 1, drives the footage and the text so they can't drift apart
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: wrap,
          start: "top top",
          end: "bottom bottom",
          scrub: reduced ? true : 0.5,
        },
      });

      tl.to(playhead, { frame: frames - 1, duration: 1, onUpdate: () => draw() }, 0);

      gsap.utils.toArray<HTMLElement>("[data-beat]").forEach((el, i) => {
        const { from, to } = beats[i];
        const y = reduced ? 0 : 40;
        if (from > 0) {
          tl.fromTo(
            el,
            { autoAlpha: 0, y },
            { autoAlpha: 1, y: 0, duration: FADE, ease: "power2.out" },
            from,
          );
        } else {
          gsap.set(el, { autoAlpha: 1 });
        }
        if (to !== undefined) {
          tl.to(el, { autoAlpha: 0, y: -y, duration: FADE, ease: "power2.in" }, to - FADE);
        }
      });

      return () => {
        disposed = true;
        resize.disconnect();
      };
    },
    { scope: wrapRef },
  );

  return (
    <section
      ref={wrapRef}
      className="relative bg-black"
      style={{ height: `${(length + 1) * 100}lvh` }}
    >
      <div className="sticky top-0 h-lvh overflow-hidden">
        {/* Poster: visible straight away, before any script runs */}
        <picture>
          <source media="(max-width: 767px)" srcSet={src(mobile, 0)} />
          <img
            src={src(desktop, 0)}
            alt=""
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover"
          />
        </picture>
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
        <div className="absolute inset-0 bg-black/25" />

        {beats.map((beat) => (
          <div
            key={beat.text}
            data-beat
            className="invisible absolute inset-x-0 top-0 grid h-svh place-items-center px-6"
          >
            <h2 className="max-w-[14ch] text-balance text-center text-5xl font-medium leading-none tracking-tight text-white md:text-8xl">
              {beat.text}
            </h2>
          </div>
        ))}
      </div>
    </section>
  );
}