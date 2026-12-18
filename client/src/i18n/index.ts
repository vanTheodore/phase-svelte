import { initReactI18next } from "react-i18next";
import i18n from "./core";

// The shared instance can already be initialised by an imperative consumer.
// Register the plugin for future init calls and bind the current instance now,
// exactly as i18next's third-party plugin hook does during initialization.
i18n.use(initReactI18next);
initReactI18next.init(i18n);

export { NAMESPACES } from "./core";
export default i18n;
