import type { Pool } from "pg";

import type { Screening } from "../Domain/Screening.js";

type ScreeningRow = {
  id: number;
  movieId: number;
  startTime: string;
  price: number;
  roomId: number;
  roomName: string;
  roomCapacity: number;
};

export class ScreeningRepository {
  public constructor(private readonly pool: Pool) {}

  public async listByMovieId(movieId: number): Promise<Screening[]> {
    const resultat = await this.pool.query<ScreeningRow>(
      `select
        s.id,
        s.movie_id as "movieId",
        s.start_time::text as "startTime",
        s.price::float8 as "price",
        r.id as "roomId",
        r.name as "roomName",
        r.capacity as "roomCapacity"
      from screenings s
      join rooms r on r.id = s.room_id
      where s.movie_id = $1
      order by s.start_time asc;`,
      [movieId]
    );

    return resultat.rows.map((ligne) => ({
      id: ligne.id,
      movieId: ligne.movieId,
      startTime: ligne.startTime,
      price: ligne.price,
      room: {
        id: ligne.roomId,
        name: ligne.roomName,
        capacity: ligne.roomCapacity,
      },
    }));
  }
}