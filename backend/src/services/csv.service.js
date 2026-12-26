const fs = require('fs');
const { parse } = require('csv-parse');

/**
 * Streams a CSV file to count total data rows and detect header / numeric columns
 * without loading the entire file into memory.
 */
function inspectCsvFile(filePath) {
  return new Promise((resolve, reject) => {
    let headers = [];
    let totalRows = 0;
    const numericFlags = {};
    const sampleLimit = 50;

    const parser = fs.createReadStream(filePath).pipe(
      parse({
        columns: true,
        skip_empty_lines: true,
        trim: true,
      })
    );

    parser.on('data', (record) => {
      if (totalRows === 0) {
        headers = Object.keys(record);
        for (const col of headers) {
          numericFlags[col] = { valid: 0, nonEmpty: 0 };
        }
      }

      if (totalRows < sampleLimit) {
        for (const col of headers) {
          const raw = record[col];
          if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
            numericFlags[col].nonEmpty += 1;
            const num = Number(raw);
            if (!Number.isNaN(num) && Number.isFinite(num)) {
              numericFlags[col].valid += 1;
            }
          }
        }
      }

      totalRows += 1;
    });

    parser.on('error', (err) => reject(err));
    parser.on('end', () => {
      const numericColumns = headers.filter(
        (col) => numericFlags[col].nonEmpty > 0 && numericFlags[col].valid === numericFlags[col].nonEmpty
      );
      resolve({
        headers,
        numericColumns,
        totalRows,
      });
    });
  });
}

/**
 * Streams a CSV file and computes count, sum, min, max for every numeric column
 * strictly for rows in [startRow, endRow] (0-indexed data rows).
 */
function computeChunkStats(filePath, startRow, endRow) {
  return new Promise((resolve, reject) => {
    let rowIndex = 0;
    let rowsProcessed = 0;
    const stats = {};
    let headers = null;
    let settled = false;

    const readStream = fs.createReadStream(filePath);
    const parser = parse({
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    function finish() {
      if (settled) return;
      settled = true;
      resolve({
        rowsProcessed,
        columns: stats,
      });
    }

    readStream.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });

    parser.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });

    parser.on('data', (record) => {
      if (!headers) {
        headers = Object.keys(record);
      }

      if (rowIndex >= startRow && rowIndex <= endRow) {
        rowsProcessed += 1;
        for (const col of headers) {
          const raw = record[col];
          if (raw === undefined || raw === null || String(raw).trim() === '') continue;
          const val = Number(raw);
          if (Number.isNaN(val) || !Number.isFinite(val)) continue;

          if (!stats[col]) {
            stats[col] = { count: 0, sum: 0, min: val, max: val };
          }
          const entry = stats[col];
          entry.count += 1;
          entry.sum += val;
          if (val < entry.min) entry.min = val;
          if (val > entry.max) entry.max = val;
        }
      }

      rowIndex += 1;
      if (rowIndex > endRow) {
        readStream.unpipe(parser);
        readStream.destroy();
        parser.end();
        finish();
      }
    });

    parser.on('end', finish);
    readStream.pipe(parser);
  });
}

module.exports = {
  inspectCsvFile,
  computeChunkStats,
};
