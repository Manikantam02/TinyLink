import pkg from 'pg';
const { Pool } = pkg;

const opts = {
  connectionString: process.env.DATABASE_URL,
};

if (process.env.DATABASE_SSL === 'true') {
  opts.ssl = { rejectUnauthorized: false };
}

const pool = new Pool(opts);

export default {
  query: (text, params) => pool.query(text, params),
  pool
};
