import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { LogoMark } from "@/components/brand/Logo";

const navItems = ["Recursos", "Métricas", "Depoimentos", "Contato"];

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <motion.nav
      initial={{ y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? "glass" : "border-b border-transparent"
      }`}
    >
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2.5 text-foreground">
            <LogoMark className="h-7 w-7" />
            <span className="text-[15px] font-semibold tracking-tight">ClientHub</span>
          </Link>

          <div className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <a
                key={item}
                href={`#${item.toLowerCase()}`}
                className="px-3 py-1.5 text-[14px] text-foreground/70 hover:text-foreground transition-colors rounded-md"
              >
                {item}
              </a>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/login"
            className="hidden sm:block px-3 py-1.5 text-[14px] text-foreground/70 hover:text-foreground transition-colors"
          >
            Login
          </Link>
          <a
            href="https://wa.me/5512997515525?text=Ol%C3%A1%2C%20gostaria%20de%20come%C3%A7ar%20a%20usar%20o%20ClientHub!"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 rounded-full bg-foreground text-background text-[13.5px] font-medium hover:bg-foreground/90 transition-colors"
          >
            Começar grátis
          </a>
        </div>
      </div>
    </motion.nav>
  );
};

export default Navbar;
