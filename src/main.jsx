import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Routes, Route } from "react-router-dom";
import "./index.css";
import Layout from "./components/Layout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Market from "./pages/Market";
import Track from "./pages/Track";
import Credit from "./pages/Credit";
import CropDoctor from "./pages/CropDoctor";
import Impact from "./pages/Impact";
import Buyer from "./pages/Buyer";
import { LangProvider } from "./i18n";

// HashRouter keeps deep links working on any static host (GitHub Pages, Netlify, Vercel).
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <LangProvider>
    <HashRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/buyer" element={<Buyer />} />
        <Route path="/buyer/track/:id" element={<div className="mx-auto max-w-6xl p-6"><Track basePath="/buyer" /></div>} />
        <Route path="/app" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="market" element={<Market />} />
          <Route path="track/:id" element={<Track />} />
          <Route path="credit" element={<Credit />} />
          <Route path="doctor" element={<CropDoctor />} />
          <Route path="impact" element={<Impact />} />
        </Route>
        <Route path="*" element={<Landing />} />
      </Routes>
    </HashRouter>
    </LangProvider>
  </StrictMode>
);
