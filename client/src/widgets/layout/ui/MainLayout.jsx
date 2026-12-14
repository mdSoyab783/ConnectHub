import Navbar from "./Navbar.jsx";
import { useEffect, useState } from "react";
import Sidebar from "./Sidebar.jsx";
import RightSidebar from "./RightSidebar.jsx";
import "./layout.css";

const MainLayout = ({ children }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event) => { if (event.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menuOpen]);
  return (
    <>
      <Navbar menuOpen={menuOpen} onMenuClick={() => setMenuOpen((open) => !open)} />

      <div className="layout">

        {menuOpen && <button type="button" className="mobile-menu-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
        <aside id="site-menu" aria-label="Main navigation" className={`left-sidebar ${menuOpen ? "is-open" : ""}`}>
          <Sidebar closeSidebar={() => setMenuOpen(false)} />
        </aside>

        <main className="main-content">
          {children}
        </main>

        <aside className="right-sidebar">
          <RightSidebar />
        </aside>

      </div>
    </>
  );
};

export default MainLayout;
