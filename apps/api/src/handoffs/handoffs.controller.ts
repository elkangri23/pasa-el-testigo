import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Headers,
  Param,
  Patch,
  Post
} from "@nestjs/common";
import { readSessionCookie } from "../auth/session-cookie";
import { HandoffInput, HandoffUpdate, HandoffsService } from "./handoffs.service";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function handoffId(value: string): string {
  if (!uuidPattern.test(value)) throw new BadRequestException("El identificador del relevo no es válido.");
  return value;
}

@Controller("handoffs")
export class HandoffsController {
  constructor(private readonly handoffs: HandoffsService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  list(@Headers("cookie") cookieHeader?: string) {
    return this.handoffs.list(readSessionCookie(cookieHeader));
  }

  @Post()
  @Header("Cache-Control", "no-store")
  create(@Headers("cookie") cookieHeader: string | undefined, @Body() body: HandoffInput) {
    return this.handoffs.create(readSessionCookie(cookieHeader), body ?? {} as HandoffInput);
  }

  @Get(":id")
  @Header("Cache-Control", "no-store")
  get(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.handoffs.get(readSessionCookie(cookieHeader), handoffId(id));
  }

  @Patch(":id")
  @Header("Cache-Control", "no-store")
  update(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Body() body: HandoffUpdate
  ) {
    return this.handoffs.update(readSessionCookie(cookieHeader), handoffId(id), body ?? {} as HandoffUpdate);
  }
}
