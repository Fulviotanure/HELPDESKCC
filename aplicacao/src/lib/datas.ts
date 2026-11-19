/** Datas para a tela, sempre no fuso de Brasília (o servidor pode estar em UTC). */

const FUSO = "America/Sao_Paulo";

const dataHora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, dateStyle: "short", timeStyle: "short" });
const soData = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, dateStyle: "short" });

export function formatarDataHora(d: Date | null | undefined): string {
  return d ? dataHora.format(d) : "—";
}

export function formatarData(d: Date | null | undefined): string {
  return d ? soData.format(d) : "—";
}

/** "agora", "há 5 min", "há 3 h", "há 2 dias"; depois de 30 dias, a data. */
export function tempoRelativo(d: Date | null | undefined, agora: Date = new Date()): string {
  if (!d) return "—";
  const segundos = Math.max(0, Math.round((agora.getTime() - d.getTime()) / 1000));
  if (segundos < 60) return "agora";
  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias <= 30) return `há ${dias} ${dias === 1 ? "dia" : "dias"}`;
  return formatarData(d);
}
