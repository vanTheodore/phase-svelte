import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { preferencesStore } from "../preferencesStoreCore";
import { usePreferencesStore } from "../preferencesStore";

afterEach(() => {
  preferencesStore.setState({ language: "en" });
});

describe("preferences store React boundary", () => {
  it("shares persisted state, notifications and selectors with the vanilla store", () => {
    expect(usePreferencesStore.getState()).toBe(preferencesStore.getState());
    expect(usePreferencesStore.persist).toBe(preferencesStore.persist);
    const { result, unmount } = renderHook(() => usePreferencesStore((state) => state.language));
    const seen: string[] = [];
    const unsubscribe = preferencesStore.subscribe((state) => seen.push(state.language));
    act(() => preferencesStore.getState().setLanguage("es"));
    expect(result.current).toBe("es");
    expect(usePreferencesStore.getState().language).toBe("es");
    const saved = JSON.parse(localStorage.getItem("phase-preferences") ?? "null");
    expect(saved.state.language).toBe("es");
    unsubscribe();
    unmount();
    act(() => usePreferencesStore.getState().setLanguage("en"));
    expect(seen).toEqual(["es"]);
  });

  it("re-hydrates the same state through the React persistence API", async () => {
    preferencesStore.getState().setLanguage("fr");
    const persisted = localStorage.getItem("phase-preferences");
    preferencesStore.getState().setLanguage("en");
    expect(persisted).not.toBeNull();
    if (persisted === null) throw new Error("Expected persisted preferences");
    localStorage.setItem("phase-preferences", persisted);
    await usePreferencesStore.persist.rehydrate();
    expect(preferencesStore.getState().language).toBe("fr");
    expect(usePreferencesStore.getState()).toBe(preferencesStore.getState());
  });
});
