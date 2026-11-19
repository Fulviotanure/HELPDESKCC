import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

/**
 * Envio de e-mail por SMTP. Local: Mailpit (http://localhost:8025). Fila e modelos ficam para a Etapa 4.
 */
const globalParaEmail = globalThis as unknown as { transporteEmail?: Transporter };

function transporte(): Transporter {
  if (!globalParaEmail.transporteEmail) {
    globalParaEmail.transporteEmail = nodemailer.createTransport({
      // 127.0.0.1, não "localhost": o Node pode tentar o IPv6 (::1) primeiro e o Mailpit só escuta em IPv4.
      host: process.env.SMTP_HOST ?? "127.0.0.1",
      port: Number(process.env.SMTP_PORTA ?? 1025),
      secure: process.env.SMTP_SEGURO === "1",
      auth: process.env.SMTP_USUARIO
        ? { user: process.env.SMTP_USUARIO, pass: process.env.SMTP_SENHA ?? "" }
        : undefined,
    });
  }
  return globalParaEmail.transporteEmail;
}

export interface MensagemEmail {
  para: string;
  assunto: string;
  texto: string;
}

export async function enviarEmail(m: MensagemEmail): Promise<void> {
  await transporte().sendMail({
    from: process.env.EMAIL_REMETENTE ?? "Central de Chamados <nao-responda@localhost>",
    to: m.para,
    subject: m.assunto,
    text: m.texto,
  });
}
