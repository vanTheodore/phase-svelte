import { act, renderHook, waitFor } from "@testing-library/react";
import { useTranslation } from "react-i18next";
import { afterEach, describe, expect, it } from "vitest";
import core from "../core";
import reactI18n from "../index";
import { preferencesStore } from "../../stores/preferencesStoreCore";
import { usePreferencesStore } from "../../stores/preferencesStore";

afterEach(async () => {
  await act(async () => {
    preferencesStore.getState().setLanguage("en");
  });
});

describe("shared i18n instance", () => {
  it("keeps the vanilla and React instances, translations and document language in sync", async () => {
    expect(core).toBe(reactI18n);
    expect(preferencesStore.getState()).toBe(usePreferencesStore.getState());
    const { result, unmount } = renderHook(() => useTranslation("common"));
    await act(async () => preferencesStore.getState().setLanguage("es"));
    await waitFor(() => expect(result.current.i18n.language).toBe("es"));
    expect(core.t("actions.cancel")).toBe("Cancelar");
    expect(result.current.t("actions.cancel")).toBe("Cancelar");
    expect(document.documentElement.lang).toBe("es");
    unmount();
  });
});
