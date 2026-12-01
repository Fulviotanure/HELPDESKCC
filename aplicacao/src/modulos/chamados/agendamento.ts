/**
 * Retorno agendado ao cliente (D-054, D-070): regras puras de horário, nível e texto, sem banco nem servidor. Tudo no
 * fuso de Brasília (o servidor pode estar em UTC); o banco guarda o instante.
 */
const FUSO = "America/Sao_Paulo";

export type NivelAgendamento = "atrasado" | "agora" | "hoje" | "futuro";

/** Depois da hora marcada, o retorno fica "agora" por 15 minutos; passado isso, "atrasado". */
export const JANELA_AGORA_MIN = 15;
export const LIMITE_FUTURO_DIAS = 366;

interface Partes {
  ano: number;
  mes: number;
  dia: number;
  hora: number;
  minuto: number;
  segundo: number;
}

const formato = new Intl.DateTimeFormat("en-US", {
  timeZone: FUSO,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function partes(d: Date): Partes {
  const p = Object.fromEntries(formato.formatToParts(d).map((x) => [x.type, x.value]));
  return { ano: +p.year, mes: +p.month, dia: +p.day, hora: +p.hour, minuto: +p.minute, segundo: +p.second };
}

const dois = (n: number) => String(n).padStart(2, "0");

/** "aaaa-mm-dd" do dia em Brasília. */
export function diaEmBrasilia(d: Date): string {
  const p = partes(d);
  return `${p.ano}-${dois(p.mes)}-${dois(p.dia)}`;
}

/** Quanto Brasília está adiante do UTC no instante dado, em ms (negativo: atrás). */
function deslocamento(instante: number): number {
  const p = partes(new Date(instante));
  return Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo) - Math.floor(instante / 1000) * 1000;
}

/** Valor do campo "data e hora" da tela ("aaaa-mm-ddThh:mm", hora de Brasília) → instante; null se inválido. */
export function deCampoLocal(valor: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(valor);
  if (!m) return null;
  const [ano, mes, dia, hora, minuto] = m.slice(1).map(Number);
  const chute = Date.UTC(ano, mes - 1, dia, hora, minuto);
  // Duas passadas: o deslocamento depende do próprio instante (horário de verão, se um dia voltar).
  const primeiro = chute - deslocamento(chute);
  const instante = chute - deslocamento(primeiro);
  const resultado = new Date(instante);
  return paraCampoLocal(resultado) === valor ? resultado : null;
}

/** Instante → valor do campo "data e hora" da tela (hora de Brasília). */
export function paraCampoLocal(d: Date): string {
  const p = partes(d);
  return `${p.ano}-${dois(p.mes)}-${dois(p.dia)}T${dois(p.hora)}:${dois(p.minuto)}`;
}

const horaMinuto = (d: Date) => {
  const p = partes(d);
  return `${dois(p.hora)}:${dois(p.minuto)}`;
};

const diaMes = (d: Date) => {
  const p = partes(d);
  return `${dois(p.dia)}/${dois(p.mes)}`;
};

const diaSemana = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, weekday: "short" });

/** Dia seguinte a "aaaa-mm-dd" (conta em UTC: sem horário de verão no meio). */
function diaSeguinte(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  const prox = new Date(Date.UTC(a, m - 1, d + 1));
  return `${prox.getUTCFullYear()}-${dois(prox.getUTCMonth() + 1)}-${dois(prox.getUTCDate())}`;
}

export function nivelDoAgendamento(quando: Date, agora: Date): NivelAgendamento {
  const passou = agora.getTime() - quando.getTime();
  if (passou > JANELA_AGORA_MIN * 60_000) return "atrasado";
  if (passou >= 0) return "agora";
  return diaEmBrasilia(quando) === diaEmBrasilia(agora) ? "hoje" : "futuro";
}

/**
 * Texto do agendamento na lista e no ticket: "Agora · 14:30", "Atrasado · 12:30", "Hoje, 17:30", "Amanhã, 09:00",
 * "Qua 02/12, 14:00". O horário vai sempre escrito: a cor nunca vai sozinha.
 */
export function rotuloDoAgendamento(quando: Date, agora: Date): string {
  const nivel = nivelDoAgendamento(quando, agora);
  const hora = horaMinuto(quando);
  const dia = diaEmBrasilia(quando);
  const hoje = diaEmBrasilia(agora);
  if (nivel === "agora") return `Agora · ${hora}`;
  if (nivel === "atrasado") return dia === hoje ? `Atrasado · ${hora}` : `Atrasado · ${diaMes(quando)} ${hora}`;
  if (dia === hoje) return `Hoje, ${hora}`;
  if (dia === diaSeguinte(hoje)) return `Amanhã, ${hora}`;
  const semana = diaSemana.format(quando).replace(".", "");
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)} ${diaMes(quando)}, ${hora}`;
}

/** Último instante de amanhã (23:59:59,999 em Brasília): o sino lembra dos retornos até aí. */
export function fimDeAmanha(agora: Date): Date {
  const aMinuto = deCampoLocal(`${diaSeguinte(diaEmBrasilia(agora))}T23:59`);
  return aMinuto ? new Date(aMinuto.getTime() + 59_999) : new Date(agora.getTime() + 48 * 3_600_000);
}

/** Mensagem de erro se o instante não serve para agendar; null se serve. */
export function problemaDoAgendamento(quando: Date, agora: Date): string | null {
  if (Number.isNaN(quando.getTime())) return "Data e hora inválidas.";
  if (quando.getTime() < agora.getTime() - 60_000) return "Escolha uma data e uma hora que ainda não passaram.";
  if (quando.getTime() > agora.getTime() + LIMITE_FUTURO_DIAS * 86_400_000) return "O retorno pode ser agendado para até um ano à frente.";
  return null;
}
