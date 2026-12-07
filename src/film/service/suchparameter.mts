// Copyright (C) 2016 - present Juergen Zimmermann, Hochschule Karlsruhe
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

/**
 * Das Modul besteht aus Typdefinitionen für die Suche in `film-service.mts`.
 * @packageDocumentation
 */

// Typdefinition für `find`
export type Suchparameter = {
    /** Teilstring des Titels */
    readonly titel?: string;
    /** Mindest-Rating */
    readonly rating?: number | string;
    /** Erscheinungsdatum ab */
    readonly erscheinungsdatum?: string;
    /** maximale Laufzeit in Minuten */
    readonly dauer?: number | string;
    /** Genre, z.B. DRAMA */
    readonly genre?: string;
};

// gueltige Namen fuer die Suchparameter
export const suchparameterNamen = ['titel', 'rating', 'erscheinungsdatum', 'dauer', 'genre'];
