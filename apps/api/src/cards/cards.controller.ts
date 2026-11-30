import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  Param,
  Patch,
  Post
} from "@nestjs/common";
import { readSessionCookie } from "../auth/session-cookie";
import { CardsService, PetCardInput, PetCardUpdate } from "./cards.service";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function cardId(value: string): string {
  if (!uuidPattern.test(value)) throw new BadRequestException("El identificador de ficha no es válido.");
  return value;
}

@Controller("cards")
export class CardsController {
  constructor(private readonly cards: CardsService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  list(@Headers("cookie") cookieHeader?: string) {
    return this.cards.list(readSessionCookie(cookieHeader));
  }

  @Post()
  @Header("Cache-Control", "no-store")
  create(@Headers("cookie") cookieHeader: string | undefined, @Body() body: PetCardInput) {
    return this.cards.create(readSessionCookie(cookieHeader), body ?? {} as PetCardInput);
  }

  @Get(":id")
  @Header("Cache-Control", "no-store")
  get(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.cards.get(readSessionCookie(cookieHeader), cardId(id));
  }

  @Patch(":id")
  @Header("Cache-Control", "no-store")
  update(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Body() body: PetCardUpdate
  ) {
    return this.cards.update(readSessionCookie(cookieHeader), cardId(id), body ?? {} as PetCardUpdate);
  }

  @Get(":id/collaborators")
  @Header("Cache-Control", "no-store")
  collaborators(@Headers("cookie") cookieHeader: string | undefined, @Param("id") id: string) {
    return this.cards.listCollaborators(readSessionCookie(cookieHeader), cardId(id));
  }

  @Post(":id/collaborators")
  @Header("Cache-Control", "no-store")
  addCollaborator(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Body() body: { email?: unknown; permission?: unknown }
  ) {
    return this.cards.addCollaborator(readSessionCookie(cookieHeader), cardId(id), body ?? {});
  }

  @Patch(":id/collaborators/:accountId")
  @Header("Cache-Control", "no-store")
  updateCollaborator(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Param("accountId") accountId: string,
    @Body() body: { permission?: unknown }
  ) {
    return this.cards.updateCollaborator(readSessionCookie(cookieHeader), cardId(id), cardId(accountId), body ?? {});
  }

  @Delete(":id/collaborators/:accountId")
  @Header("Cache-Control", "no-store")
  removeCollaborator(
    @Headers("cookie") cookieHeader: string | undefined,
    @Param("id") id: string,
    @Param("accountId") accountId: string
  ) {
    return this.cards.removeCollaborator(readSessionCookie(cookieHeader), cardId(id), cardId(accountId));
  }
}
