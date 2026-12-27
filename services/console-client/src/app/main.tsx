import { isNil } from "es-toolkit";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./app";
import "./fonts.css";
import "./styles.css";

const container = document.getElementById("root");
if (isNil(container)) {
    throw new Error("index.html has no element with id root");
}

createRoot(container).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
