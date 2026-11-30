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
}
