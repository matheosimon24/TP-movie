import type { IncomingMessage, ServerResponse } from "node:http";
import type { Pool } from "pg";
import { z } from "zod";

import { isEveningScreening } from "./Domain/ScreeningService.js";
import type { MovieRepository } from "./Infrastructure/MovieRepository.js";
import type { ScreeningRepository } from "./Infrastructure/ScreeningRepository.js";

type RouterDeps = {
  pool: Pool;
  movies: MovieRepository;
  screenings: ScreeningRepository;
};

const MovieIdSchema = z.coerce.number().int().positive();

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function sendError(res: ServerResponse, status: number, message: string): void {
  sendJson(res, status, { ok: false, error: message });
}

export async function router(
  req: IncomingMessage,
  res: ServerResponse,
  deps: RouterDeps
): Promise<void> {
  const methode = req.method ?? "GET";
  const [chemin] = (req.url ?? "/").split("?", 2);
  const morceaux = (chemin ?? "/").split("/").filter(Boolean);

  try {
    if (methode === "GET" && chemin === "/health") {
      return sendJson(res, 200, { ok: true });
    }

    if (methode === "GET" && chemin === "/movies") {
      const films = await deps.movies.list();
      return sendJson(res, 200, { ok: true, items: films });
    }

    const routeSeancesFilm =
      methode === "GET" &&
      morceaux.length === 3 &&
      morceaux[0] === "movies" &&
      (morceaux[2] === "screenings" || morceaux[2] === "seances");

    if (routeSeancesFilm) {
      const idFilmValide = MovieIdSchema.safeParse(morceaux[1]);
      if (!idFilmValide.success) {
        return sendError(res, 400, "Invalid movie id");
      }

      const seances = await deps.screenings.listByMovieId(idFilmValide.data);
      const enrichedItems = seances.map((item) => ({
        ...item,
        isEvening: isEveningScreening(item),
      }));

      return sendJson(res, 200, { ok: true, items: enrichedItems });
    }

    return sendError(res, 404, "Route not found");
  } catch {
    return sendError(res, 500, "Internal server error");
  }
}
