import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from "@nestjs/common";
import { Observable } from "rxjs";
import { databaseQueryContext } from "./database-query-context";

@Injectable()
export class DatabaseQueryAttributionInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<{ headers?: Record<string, string | string[] | undefined> }>();
    const phaseHeader = request.headers?.["x-performance-phase"];
    const phase = typeof phaseHeader === "string" && /^[a-z0-9-]{1,32}$/i.test(phaseHeader)
      ? phaseHeader
      : "sin_fase";
    const operation = `${context.getClass().name}.${context.getHandler().name}@${phase}`;

    return new Observable((subscriber) => databaseQueryContext.run(
      { operation },
      () => next.handle().subscribe(subscriber)
    ));
  }
}
