const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_DATABASE,
  password: String(process.env.DB_PASSWORD),
  port: Number(process.env.DB_PORT),
  // Activa SSL con DB_SSL=true (necesario para Neon, Supabase o la URL externa de Render)
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

// Crea las tablas si no existen, antes de cualquier otra consulta
const queryOriginal = pool.query.bind(pool);
const listo = (async () => {
  try {
    const sql = fs.readFileSync(path.join(__dirname, 'crear_base_datos.sql'), 'utf8');
    await queryOriginal(sql);
    console.log("✅ Conexión exitosa a PostgreSQL (tablas verificadas)");
  } catch (err) {
    console.error("❌ Error en conexión DB:", err);
  }
})();

pool.query = async (...args) => {
  await listo;
  return queryOriginal(...args);
};

module.exports = pool;
