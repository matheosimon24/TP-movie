import { eq } from "drizzle-orm";

import type { Screening } from "../Domain/Screening.js";
import { db } from "./drizzle.js";
import { rooms, screenings } from "./schema.js";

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
  public async listByMovieId(movieId: number): Promise<Screening[]> {
    const rows: ScreeningRow[] = await db
      .select({
        id: screenings.id,
        movieId: screenings.movieId,
        startTime: screenings.startTime,
        price: screenings.price,
        roomId: rooms.id,
        roomName: rooms.name,
        roomCapacity: rooms.capacity,
      })
      .from(screenings)
      .innerJoin(rooms, eq(screenings.roomId, rooms.id))
      .where(eq(screenings.movieId, movieId))
      .orderBy(screenings.startTime);

    return rows.map((ligne) => ({
      id: ligne.id,
      movieId: ligne.movieId,
      startTime: ligne.startTime,
      price: Number(ligne.price),
      room: {
        id: ligne.roomId,
        name: ligne.roomName,
        capacity: ligne.roomCapacity,
      },
    }));
  }
}