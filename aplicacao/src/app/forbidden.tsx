import Link from "next/link";
import { CartaoPublico } from "@/componentes/CartaoPublico";

/** 403: a pessoa está logada, mas o perfil dela não tem a permissão (exigirPermissao). */
export default function Proibido() {
  return (
    <CartaoPublico titulo="Acesso não permitido">
      <p className="text-center text-sm text-texto-secundario">
        Seu perfil de acesso não permite abrir esta página. Se precisar, fale com um administrador.
      </p>
      <p className="mt-6 text-center text-sm">
        <Link href="/" className="text-link hover:underline">
          Voltar ao início
        </Link>
      </p>
    </CartaoPublico>
  );
}
