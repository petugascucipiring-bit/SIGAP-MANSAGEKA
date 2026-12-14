'use strict';

const { createPreviewAdapter, computeWeightedFinalGrade } = require('./previewAdapter');
const { createMysqlAdapter } = require('./mysqlAdapter');

let activeAdapter = null;

async function getDb() {
  if (activeAdapter) return activeAdapter;

  const hasMysqlEnv = Boolean(
    process.env.DB_HOST && process.env.DB_USER && process.env.DB_NAME
  );

  if (hasMysqlEnv) {
    const mysqlAdapter = createMysqlAdapter();
    await mysqlAdapter.init();
    activeAdapter = mysqlAdapter;
    return activeAdapter;
  }

  const previewAdapter = createPreviewAdapter();
  await previewAdapter.init();
  activeAdapter = previewAdapter;
  return activeAdapter;
}

module.exports = {
  getDb,
  computeWeightedFinalGrade,
};
