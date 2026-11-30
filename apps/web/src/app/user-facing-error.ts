const networkErrorMessages = new Set([
  "failed to fetch",
  "load failed",
  "networkerror when attempting to fetch resource."
]);

export function userFacingError(error: unknown, fallback: string): string {
  if (error instanceof TypeError || (error instanceof Error && networkErrorMessages.has(error.message.trim().toLowerCase()))) {
    return "No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.";
  }
  return error instanceof Error && error.message ? error.message : fallback;
}
