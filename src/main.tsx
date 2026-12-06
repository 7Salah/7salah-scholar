import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { ErrorBoundary } from "./research/components/ErrorBoundary";
import { ResearchApp } from "./research/components/ResearchApp";

function renderBootFallback(message: string) {
  const rootEl = document.getElementById("root");
  if (!rootEl) return;
  rootEl.textContent = "";

  const wrapper = document.createElement("div");
  wrapper.style.cssText =
    "min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:16px;background:#F5F6FB;color:#050A2E;font-family:system-ui,sans-serif;";

  const card = document.createElement("div");
  card.style.cssText =
    "max-width:420px;width:100%;background:#fff;border:1px solid #E4E7F1;border-radius:16px;padding:24px;text-align:center;box-shadow:0 10px 30px -12px rgba(5,10,46,.12);";

  const title = document.createElement("h2");
  title.style.cssText = "margin:0 0 8px;font-size:18px;font-weight:800;";
  title.textContent = "Something went wrong · حدث خطأ غير متوقع";

  const desc = document.createElement("p");
  desc.style.cssText = "margin:0 0 14px;font-size:12px;color:#4D5B7C;word-break:break-word;";
  desc.textContent = message || "Please reload the page.";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.style.cssText =
    "padding:10px 18px;border:none;border-radius:12px;background:#D4AE74;color:#050A2E;font-weight:700;font-size:13px;cursor:pointer;";
  btn.textContent = "Reload · إعادة تحميل";
  btn.onclick = () => window.location.reload();

  card.append(title, desc, btn);
  wrapper.appendChild(card);
  rootEl.appendChild(wrapper);
}

try {
  console.info("[7Salah Startup] 2/6 Entry module executing, mounting React root in guest mode...");
  const rootEl = document.getElementById("root");
  if (!rootEl) {
    throw new Error("Root mount element #root was not found.");
  }
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <ResearchApp />
      </ErrorBoundary>
    </StrictMode>
  );
} catch (err: any) {
  console.error("[7Salah Boot Error]", err);
  renderBootFallback(err?.message || "Failed to initialize application.");
}
