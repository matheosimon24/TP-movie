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
const MovieBodySchema = z.object({
  title: z.string().min(1),
  description: z.string().nullable(),
  durationMinutes: z.number().int().positive(),
  rating: z.string().nullable(),
  releaseDate: z.string().nullable(),
});
const MoviePatchSchema = MovieBodySchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "Body cannot be empty"
);

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function sendError(res: ServerResponse, status: number, message: string): void {
  sendJson(res, status, { ok: false, error: message });
}

function sendNoContent(res: ServerResponse): void {
  res.writeHead(204);
  res.end();
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];

  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  const rawBody = Buffer.concat(chunks).toString("utf-8").trim();
  if (rawBody.length === 0) {
    return {};
  }

  return JSON.parse(rawBody) as unknown;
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

    const routeMovieById =
      morceaux.length === 2 && morceaux[0] === "movies" && morceaux[1] !== undefined;

    if (methode === "GET" && routeMovieById) {
      const idFilmValide = MovieIdSchema.safeParse(morceaux[1]);
      if (!idFilmValide.success) {
        return sendError(res, 400, "Invalid movie id");
      }

      const film = await deps.movies.getById(idFilmValide.data);
      if (!film) {
        return sendError(res, 404, "Movie not found");
      }

      return sendJson(res, 200, { ok: true, item: film });
    }

    if (methode === "POST" && chemin === "/movies") {
      const body = await readJsonBody(req);
      const parsedBody = MovieBodySchema.safeParse(body);
      if (!parsedBody.success) {
        return sendError(res, 400, "Invalid movie body");
      }

      const created = await deps.movies.create(parsedBody.data);
      return sendJson(res, 201, { ok: true, item: created });
    }

    if (methode === "PUT" && routeMovieById) {
      const idFilmValide = MovieIdSchema.safeParse(morceaux[1]);
      if (!idFilmValide.success) {
        return sendError(res, 400, "Invalid movie id");
      }

      const body = await readJsonBody(req);
      const parsedBody = MovieBodySchema.safeParse(body);
      if (!parsedBody.success) {
        return sendError(res, 400, "Invalid movie body");
      }

      const updated = await deps.movies.updatePut(idFilmValide.data, parsedBody.data);
      if (!updated) {
        return sendError(res, 404, "Movie not found");
      }

      return sendJson(res, 200, { ok: true, item: updated });
    }

    if (methode === "PATCH" && routeMovieById) {
      const idFilmValide = MovieIdSchema.safeParse(morceaux[1]);
      if (!idFilmValide.success) {
        return sendError(res, 400, "Invalid movie id");
      }

      const body = await readJsonBody(req);
      const parsedBody = MoviePatchSchema.safeParse(body);
      if (!parsedBody.success) {
        return sendError(res, 400, "Invalid movie body");
      }

      const dataPatch = Object.fromEntries(
        Object.entries(parsedBody.data).filter(([, value]) => value !== undefined)
      ) as {
        title?: string;
        description?: string | null;
        durationMinutes?: number;
        rating?: string | null;
        releaseDate?: string | null;
      };

      const updated = await deps.movies.updatePatch(idFilmValide.data, dataPatch);
      if (!updated) {
        return sendError(res, 404, "Movie not found");
      }

      return sendJson(res, 200, { ok: true, item: updated });
    }

    if (methode === "DELETE" && routeMovieById) {
      const idFilmValide = MovieIdSchema.safeParse(morceaux[1]);
      if (!idFilmValide.success) {
        return sendError(res, 400, "Invalid movie id");
      }

      const deleted = await deps.movies.delete(idFilmValide.data);
      if (!deleted) {
        return sendError(res, 404, "Movie not found");
      }

      return sendNoContent(res);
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
  } catch (error) {
    if (error instanceof SyntaxError) {
      return sendError(res, 400, "Invalid JSON body");
    }

    return sendError(res, 500, "Internal server error");
  }
}
