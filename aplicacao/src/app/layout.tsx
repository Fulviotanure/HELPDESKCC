import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--fonte-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Central de Chamados – Conciliador Contábil",
    template: "%s – Conciliador Contábil",
  },
  description: "Central de chamados do Conciliador Contábil.",
};

export default function LayoutRaiz({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Aplica o tema escolhido no botão claro/escuro antes da tela aparecer (componentes/atendimento/AlternarTema.tsx). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("tema-escolhido");if(t==="claro"||t==="escuro")document.documentElement.dataset.tema=t}catch(e){}`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
