import { useEffect, useMemo, useRef } from "react";

import { useTheme } from "@/hooks/use-theme";
import { nightTone, toneForTags } from "@/lib/garden/moods";
import { createGardenScene, type GardenScene } from "@/lib/garden/scene";

const NO_TAGS: string[] = [];

/**
 * A living meadow behind the page. It sways in the wind, parts around the
 * pointer, and slowly takes on the mood of the current quote's tags.
 */
export function GardenBackdrop({ tags = NO_TAGS }: { tags?: string[] }) {
  const { resolvedTheme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<GardenScene | null>(null);

  const look = useMemo(() => {
    const tone = toneForTags(tags);

    return resolvedTheme === "dark"
      ? { tone: nightTone(tone), night: 1 }
      : { tone, night: 0 };
  }, [tags, resolvedTheme]);
  const lookRef = useRef(look);

  useEffect(() => {
    lookRef.current = look;
    sceneRef.current?.setLook(look);
  }, [look]);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const start = () => {
      sceneRef.current?.destroy();

      try {
        sceneRef.current = createGardenScene(canvas, lookRef.current, {
          still: motion.matches,
          onReady: () => canvas.classList.remove("opacity-0"),
        });
      } catch (error) {
        // The CSS sky stays visible, so a graphics failure is only cosmetic.
        console.warn("The garden backdrop could not start.", error);
        sceneRef.current = null;
      }
    };

    start();
    motion.addEventListener("change", start);

    return () => {
      motion.removeEventListener("change", start);
      sceneRef.current?.destroy();
      sceneRef.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 size-full opacity-0 transition-opacity duration-1000"
    />
  );
}
