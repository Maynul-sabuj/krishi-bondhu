import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import "./index.css";
import Layout, { RoleHeader } from "./components/Layout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Market from "./pages/Market";
import Track from "./pages/Track";
import Credit from "./pages/Credit";
import Impact from "./pages/Impact";
import Buyer from "./pages/Buyer";
import Auctions, { AuctionDetail } from "./pages/Auctions";
import Labour from "./pages/Labour";
import Warehouse from "./pages/Warehouse";
import Learn from "./pages/Learn";
import Experts from "./pages/Experts";
import Assistant from "./pages/Assistant";
import Community from "./pages/Community";
import Profile from "./pages/Profile";
import Lender from "./pages/Lender";
import Admin from "./pages/Admin";
import WorkerDesk from "./pages/WorkerDesk";
import ExpertDesk from "./pages/ExpertDesk";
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
        <Route path="/lender" element={<Lender />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/labour" element={<WorkerDesk />} />
        <Route path="/expert" element={<ExpertDesk />} />
        <Route path="/buyer/track/:id" element={<div className="min-h-screen"><RoleHeader chip={["ক্রেতা", "Buyer"]} /><div className="mx-auto max-w-6xl p-6"><Track basePath="/buyer" /></div></div>} />
        <Route path="/app" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="market" element={<Market />} />
          <Route path="track/:id" element={<Track />} />
          <Route path="credit" element={<Credit />} />
          <Route path="doctor" element={<Assistant />} />
          <Route path="impact" element={<Impact />} />
          <Route path="auctions" element={<Auctions />} />
          <Route path="auctions/:id" element={<AuctionDetail />} />
          <Route path="labour" element={<Labour />} />
          <Route path="warehouse" element={<Warehouse />} />
          <Route path="learn" element={<Learn />} />
          <Route path="experts" element={<Experts />} />
          <Route path="assistant" element={<Navigate to="/app/doctor" replace />} />
          <Route path="community" element={<Community />} />
          <Route path="profile" element={<Profile />} />
        </Route>
        <Route path="*" element={<Landing />} />
      </Routes>
    </HashRouter>
    </LangProvider>
  </StrictMode>
);
