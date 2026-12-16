import tls from "node:tls";
import net from "node:net";
import { env } from "../config/env.js";

export interface RecoveryEmailInput {
  to: string;
  storeName: string;
  code: string;
}

export interface RecoveryEmailResult {
  sent: boolean;
  mode: "smtp" | "local";
}

function sendSmtpCommand(
  socket: tls.TLSSocket | net.Socket,
  command: string,
  expectedCodes: number[]
): Promise<string> {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const onData = (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split(/\r?\n/).filter(Boolean);
      const last = lines[lines.length - 1];
      if (!last || !/^\d{3}\s/.test(last)) return;

      cleanup();
      const code = Number(last.slice(0, 3));
      if (!expectedCodes.includes(code)) {
        reject(new Error(`SMTP error (${code}): ${last}`));
        return;
      }
      resolve(buffer);
    };

    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };

    const cleanup = () => {
      socket.off("data", onData);
      socket.off("error", onError);
    };

    socket.on("data", onData);
    socket.on("error", onError);
    if (command) {
      socket.write(`${command}\r\n`);
    }
  });
}

function waitForGreeting(socket: tls.TLSSocket | net.Socket): Promise<string> {
  return sendSmtpCommand(socket, "", [220]);
}

async function deliverViaSmtp(input: RecoveryEmailInput): Promise<void> {
  const host = env.SMTP_HOST.trim();
  const port = env.SMTP_PORT;
  const user = env.SMTP_USER.trim();
  const pass = env.SMTP_PASS.trim();
  const from = (env.SMTP_FROM || user).trim();

  const socket: tls.TLSSocket = tls.connect({
    host,
    port,
    servername: host,
    rejectUnauthorized: true,
  });

  socket.setTimeout(10000, () => {
    socket.destroy(new Error("SMTP timeout"));
  });

  try {
    await new Promise<void>((resolve, reject) => {
      socket.once("secureConnect", () => resolve());
      socket.once("error", reject);
    });

    await waitForGreeting(socket);
    await sendSmtpCommand(socket, `EHLO localhost`, [250]);
    await sendSmtpCommand(socket, `AUTH LOGIN`, [334]);
    await sendSmtpCommand(socket, Buffer.from(user, "utf8").toString("base64"), [334]);
    await sendSmtpCommand(socket, Buffer.from(pass, "utf8").toString("base64"), [235]);
    await sendSmtpCommand(socket, `MAIL FROM:<${from}>`, [250]);
    await sendSmtpCommand(socket, `RCPT TO:<${input.to}>`, [250, 251]);
    await sendSmtpCommand(socket, `DATA`, [354]);

    const subject = `Código de recuperación — ${input.storeName}`;
    const encodedSubject = `=?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`;
    const bodyText = [
      `Hola,`,
      ``,
      `Recibimos una solicitud para restablecer la contraseña de administración de ${input.storeName}.`,
      ``,
      `Tu código de recuperación es: ${input.code}`,
      ``,
      `Este código vence en 15 minutos. Si no realizaste esta solicitud, podés ignorar este mensaje.`,
    ].join("\r\n");

    const message = [
      `From: "${input.storeName}" <${from}>`,
      `To: <${input.to}>`,
      `Subject: ${encodedSubject}`,
      `MIME-Version: 1.0`,
      `Content-Type: text/plain; charset=UTF-8`,
      `Content-Transfer-Encoding: 8bit`,
      ``,
      bodyText,
      `.`,
    ].join("\r\n");

    await sendSmtpCommand(socket, message, [250]);
    await sendSmtpCommand(socket, `QUIT`, [221]).catch(() => {});
  } finally {
    if (!socket.destroyed) socket.end();
  }
}

export async function sendRecoveryEmail(input: RecoveryEmailInput): Promise<RecoveryEmailResult> {
  if (env.SMTP_HOST.trim() && env.SMTP_USER.trim() && env.SMTP_PASS.trim()) {
    await deliverViaSmtp(input);
    return { sent: true, mode: "smtp" };
  }

  if (env.NODE_ENV !== "production") {
    console.info(`[Recuperación Gmail] Código para ${input.to}: ${input.code}`);
  }
  return { sent: false, mode: "local" };
}
