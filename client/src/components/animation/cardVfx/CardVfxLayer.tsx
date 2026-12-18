import { type CSSProperties, forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useCardBackImage } from "../../../hooks/useCardImage.ts";
import type { CardImageSource } from "../../../services/visualPacks/types.ts";
import { ResolvedAnimationImage } from "../ResolvedAnimationImage.tsx";
import type { CardVfxTier } from "./cardFlight.ts";
import type { CardVfxSpec } from "./cardVfxSpecs.ts";
import { CardVfxController, type FaceRequest } from "./cardVfxController.ts";
export { CARD_FLIGHT_FACE_READY_MAX_MS, PIXEL_RATIO_CAP, cardVfxSupported } from "./cardVfxController.ts";

export interface CardVfxLayerHandle {
  /** Presents `spec` as a GL effect, or runs `classic` instead. Exactly one
   *  of the two happens, once. A GL damage strike runs `onImpact` when its hit
   *  lands; the Classic presentation shows its own impact. */
  present(spec: CardVfxSpec, classic: () => void, onImpact?: () => void): void;
}

interface CardVfxLayerProps {
  tier: CardVfxTier;
}

const CANVAS_STYLE: CSSProperties = {
  position: "fixed",
  inset: 0,
  width: "100%",
  height: "100%",
  pointerEvents: "none",
  // Above the board grid's stacking context (hand and stack), below modals.
  zIndex: 45,
  visibility: "hidden",
};

export const CORS_ONLY_SEARCH_PARAM = "cors";

/** The URL the layer requests for a card back. The app's plain `<img>`s of a
 *  remote back's URL leave a response without CORS headers in the HTTP cache,
 *  which a CORS request for the same URL would reuse and fail on. A remote back
 *  is therefore requested under a query parameter no other code requests, and
 *  the CDN serves the same bytes with CORS headers. Installed pack sources are
 *  local and pass through unchanged. */
export function corsOnlySrc(source: Extract<CardImageSource, { src: string }>): string {
  if (source.kind !== "remote") return source.src;
  const url = new URL(source.src);
  url.searchParams.set(CORS_ONLY_SEARCH_PARAM, "1");
  return url.toString();
}

/** Loads the card back the DOM shows, through `corsOnlySrc`, and reports it
 *  once: the loaded image, or `null` when every source failed. */
function CardBackLoader({ onSettled }: { onSettled: (image: HTMLImageElement | null) => void }) {
  const { src, source, isLoading, advanceFailedSource } = useCardBackImage();

  useEffect(() => {
    if (!isLoading && !src) onSettled(null);
  }, [isLoading, onSettled, src]);

  if (!source || source.kind === "fallback") return null;
  return (
    <img
      src={corsOnlySrc(source)}
      alt=""
      crossOrigin="anonymous"
      onLoad={(event) => onSettled(event.currentTarget)}
      // The ladder advances on the source's own URL, not the rewritten one.
      onError={() => advanceFailedSource?.(source.src)}
    />
  );
}

export const CardVfxLayer = forwardRef<CardVfxLayerHandle, CardVfxLayerProps>(
  function CardVfxLayer({ tier }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [faceRequests, setFaceRequests] = useState<FaceRequest[]>([]);
    const [controller] = useState(() => new CardVfxController(setFaceRequests, tier));

    useImperativeHandle(ref, () => ({
      present: (spec, classic, onImpact) => controller.present(spec, classic, onImpact),
    }), [controller]);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      controller.mount(canvas);
      return () => controller.unmount();
    }, [controller]);

    useEffect(() => {
      controller.setTier(tier);
    }, [controller, tier]);

    return (
      <>
        <canvas ref={canvasRef} data-card-vfx aria-hidden="true" style={CANVAS_STYLE} />
        <div hidden aria-hidden="true">
          <CardBackLoader onSettled={controller.backSettled} />
          {faceRequests.map(({ token, face, size }) => (
            <ResolvedAnimationImage
              key={token}
              snapshot={face}
              size={size}
              alt=""
              fallback={null}
              crossOrigin="anonymous"
              onReady={(image) => controller.faceReady(token, image)}
              onExhausted={() => controller.faceFailed(token)}
            />
          ))}
        </div>
      </>
    );
  },
);
