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
import { apiConfigured, getSession } from "./api";

// With a backend, every working screen needs a signed-in account, so nothing is saved for anonymous visitors.
// Without one (the static GitHub Pages demo) the screens stay open and show sample data.
const Private = ({ children }) => (apiConfigured && !getSession() ? <Navigate to="/login" replace /> : children);

// HashRouter keeps deep links working on any static host (GitHub Pages, Netlify, Vercel).
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <LangProvider>
    <HashRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/buyer" element={<Private><Buyer /></Private>} />
        <Route path="/lender" element={<Private><Lender /></Private>} />
        <Route path="/admin" element={<Private><Admin /></Private>} />
        <Route path="/labour" element={<Private><WorkerDesk /></Private>} />
        <Route path="/expert" element={<Private><ExpertDesk /></Private>} />
        <Route path="/buyer/track/:id" element={<Private><div className="min-h-screen"><RoleHeader chip={["ক্রেতা", "Buyer"]} /><div className="mx-auto max-w-6xl p-6"><Track basePath="/buyer" /></div></div></Private>} />
        <Route path="/app" element={<Private><Layout /></Private>}>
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
