import { useState } from "react";
import "./ParkingSearch.css";

export default function ParkingSearch({ onSelect }) {
  const [location, setLocation] = useState("");
  const [date, setDate] = useState("");
  const [submittedFilters, setSubmittedFilters] = useState(null);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadResults(filters, page) {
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
        throw new Error(data.error || data.message || "Unable to search parking spaces.");
      }

      setResults(data);
    } catch (error) {
      setResults(null);
      setError(error.message || "Unable to search parking spaces.");
    } finally {
      setLoading(false);
    }
  }

  function handleSearch(event) {
    event.preventDefault();
    const filters = { location: location.trim(), date };
    setSubmittedFilters(filters);
    setResults(null);
    loadResults(filters, 1);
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
            Date
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
        </div>

        <button type="submit" disabled={loading}>
          {loading ? "Searching..." : "Search Parking"}
        </button>
        <button type="button" onClick={clearFilters} disabled={loading}>
          Clear
        </button>
      </form>

      {error && <p role="alert" className="search-error">{error}</p>}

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
            <p><strong>Date:</strong> {space.available_date?.slice(0, 10)}</p>
            <p>
              <strong>Hours:</strong>{" "}
              {space.available_from?.slice(0, 5)} – {space.available_until?.slice(0, 5)}
            </p>
            {onSelect && (
              <button type="button" onClick={() => onSelect(space.id)}>
                Choose times
              </button>
            )}
          </article>
        ))}
      </div>

      {results?.totalPages > 1 && (
        <div className="pagination">
          <button
            type="button"
            disabled={loading || results.page <= 1}
            onClick={() => loadResults(submittedFilters, results.page - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            disabled={loading || results.page >= results.totalPages}
            onClick={() => loadResults(submittedFilters, results.page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}