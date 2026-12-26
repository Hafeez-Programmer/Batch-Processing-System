const fs = require('fs');
const { getStore } = require('../repositories/store');
const { inspectCsvFile } = require('../services/csv.service');

async function uploadDataset(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'CSV file is required' });
    }

    const { headers, numericColumns, totalRows } = await inspectCsvFile(req.file.path);

    if (totalRows === 0) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({ error: 'Uploaded CSV file contains no data rows' });
    }

    const store = getStore();
    const dataset = await store.createDataset({
      userId: req.session.user.id,
      fileName: req.file.originalname,
      filePath: req.file.path,
      totalRows,
    });

    return res.status(201).json({
      dataset,
      headers,
      numericColumns,
    });
  } catch (err) {
    if (req.file?.path) {
      fs.unlink(req.file.path, () => {});
    }
    return next(err);
  }
}

async function listDatasets(req, res, next) {
  try {
    const store = getStore();
    const isAdmin = req.session.user.role === 'admin';
    const datasets = await store.listDatasets({
      userId: req.session.user.id,
      isAdmin,
    });
    return res.json({ datasets });
  } catch (err) {
    return next(err);
  }
}

async function deleteDataset(req, res, next) {
  try {
    const store = getStore();
    const dataset = await store.findDatasetById(Number(req.params.id));
    if (!dataset) {
      return res.status(404).json({ error: 'Dataset not found' });
    }
    const isAdmin = req.session.user.role === 'admin';
    if (!isAdmin && dataset.user_id !== req.session.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await store.deleteDataset(dataset.id);
    if (dataset.file_path && fs.existsSync(dataset.file_path)) {
      fs.unlink(dataset.file_path, () => {});
    }
    return res.json({ message: 'Dataset deleted' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  uploadDataset,
  listDatasets,
  deleteDataset,
};
