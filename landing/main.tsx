import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "./landing.css";
import { Page } from "./page.js";
import { countVisit, reportErrors } from "./track.js";

reportErrors();
countVisit();

const root = document.getElementById("page");
const page = (
  <StrictMode>
    <Page />
  </StrictMode>
);
if (root?.firstElementChild) hydrateRoot(root, page);
else if (root) createRoot(root).render(page);
