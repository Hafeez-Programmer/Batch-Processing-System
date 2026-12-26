import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { datasetService } from '../services/datasetService';
import { batchService } from '../services/batchService';
import { adminService } from '../services/adminService';
import { formatNumber } from '../utils/formatters';

export default function NewBatchPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [datasets, setDatasets] = useState([]);
  const [selectedDataset, setSelectedDataset] = useState(null);
  const [detectedColumns, setDetectedColumns] = useState([]);
  const [chunkSize, setChunkSize] = useState(5000);
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [starting, setStarting] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [workersOnline, setWorkersOnline] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    datasetService
      .list()
      .then((data) => setDatasets(data.datasets || []))
      .catch(() => {});

    adminService
      .getWorkers()
      .then((data) => setWorkersOnline((data.workers || []).length))
      .catch(() => setWorkersOnline(null));
  }, []);

  const handleFileUpload = async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please select a valid .csv file.');
      return;
    }

    setError('');
    setSuccessMsg('');
    setUploading(true);
    setUploadPercent(0);

    try {
      const data = await datasetService.upload(file, (event) => {
        if (event.total) {
          setUploadPercent(Math.round((event.loaded * 100) / event.total));
        }
      });
      setSelectedDataset(data.dataset);
      setDetectedColumns(data.numericColumns || []);
      setDatasets((prev) => [data.dataset, ...prev]);
      setSuccessMsg(
        `Uploaded "${data.dataset.file_name}" (${formatNumber(data.dataset.total_rows)} rows).`
      );
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to upload CSV file');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) handleFileUpload(droppedFile);
  };

  const estimatedJobs =
    selectedDataset && chunkSize > 0 ? Math.ceil(selectedDataset.total_rows / chunkSize) : 0;

  const handleStartBatch = async () => {
    if (!selectedDataset || chunkSize < 1) return;
    setError('');
    setStarting(true);
    try {
      const data = await batchService.create({
        datasetId: selectedDataset.id,
        chunkSize: Number(chunkSize),
      });
      navigate(`/batches/${data.batch.id}/progress`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to start batch');
      setStarting(false);
    }
  };

  return (
    <section className="page">
      <div className="page-header">
        <h2>Start a New Batch</h2>
      </div>

      {error && <div className="alert-error">{error}</div>}
      {successMsg && <div className="alert-success">{successMsg}</div>}
      {workersOnline === 0 && (
        <div className="alert-warning">
          No workers are online right now. You can still dispatch a batch, and jobs will start as
          soon as you run <code>npm.cmd run worker</code> in <code>backend/</code>.
        </div>
      )}

      <div className="new-batch-grid">
        <div className="card">
          <h3>1. Upload CSV Dataset</h3>
          <div
            className={`upload-dropzone ${dragActive ? 'upload-dropzone--active' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden-input"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileUpload(f);
                e.target.value = '';
              }}
            />
            {uploading ? (
              <div>
                <p><strong>Uploading &amp; scanning CSV... {uploadPercent}%</strong></p>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${uploadPercent}%` }} />
                </div>
              </div>
            ) : selectedDataset ? (
              <div>
                <div className="upload-filename">{selectedDataset.file_name}</div>
                <p className="muted">
                  {formatNumber(selectedDataset.total_rows)} rows uploaded — click or drop another
                  CSV to replace
                </p>
              </div>
            ) : (
              <div>
                <p><strong>Click to choose a CSV file</strong> or drag and drop it here</p>
                <p className="muted">Sample files are available in the project&apos;s <code>docs/</code> folder.</p>
              </div>
            )}
          </div>

          {datasets.length > 0 && (
            <label className="form-field" style={{ marginTop: 16 }}>
              <span>Or select a previously uploaded dataset</span>
              <select
                value={selectedDataset?.id || ''}
                onChange={(e) => {
                  const found = datasets.find((d) => String(d.id) === e.target.value);
                  setSelectedDataset(found || null);
                  setDetectedColumns([]);
                }}
              >
                <option value="">-- Choose existing dataset --</option>
                {datasets.map((ds) => (
                  <option key={ds.id} value={ds.id}>
                    {ds.file_name} ({formatNumber(ds.total_rows)} rows)
                  </option>
                ))}
              </select>
            </label>
          )}

          {detectedColumns.length > 0 && (
            <p className="muted">
              Detected numeric columns: <strong>{detectedColumns.join(', ')}</strong>
            </p>
          )}

          <div className="form-grid" style={{ marginTop: 16 }}>
            <label className="form-field">
              <span>Chunk size (rows per job)</span>
              <input
                type="number"
                min="100"
                step="500"
                value={chunkSize}
                onChange={(e) => setChunkSize(Math.max(1, Number(e.target.value)))}
              />
            </label>

            <label className="form-field">
              <span>Computation</span>
              <input type="text" value="Column statistics (count, sum, min, max, mean)" readOnly />
            </label>
          </div>

          <button
            type="button"
            className="btn-primary"
            disabled={!selectedDataset || uploading || starting || estimatedJobs < 1}
            onClick={handleStartBatch}
          >
            {starting ? 'DISPATCHING...' : 'START BATCH'}
          </button>
        </div>

        <div className="preview-card">
          <div className="preview-card__title">Preview</div>
          <div className="preview-card__count">
            {selectedDataset ? `${formatNumber(estimatedJobs)} jobs` : '—'}
          </div>
          <div className="preview-card__subtitle">
            {selectedDataset
              ? `will be created (${formatNumber(selectedDataset.total_rows)} rows / ${formatNumber(chunkSize)} per chunk)`
              : 'Upload or select a CSV dataset to preview chunk jobs'}
          </div>
        </div>
      </div>
    </section>
  );
}
