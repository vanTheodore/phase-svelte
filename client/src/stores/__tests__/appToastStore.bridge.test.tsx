import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useAppNotificationStore } from "../appToastStore";
import { appNotificationStore } from "../appToastStoreCore";

afterEach(() => appNotificationStore.getState().clearNotification());

describe("notification store React boundary", () => {
  it("renders selections from the same vanilla state and unsubscribes on unmount", () => {
    const { result, unmount } = renderHook(() => useAppNotificationStore((state) => state.notification?.title));
    expect(result.current).toBeUndefined();
    act(() => appNotificationStore.getState().showNotification({ title: "shared", description: "" }));
    expect(result.current).toBe("shared");
    expect(useAppNotificationStore.getState()).toBe(appNotificationStore.getState());
    unmount();
    act(() => appNotificationStore.getState().clearNotification());
    expect(result.current).toBe("shared");
  });

  it("preserves the bound hook's synchronous imperative subscription", () => {
    const seen: string[] = [];
    const unsubscribe = useAppNotificationStore.subscribe((state) => {
      if (state.notification) seen.push(state.notification.title);
    });
    appNotificationStore.getState().showNotification({ title: "one", description: "" });
    unsubscribe();
    appNotificationStore.getState().showNotification({ title: "two", description: "" });
    expect(seen).toEqual(["one"]);
    expect(useAppNotificationStore.getInitialState()).toBe(appNotificationStore.getInitialState());
  });
});
