import type { Pool } from "pg";
import type { Movie } from "../Domain/Movie.js";

export class MovieRepository {
  public constructor(private readonly pool: Pool) {}

  public async list(): Promise<Movie[]> {
    const resultat = await this.pool.query<Movie>(
      `select
        id,
        title,
        description,
        duration_minutes as "durationMinutes",
        rating,
        release_date::text as "releaseDate"
      from movies
      order by id asc;`
    );

    return resultat.rows;
  }
}