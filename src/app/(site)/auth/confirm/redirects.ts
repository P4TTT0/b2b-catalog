// Plain module: "use server" files can only export async functions.
const CONFIRMED = "/registro/confirmado";

export const REDIRECTS = {
  confirmed: CONFIRMED,
  expired: `${CONFIRMED}?error=expired`,
  failed: `${CONFIRMED}?error=failed`,
};
