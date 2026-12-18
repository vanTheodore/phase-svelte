import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LifeBarTrack } from "../components/controls/LifeBar";
export function renderReferenceLifeBar(props: ComponentProps<typeof LifeBarTrack>): string {
  return renderToStaticMarkup(createElement(LifeBarTrack, props));
}
