import { createSmtpTransport } from "../mail/smtp-transport";

export type InvitationMessage = { email: string; url: string };

export class InvitationMailer {
  private readonly transport = createSmtpTransport();

  async sendInvitation(message: InvitationMessage): Promise<void> {
    await this.transport.sendMail({
      from: process.env.MAIL_FROM ?? "Pasa el Testigo <no-responder@example.invalid>",
      to: message.email,
      subject: "Tienes una invitación de cuidado",
      text: `Te han enviado una invitación de cuidado. Abre este enlace para continuar:\n\n${message.url}\n\nSi no esperabas este mensaje, puedes ignorarlo.`
    });
  }

  async sendChangeNotice(message: InvitationMessage): Promise<void> {
    await this.transport.sendMail({
      from: process.env.MAIL_FROM ?? "Pasa el Testigo <no-responder@example.invalid>",
      to: message.email,
      subject: "Hay cambios en una invitación de cuidado",
      text: `Han actualizado una invitación de cuidado. Abre este enlace para revisar la versión vigente:\n\n${message.url}\n\nSi no esperabas este mensaje, puedes ignorarlo.`
    });
  }

  async sendStartReminder(message: InvitationMessage): Promise<void> {
    await this.transport.sendMail({
      from: process.env.MAIL_FROM ?? "Pasa el Testigo <no-responder@example.invalid>",
      to: message.email,
      subject: "Tu relevo empieza ahora",
      text: `El relevo que te han compartido ya está disponible. Abre este enlace para consultar las instrucciones vigentes:\n\n${message.url}\n\nSi ya no tienes que atenderlo, puedes ignorar este mensaje.`
    });
  }

  async sendVerificationCode(email: string, code: string): Promise<void> {
    await this.transport.sendMail({
      from: process.env.MAIL_FROM ?? "Pasa el Testigo <no-responder@example.invalid>",
      to: email,
      subject: "Código para verificar una invitación de cuidado",
      text: `Tu código temporal es ${code}. Caduca en 10 minutos. Si no has iniciado esta verificación, puedes ignorar este correo.`
    });
  }

  invitationUrl(token: string): string {
    const configured = process.env.PUBLIC_APP_URL ?? process.env.WEB_ORIGIN ?? "http://127.0.0.1:3000";
    const base = new URL(configured);
    if (base.protocol !== "https:" && base.hostname !== "127.0.0.1" && base.hostname !== "localhost") {
      throw new Error("PUBLIC_APP_URL must use HTTPS outside local development.");
    }
    const url = new URL("/invitacion", base);
    url.hash = `token=${encodeURIComponent(token)}`;
    return url.toString();
  }
}
