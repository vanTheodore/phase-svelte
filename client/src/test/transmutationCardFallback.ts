// React reference renderer used only by migration contract tests.
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CardArtFallback } from "../components/card/CardArtFallback";

export function renderReferenceCardFallback(props: ComponentProps<typeof CardArtFallback>): string {
  return renderToStaticMarkup(createElement(CardArtFallback, props));
}
