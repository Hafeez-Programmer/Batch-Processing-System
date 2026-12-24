import { useState } from 'react';

export default function NewBatchPage() {
  const [chunkSize, setChunkSize] = useState(10000);
  const [file, setFile] = useState(null);

  return (
    <section className="page">
      <div className="page-header">
        <h2>Start a New Batch</h2>
      </div>

      <div className="card">
        <div className="form-grid">
          <label className="form-field">
            <span>CSV Dataset</span>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>

          <label className="form-field">
            <span>Chunk size (rows)</span>
            <input
              type="number"
              min="100"
              step="100"
              value={chunkSize}
              onChange={(e) => setChunkSize(Number(e.target.value))}
            />
          </label>
        </div>

        <p className="muted">
          {file ? `Selected file: ${file.name}` : 'Upload a CSV file with numeric columns to preview chunk jobs.'}
        </p>

        <button type="button" className="btn-primary" disabled={!file}>
          START BATCH
        </button>
      </div>
    </section>
  );
}
