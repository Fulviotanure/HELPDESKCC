import { redirect } from "next/navigation";

// Sem página "Início" para o agente (D-037): a área de atendimento abre no Dashboard.
export default function PaginaAtendimento() {
  redirect("/atendimento/dashboard");
}
