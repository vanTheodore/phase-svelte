import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useDecks, loadPreconDeckMap } from "../useDecks";
import { getCachedPreconDeckMap } from "../../services/preconDeckMap";

afterEach(() => vi.unstubAllGlobals());

it("shares an in-flight catalog and its cached identity with the React hook", async () => {
  const decks = { sample: { code: "X", name: "Sample", type: "Commander Deck", coveragePct: 100, mainBoard: [] } };
  let respond!: (response: Response) => void;
  const fetchMock = vi.fn(() => new Promise<Response>((resolve) => { respond = resolve; }));
  vi.stubGlobal("fetch", fetchMock);
  const pending = loadPreconDeckMap();
  const { result, unmount } = renderHook(() => useDecks());
  expect(result.current.status).toBe("loading");
  expect(loadPreconDeckMap()).toBe(pending);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  respond(new Response(JSON.stringify(decks), { status: 200 }));
  const loaded = await pending;
  await waitFor(() => expect(result.current.status).toBe("success"));
  expect(result.current.decks).toBe(loaded);
  expect(getCachedPreconDeckMap()).toBe(loaded);
  unmount();
  const cachedHook = renderHook(() => useDecks());
  expect(cachedHook.result.current.decks).toBe(loaded);
  expect(cachedHook.result.current.status).toBe("success");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  cachedHook.unmount();
});
