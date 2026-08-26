import { forwardRef } from "react";
import { Link } from "react-router-dom";
import { LogoMark } from "@/components/brand/Logo";

const columns = [
  {
    title: "Produto",
    links: [
      { label: "Recursos", href: "#recursos" },
      { label: "Métricas", href: "#métricas" },
      { label: "Depoimentos", href: "#depoimentos" },
    ],
  },
  {
    title: "Plataforma",
    links: [
      { label: "Acessar", href: "/login", internal: true },
      { label: "Criar conta", href: "/cadastro", internal: true },
      { label: "Contato", href: "#contato" },
    ],
  },
  {
    title: "Empresa",
    links: [
      { label: "Suporte", href: "#" },
      { label: "Status", href: "#" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Termos", href: "#" },
      { label: "Privacidade", href: "#" },
    ],
  },
];

const Footer = forwardRef<HTMLElement>((_, ref) => {
  return (
    <footer ref={ref} className="border-t border-border">
      <div className="max-w-[1200px] mx-auto px-6 py-16">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-10">
          <div className="col-span-2">
            <div className="flex items-center gap-2.5 text-foreground">
              <LogoMark className="h-7 w-7" />
              <span className="text-[15px] font-semibold tracking-tight">ClientHub</span>
            </div>
            <p className="text-[13.5px] text-muted-foreground mt-4 max-w-xs leading-relaxed">
              A plataforma de Customer Success que coloca seus clientes no centro do seu crescimento.
            </p>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h4 className="text-[12px] font-medium text-foreground/90 uppercase tracking-[0.08em] mb-4">
                {col.title}
              </h4>
              <ul className="space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    {"internal" in link && link.internal ? (
                      <Link
                        to={link.href}
                        className="text-[13.5px] text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <a
                        href={link.href}
                        className="text-[13.5px] text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 pt-8 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[12.5px] text-muted-foreground">
            © 2026 ClientHub. Todos os direitos reservados.
          </p>
          <p className="text-[12.5px] text-muted-foreground">
            Feito para times de CS no Brasil.
          </p>
        </div>
      </div>
    </footer>
  );
});

Footer.displayName = "Footer";

export default Footer;
