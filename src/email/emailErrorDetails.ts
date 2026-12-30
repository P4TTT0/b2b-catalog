// Only the code and status are logged: an error message can carry an address.
export function emailErrorDetails(error: unknown) {
  const { code, status, responseCode } = error as {
    code?: string;
    status?: number;
    responseCode?: number;
  };
  return { code, status: status ?? responseCode };
}
