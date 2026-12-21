import { ReactNode } from "react";
import { Link } from "react-router-dom";

import { siteConfig } from "./config/site";
import { cn } from "@/lib/utils";

import {
  Footer,
  FooterBottom,
  FooterColumn,
  FooterContent,
} from "@/components/ui/footer";
import { ModeToggle } from "@/components/ui/mode-toggle";

interface FooterLink {
  text: string;
  href: string;
  // internal = rota interna do app (react-router, sem reload); caso contrário
  // é um link externo (abre em nova aba).
  internal?: boolean;
}

interface FooterColumnProps {
  title: string;
  links: FooterLink[];
}

interface FooterProps {
  logo?: string;
  columns?: FooterColumnProps[];
  copyright?: string;
  policies?: FooterLink[];
  className?: string;
}

export default function FooterSection({
  logo = '/logo-img/logotipo.png',
  columns = [
    {
      title: "Repositório",
      links: [
        { text: "GitHub", href: siteConfig.links.github },
      ],
    },
    {
      title: "Contato",
      links: [
        // "Fale com o dev" leva ao formulário de contato (/contato), que antes
        // ficava num ícone no Header e agora vive só aqui no footer.
        { text: "Fale com o dev", href: "/contato", internal: true },
        { text: "Linkedin", href: siteConfig.links.linkedin },
        { text: "Instagram", href: siteConfig.links.instagram },
      ],
    },
  ],
  copyright = "© 2025 Kayke da Penha. Todos os direitos reservados.",
  className,
}: FooterProps) {
  return (
    <footer className={cn("bg-background w-full px-4", className)}>
      <div className="max-w-container mx-auto">
        <Footer>
          <FooterContent className="flex justify-between">
            <div>
                <FooterColumn className="col-span-2 sm:col-span-3 md:col-span-1">
                    <div className="w-40">
                        <img src={logo}  alt="Logotipo - Vai Rolar" />
                    </div>
                </FooterColumn>
            </div>
            <div className="w-96 grid grid-cols-2">
                {columns.map((column, index) => (
                <FooterColumn key={index}>
                    <h3 className="text-md pt-1 font-semibold">{column.title}</h3>
                    {column.links.map((link, linkIndex) =>
                      link.internal ? (
                        // Rota interna: usa o Link do react-router (sem reload).
                        <Link
                            key={linkIndex}
                            to={link.href}
                            className="text-muted-foreground text-sm"
                        >
                            {link.text}
                        </Link>
                      ) : (
                        <a
                            key={linkIndex}
                            href={link.href}
                            target="blank"
                            className="text-muted-foreground text-sm"
                        >
                            {link.text}
                        </a>
                      )
                    )}
                </FooterColumn>
                ))}
            </div>
          </FooterContent>
          <FooterBottom>
            <div>{copyright}</div>
          </FooterBottom>
        </Footer>
      </div>
    </footer>
  );
}
