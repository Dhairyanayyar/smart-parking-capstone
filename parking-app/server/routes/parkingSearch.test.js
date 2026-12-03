const express = require("express");
const request = require("supertest");
const createParkingSearchRouter = require("./parkingSearch");

describe("Parking Search", () => {
  let app;
  let pool;

  beforeEach(() => {
    pool = {
      query: jest.fn().mockResolvedValue({
        rows: [{
          id: 3,
          total: "1",
          location: "Hamilton Downtown",
          address: "23 Main Street, Hamilton",
          is_available: true,
          available_date: "2099-10-30",
          available_from: "09:00:00",
          available_until: "17:00:00"
        }]
      })
    };

    app = express();
    app.use("/api/parking-spaces", createParkingSearchRouter(pool));
  });

  test("returns available parking spaces on page 1 by default", async () => {
    const res = await request(app).get("/api/parking-spaces/search");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      count: 1,
      page: 1,
      total: 1,
      totalPages: 1
    });
    expect(res.body.parkingSpaces[0]).toHaveProperty("id", 3);
    expect(pool.query).toHaveBeenCalledWith(expect.any(String), [10, 0]);
  });

  test("filters by location", async () => {
    const res = await request(app)
      .get("/api/parking-spaces/search?location=Hamilton");

    expect(res.status).toBe(200);
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("location ILIKE $1"),
      ["%Hamilton%", 10, 0]
    );
  });

  test("binds the location filter as a SQL parameter", async () => {
    const location = "O'Connor Municipal Garage";

    const res = await request(app)
      .get("/api/parking-spaces/search")
      .query({ location });

    expect(res.status).toBe(200);
    expect(pool.query).toHaveBeenCalledTimes(1);

    const [statement, values] = pool.query.mock.calls[0];
    expect(statement).toContain("location ILIKE $1");
    expect(statement).not.toContain(location);
    expect(values).toEqual([`%${location}%`, 10, 0]);
  });

  test("filters by date", async () => {
    const res = await request(app)
      .get("/api/parking-spaces/search?date=2099-10-30");

    expect(res.status).toBe(200);
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("available_date = $1::date"),
      ["2099-10-30", 10, 0]
    );
  });

  test("combines location and date filters", async () => {
    const res = await request(app)
      .get("/api/parking-spaces/search")
      .query({ location: "Hamilton", date: "2099-10-30" });

    expect(res.status).toBe(200);
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("location ILIKE $1 AND available_date = $2::date"),
      ["%Hamilton%", "2099-10-30", 10, 0]
    );
  });

  test("rejects invalid date", async () => {
    const res = await request(app)
      .get("/api/parking-spaces/search?date=2026-99-99");

    expect(res.status).toBe(400);
    expect(pool.query).not.toHaveBeenCalled();
  });

  test("returns empty search results", async () => {
    pool.query.mockResolvedValue({ rows: [{ id: null, total: "0" }] });

    const res = await request(app).get("/api/parking-spaces/search");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      count: 0,
      parkingSpaces: [],
      page: 1,
      total: 0,
      totalPages: 0
    });
  });

  test("returns page 2 with the total number of matches", async () => {
    pool.query.mockResolvedValue({ rows: [{ id: 11, total: "11" }] });

    const res = await request(app)
      .get("/api/parking-spaces/search?page=2");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      count: 1,
      parkingSpaces: [{ id: 11 }],
      page: 2,
      total: 11,
      totalPages: 2
    });
    expect(pool.query).toHaveBeenCalledWith(expect.any(String), [10, 10]);
  });

  test("rejects page zero", async () => {
    const res = await request(app)
      .get("/api/parking-spaces/search?page=0");

    expect(res.status).toBe(400);
    expect(pool.query).not.toHaveBeenCalled();
  });

  test("handles database failure", async () => {
    pool.query.mockRejectedValue(new Error("Database unavailable"));

    const spy = jest.spyOn(console, "error").mockImplementation(() => {});

    try {
      const res = await request(app).get("/api/parking-spaces/search");

      expect(res.status).toBe(500);
      expect(res.body.error).toBe("Unable to search parking spaces");
    } finally {
      spy.mockRestore();
    }
  });
});