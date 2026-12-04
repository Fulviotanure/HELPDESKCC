import Link from "next/link";

type Atual = "empresa" | "pessoa" | "ticket";

/**
 * Trilha do ticket (D-111): empresa › pessoa › #número. Cada item abre dentro da própria aba do ticket (/atendimento/tickets/<n>/empresa
 * e /pessoa/<id>), sem ir para Configurações. `pessoa` é o solicitante principal, ou o adicional que está aberto. O item atual fica marcado
 * (aria-current), o que também dá a direção do deslize entre eles.
 */
export function TrilhaDoTicket({
  numero,
  urgente,
  organizacao,
  pessoa,
  atual,
}: {
  numero: number;
  urgente: boolean;
  organizacao: { id: string; nomeFantasia: string } | null;
  pessoa: { id: string; nome: string };
  atual: Atual;
}) {
  const base = `/atendimento/tickets/${numero}`;
  const item = (qual: Atual, href: string, rotulo: string, extra = "") =>
    atual === qual ? (
      <span aria-current="page" className={`truncate font-semibold ${extra || "text-texto"}`}>
        {rotulo}
      </span>
    ) : (
      <Link href={href} className={`truncate hover:text-link hover:underline ${extra}`}>
        {rotulo}
      </Link>
    );
  return (
    <nav aria-label="Trilha" className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm text-texto-secundario">
      {organizacao && (
        <>
          {item("empresa", `${base}/empresa`, organizacao.nomeFantasia)}
          <span aria-hidden="true">›</span>
        </>
      )}
      {item("pessoa", `${base}/pessoa/${pessoa.id}`, pessoa.nome)}
      <span aria-hidden="true">›</span>
      {item("ticket", base, `#${numero}`, `font-semibold ${urgente ? "text-erro" : "text-texto"}`)}
    </nav>
  );
}
