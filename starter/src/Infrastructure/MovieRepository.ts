import { eq } from "drizzle-orm";

import type { Movie } from "../Domain/Movie.js";
import { db } from "./drizzle.js";
import { movies } from "./schema.js";

type MovieCreateInput = Omit<Movie, "id">;
type MoviePatchInput = Partial<MovieCreateInput>;

export class MovieRepository {
  public async list(): Promise<Movie[]> {
    return db.select().from(movies).orderBy(movies.id);
  }

  public async getById(id: number): Promise<Movie | null> {
    const rows = await db.select().from(movies).where(eq(movies.id, id)).limit(1);
    return rows[0] ?? null;
  }

  public async create(data: MovieCreateInput): Promise<Movie> {
    const rows = await db.insert(movies).values(data).returning();
    return rows[0]!;
  }

  public async updatePut(id: number, data: MovieCreateInput): Promise<Movie | null> {
    const rows = await db.update(movies).set(data).where(eq(movies.id, id)).returning();
    return rows[0] ?? null;
  }

  public async updatePatch(id: number, data: MoviePatchInput): Promise<Movie | null> {
    const rows = await db.update(movies).set(data).where(eq(movies.id, id)).returning();
    return rows[0] ?? null;
  }

  public async delete(id: number): Promise<boolean> {
    const rows = await db.delete(movies).where(eq(movies.id, id)).returning({ id: movies.id });
    return rows.length > 0;
  }
}