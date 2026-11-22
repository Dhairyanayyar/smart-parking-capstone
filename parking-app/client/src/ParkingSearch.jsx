import { useState } from "react";
import "./ParkingSearch.css";

export default function ParkingSearch() {
  const [location, setLocation] = useState("");
  const [date, setDate] = useState("");
  const [submittedFilters, setSubmittedFilters] = useState(null);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleSearch(event) {
    event.preventDefault();

    const filters = { location: location.trim(), date };
    setSubmittedFilters(filters);
    setResults(null);
    loadPage(filters, 1);
  }

  async function loadPage(filters, page) {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({ page: String(page) });
      if (filters.location) {
        params.set("location", filters.location);
      }
      if (filters.date) {
        params.set("date", filters.date);
      }

      const response = await fetch(`/api/parking-spaces/search?${params}`, {
        credentials: "include"
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || data.message || "Unable to search parking spaces"
        );
      }

      setResults(data);
    } catch (err) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  }

  function clearFilters() {
    setLocation("");
    setDate("");
    setSubmittedFilters(null);
    setResults(null);
    setError("");
  }

  return (
    <section className="parking-search">
      <h2>Search Available Parking</h2>

      <form onSubmit={handleSearch}>
        <div className="search-fields">
          <label>
            Location
            <input
              type="text"
              placeholder="Enter city or location"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
            />
          </label>

          <label>
            Available Date
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
        </div>

        <div className="search-actions">
          <button type="submit" disabled={loading}>
            {loading ? "Searching..." : "Search Parking"}
          </button>
          <button type="button" onClick={clearFilters} disabled={loading}>
            Clear Filters
          </button>
        </div>
      </form>

      {error && (
        <p role="alert" className="search-error">
          {error}
        </p>
      )}

      {results && (
        <p role="status">
          {results.total === 0
            ? "No matching parking spaces found."
            : `${results.total} result(s). Page ${results.page} of ${results.totalPages}.`}
        </p>
      )}

      <div className="parking-results" aria-busy={loading}>
        {results?.parkingSpaces.map((space) => (
          <article className="parking-card" key={space.id}>
            <h3>{space.location}</h3>
            <p><strong>Address:</strong> {space.address || "Not available"}</p>
            <p>
              <strong>Date:</strong>{" "}
              {space.available_date?.slice(0, 10) || "Not specified"}
            </p>
            <p>
              <strong>Hours:</strong>{" "}
              {space.available_from || "N/A"} – {space.available_until || "N/A"}
            </p>
            <span className="available-label">Available</span>
          </article>
        ))}
      </div>

      {results && (results.totalPages > 1 || results.page > 1) && (
        <nav className="search-actions" aria-label="Parking search pages">
          <button
            type="button"
            disabled={loading || results.page <= 1}
            onClick={() => loadPage(submittedFilters, results.page - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            disabled={loading || results.page >= results.totalPages}
            onClick={() => loadPage(submittedFilters, results.page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}