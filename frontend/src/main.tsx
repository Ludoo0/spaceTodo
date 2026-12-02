import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "@/App";
import { registerServiceWorker } from "@/lib/push";
import "@/styles.css";

registerServiceWorker();

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root-Element wurde nicht gefunden");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
