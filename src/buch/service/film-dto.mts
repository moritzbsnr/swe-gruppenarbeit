// Copyright (C) 2026 - present Juergen Zimmermann, Hochschule Karlsruhe
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program. If not, see <https://www.gnu.org/licenses/>.

import { DrehbuchDTO, type DrehbuchSelect } from './drehbuch-dto.mts';
import { SchauspielerDTO, type SchauspielerSelect } from './schauspieler-dto.mts';
import { filmTable } from '../../db/schema.mts';

export type FilmSelect = typeof filmTable.$inferSelect;
export class FilmDTO {
    id: number;
    version: number;
    titel: string;
    rating: number;
    erscheinungsdatum: Date | null;
    dauer: number | null;
    genres: string[];
    drehbuch?: DrehbuchDTO;
    schauspieler?: SchauspielerDTO[];

    constructor(
        drizzleFilm: FilmSelect,
        drizzleDrehbuch?: DrehbuchSelect,
        drizzleSchauspieler?: SchauspielerSelect[],
    ) {
        const { id, version, titel, rating, erscheinungsdatum, dauer, genres } = drizzleFilm;
        this.id = id;
        this.version = version;
        this.titel = titel;
        this.rating = rating;
        this.erscheinungsdatum = erscheinungsdatum === null ? null : new Date(erscheinungsdatum);
        this.dauer = dauer;
        this.genres = (genres as string[] | null) ?? [];
        if (drizzleDrehbuch !== undefined) {
            this.drehbuch = new DrehbuchDTO(drizzleDrehbuch);
        }
        if (drizzleSchauspieler !== undefined) {
            this.schauspieler = drizzleSchauspieler.map(
                (schauspieler) => new SchauspielerDTO(schauspieler),
            );
        }
    }
}
