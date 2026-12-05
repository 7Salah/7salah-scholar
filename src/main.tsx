import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { ErrorBoundary } from "./research/components/ErrorBoundary";
import { ResearchApp } from "./research/components/ResearchApp";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <ResearchApp />
    </ErrorBoundary>
  </StrictMode>
);
