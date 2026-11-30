import { BadRequestException, Controller, Get, Header, Headers, Param, Res } from "@nestjs/common";
import type { Response } from "express";
import { readSessionCookie } from "../auth/session-cookie";
import { ExportsService } from "./exports.service";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function exportId(value: string): string {
  if (!uuidPattern.test(value)) throw new BadRequestException("El identificador de exportación no es válido.");
  return value;
}

function sendDownload(response: Response, bytes: Buffer, contentType: string, fileName: string): void {
  response.set({
    "Content-Type": contentType,
    "Content-Length": String(bytes.length),
    "Content-Disposition": `attachment; filename="${fileName}"`,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff"
  });
  response.send(bytes);
}

@Controller("exports")
export class ExportsController {
  constructor(private readonly exports: ExportsService) {}

  @Get("account.json")
  @Header("Cache-Control", "private, no-store, max-age=0")
  async accountJson(@Headers("cookie") cookieHeader: string | undefined, @Res() response: Response): Promise<void> {
    sendDownload(response, await this.exports.accountJson(readSessionCookie(cookieHeader)), "application/json; charset=utf-8", "pasa-el-testigo-cuenta.json");
  }

  @Get("cards/:id.pdf")
  async cardPdf(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string, @Res() response: Response): Promise<void> {
    sendDownload(response, await this.exports.cardPdf(readSessionCookie(cookieHeader), exportId(id)), "application/pdf", "pasa-el-testigo-ficha.pdf");
  }

  @Get("handoffs/:id.pdf")
  async handoffPdf(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string, @Res() response: Response): Promise<void> {
    sendDownload(response, await this.exports.handoffPdf(readSessionCookie(cookieHeader), exportId(id)), "application/pdf", "pasa-el-testigo-relevo.pdf");
  }
}
