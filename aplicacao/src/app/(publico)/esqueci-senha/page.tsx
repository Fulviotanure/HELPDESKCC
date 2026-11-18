import type { Metadata } from "next";
import { CartaoPublico } from "@/componentes/CartaoPublico";
import { FormularioEsqueciSenha } from "./FormularioEsqueciSenha";

export const metadata: Metadata = { title: "Esqueci a senha" };

export default function PaginaEsqueciSenha() {
  return (
    <CartaoPublico titulo="Esqueci a senha">
      <FormularioEsqueciSenha />
    </CartaoPublico>
  );
}
