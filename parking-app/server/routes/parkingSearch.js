const express = require("express");

const PAGE_SIZE = 10;

function createParkingSearchRouter(pool) {
  const router = express.Router();

  router.get("/search", async (req, res) => {
    try {
      const {
        location: locationQuery = "",
        date: dateQuery = "",
        page: pageQuery = "1"
      } = req.query;

      if (
        typeof locationQuery !== "string" ||
        typeof dateQuery !== "string"
      ) {
        return res.status(400).json({
          error: "Invalid search parameters"
        });
      }

      if (typeof pageQuery !== "string" || !/^[1-9]\d*$/.test(pageQuery)) {
        return res.status(400).json({
          error: "Page must be a positive integer"
        });
      }

      const page = Number(pageQuery);
      const offset = (page - 1) * PAGE_SIZE;

      if (!Number.isSafeInteger(offset)) {
        return res.status(400).json({
          error: "Page must be a positive integer"
        });
      }

      const location = locationQuery.trim();
      const date = dateQuery.trim();

      if (date) {
        const validFormat = /^\d{4}-\d{2}-\d{2}$/.test(date);
        const parsed = new Date(`${date}T00:00:00Z`);
        const validDate =
          validFormat &&
          !Number.isNaN(parsed.getTime()) &&
          parsed.toISOString().slice(0, 10) === date;

        if (!validDate) {
          return res.status(400).json({
            error: "Date must be a valid YYYY-MM-DD date"
          });
        }
      }

      const conditions = [
        "is_available = TRUE",
        "available_date + available_until > CURRENT_TIMESTAMP AT TIME ZONE 'America/Toronto'",
        "available_from IS NOT NULL"
      ];
      const values = [];

      if (location) {
        values.push(`%${location}%`);
        conditions.push(`location ILIKE $${values.length}`);
      }

      if (date) {
        values.push(date);
        conditions.push(`available_date = $${values.length}::date`);
      }

      const limitParameter = values.length + 1;
      const offsetParameter = values.length + 2;

      const query = `
        WITH matching_spaces AS (
          SELECT id, location, address, is_available, available_date,
                 available_from, available_until
          FROM parking_spaces
          WHERE ${conditions.join(" AND ")}
        ),
        matching_count AS (
          SELECT COUNT(*) AS total FROM matching_spaces
        )
        SELECT page_spaces.*, matching_count.total
        FROM matching_count
        LEFT JOIN LATERAL (
          SELECT *
          FROM matching_spaces
          ORDER BY available_from ASC NULLS LAST, available_date ASC, id ASC
          LIMIT $${limitParameter} OFFSET $${offsetParameter}
        ) AS page_spaces ON TRUE
        ORDER BY page_spaces.available_from ASC NULLS LAST,
                 page_spaces.available_date ASC, page_spaces.id ASC
      `;

      const result = await pool.query(query, [...values, PAGE_SIZE, offset]);
      const total = Number(result.rows[0]?.total ?? 0);
      const parkingSpaces = result.rows
        .filter((row) => row.id !== null)
        .map(({ total: _total, ...space }) => space);

      return res.status(200).json({
        success: true,
        count: parkingSpaces.length,
        parkingSpaces,
        page,
        total,
        totalPages: Math.ceil(total / PAGE_SIZE)
      });
    } catch (error) {
      console.error("Parking search error:", error.code || error.name);

      return res.status(500).json({
        error: "Unable to search parking spaces"
      });
    }
  });

  return router;
}

module.exports = createParkingSearchRouter;