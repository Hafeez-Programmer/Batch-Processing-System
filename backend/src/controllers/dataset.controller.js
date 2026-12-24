// Dataset controller (Phase 04: CSV upload & listing)

async function uploadDataset(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'CSV file is required' });
    }
    // TODO (Phase 04): Count rows via stream and save metadata to MySQL datasets table
    return res.status(201).json({
      message: 'Dataset uploaded (stub)',
      file: {
        originalName: req.file.originalname,
        filename: req.file.filename,
        size: req.file.size,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function listDatasets(_req, res, next) {
  try {
    // TODO (Phase 04): Query datasets table (own for operator, all for admin)
    return res.json({ datasets: [] });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  uploadDataset,
  listDatasets,
};
