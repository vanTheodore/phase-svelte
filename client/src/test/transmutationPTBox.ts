// React reference renderer used only by the Svelte migration contract test.
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PTBox } from "../components/board/PTBox";

export function renderReferencePTBox(props: ComponentProps<typeof PTBox>): string {
  return renderToStaticMarkup(createElement(PTBox, props));
}
