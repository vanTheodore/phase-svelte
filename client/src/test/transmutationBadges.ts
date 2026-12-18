import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { KeywordStrip } from "../components/board/KeywordStrip";
import { UnimplementedMechanicsBadge } from "../components/card/UnimplementedMechanicsBadge";
import "../i18n";
export const renderReferenceKeywords = (props: ComponentProps<typeof KeywordStrip>) => renderToStaticMarkup(createElement(KeywordStrip, props));
export const renderReferenceMechanics = (props: ComponentProps<typeof UnimplementedMechanicsBadge>) => renderToStaticMarkup(createElement(UnimplementedMechanicsBadge, props));
