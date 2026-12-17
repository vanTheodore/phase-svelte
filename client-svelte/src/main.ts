import { mount } from "svelte";
import App from "./App.svelte";
// Same font pipeline as the React client (client/src/main.tsx): Newsreader =
// serif display; JetBrains Mono = codes / tabular numbers.
import "@fontsource-variable/newsreader";
import "@fontsource-variable/jetbrains-mono";
import "./app.css";

const app = mount(App, { target: document.getElementById("app")! });

export default app;
