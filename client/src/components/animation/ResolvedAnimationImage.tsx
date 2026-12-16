import { CardFoilImage } from "./cardVfx/CardFoilOverlay.tsx";
import type { ImgHTMLAttributes, ReactNode } from "react";
import { useEffect, useRef } from "react";

import { useCardImage } from "../../hooks/useCardImage.ts";

export { visibleAnimationImageSnapshot } from "./animationImageSnapshot.ts";
export type { AnimationImageSnapshot } from "./animationImageSnapshot.ts";
import type { AnimationImageSnapshot } from "./animationImageSnapshot.ts";

type AnimationImageAttributes = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  "alt" | "onError" | "onLoad" | "src" | "srcSet"
>;

interface ResolvedAnimationImageProps extends AnimationImageAttributes {
  snapshot: AnimationImageSnapshot;
  size: "small" | "normal" | "art_crop";
  alt: string;
  fallback: ReactNode;
  onReady?: (image: HTMLImageElement, capturedSrc: string) => void;
  onExhausted?: () => void;
}

export function ResolvedAnimationImage({
  snapshot,
  size,
  alt,
  fallback,
  onReady,
  onExhausted,
  ...imageAttributes
}: ResolvedAnimationImageProps) {
  const { src, isLoading, advanceFailedSource, ownerFace } = useCardImage(snapshot.cardName, {
    size,
    faceIndex: snapshot.faceIndex,
    isToken: snapshot.isToken,
    tokenFilters: snapshot.tokenFilters,
    tokenImageRef: snapshot.tokenImageRef,
    oracleId: snapshot.oracleId,
    faceName: snapshot.faceName,
    ownerPrinting: snapshot.ownerPrinting,
  });
  const settledRef = useRef(false);

  useEffect(() => {
    if (isLoading || src || settledRef.current) return;
    settledRef.current = true;
    onExhausted?.();
  }, [isLoading, onExhausted, src]);

  if (!src) return fallback;

  const capturedSrc = src;
  return (
    <CardFoilImage
      ownerFace={ownerFace}
      foilObjectId={snapshot.objectId}
      {...imageAttributes}
      src={capturedSrc}
      alt={alt}
      onLoad={(event) => {
        if (settledRef.current) return;
        settledRef.current = true;
        onReady?.(event.currentTarget, capturedSrc);
      }}
      onError={() => advanceFailedSource?.(capturedSrc)}
    />
  );
}
