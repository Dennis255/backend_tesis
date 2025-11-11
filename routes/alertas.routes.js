const express = require('express');
const router = express.Router();
const pool = require('../db');
const { DateTime } = require('luxon'); // ✅ Importar Luxon para manejar zona horaria

// 👉 POST: Crear alerta
router.post('/', async (req, res) => {
  let {
    tipo,
    nivel,
    ubicacion,
    descripcion,
    fecha,
    temperatura,
    humedad,
    precipitacion,
    viento
  } = req.body;

  // ✅ Si no se proporciona fecha, usar hora local de Ecuador
  if (!fecha) {
    fecha = DateTime.now().setZone('America/Guayaquil').toISO(); // formato ISO compatible con PostgreSQL
  }

  try {
    const result = await pool.query(
      `INSERT INTO alertas (tipo, nivel, ubicacion, descripcion, fecha, temperatura, humedad, precipitacion, viento)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [tipo, nivel, ubicacion, descripcion, fecha, temperatura, humedad, precipitacion, viento]
    );
    res.status(201).json({ message: 'Alerta creada', alerta: result.rows[0] });
  } catch (err) {
    console.error('Error al crear alerta:', err.message);
    res.status(500).json({ message: 'Error en el servidor' });
  }
});

// 👉 GET: Listar todas las alertas
router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM alertas ORDER BY fecha DESC');
    res.json(result.rows);
  } catch (err) {
    console.error('Error al obtener alertas:', err.message);
    res.status(500).json({ message: 'Error en el servidor' });
  }
});

// 👉 GET con filtro por tipo o ubicación o nivel
router.get('/buscar', async (req, res) => {
  const { tipo, ubicacion, nivel } = req.query;

  try {
    let query = 'SELECT * FROM alertas WHERE 1=1';
    const params = [];

    if (tipo) {
      params.push(tipo);
      query += ` AND tipo = $${params.length}`;
    }

    if (ubicacion) {
      params.push(ubicacion);
      query += ` AND ubicacion = $${params.length}`;
    }

    if (nivel) {
      params.push(nivel);
      query += ` AND nivel = $${params.length}`;
    }

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Error al filtrar alertas:', err.message);
    res.status(500).json({ message: 'Error en el servidor' });
  }
});

// 👉 GET: Verificar si hay alerta nueva en últimos 5 minutos
router.get('/alertas/nueva', async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM alertas WHERE fecha > NOW() - INTERVAL '5 minutes' ORDER BY fecha DESC LIMIT 1"
    );
    if (result.rows.length > 0) {
      res.json({
        hayNueva: true,
        descripcion: result.rows[0].descripcion || 'Nueva alerta generada'
      });
    } else {
      res.json({ hayNueva: false });
    }
  } catch (error) {
    console.error('Error al consultar alertas nuevas', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// 📊 Evolución de alertas por tipo y periodo
router.get('/evolucion', async (req, res) => {
  const { periodo = 'diario' } = req.query;
  let dateTrunc;

  switch (periodo) {
    case 'mensual':
      dateTrunc = "to_char(fecha, 'YYYY-MM')";
      break;
    case 'semanal':
      dateTrunc = "to_char(date_trunc('week', fecha), 'YYYY-MM-DD')";
      break;
    case 'diario':
    default:
      dateTrunc = "to_char(fecha, 'YYYY-MM-DD')";
  }

  try {
    const result = await pool.query(`
      SELECT ${dateTrunc} as periodo, tipo, COUNT(*) as cantidad
      FROM alertas
      GROUP BY periodo, tipo
      ORDER BY periodo ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('❌ Error en evolución de alertas:', err.message);
    res.status(500).json({ message: 'Error en el servidor' });
  }
});

// ✅ PUT: Marcar alerta como vista por el usuario
router.put('/:id/vista', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      'UPDATE alertas SET vista_por_usuario = TRUE WHERE id = $1 RETURNING *',
      [id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Alerta no encontrada' });
    }
    res.json({ message: 'Alerta marcada como vista', alerta: result.rows[0] });
  } catch (err) {
    console.error('Error al marcar alerta como vista:', err.message);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

// 🌤️ GET: Datos climáticos por ciudad usando OpenWeatherMap
const axios = require('axios');

// Coordenadas por ciudad
const coordenadas = {
  Achupallas: { lat: -2.4031, lon: -78.7964 },
  Cebadas: { lat: -2.1951, lon: -78.7750 },
  Palmira: { lat: -2.2113, lon: -78.7095 },
  Riobamba: { lat: -1.6636, lon: -78.6546 },
};

router.get('/openweather', async (req, res) => {
  const ciudad = req.query.ciudad || 'Achupallas';
  const coords = coordenadas[ciudad];

  if (!coords) {
    return res.status(400).json({ error: 'Ciudad no válida' });
  }

  const apiKey = process.env.WEATHER_API_KEY; // Asegúrate de tener esta variable en tu .env
  const url = `https://api.openweathermap.org/data/2.5/weather?lat=${coords.lat}&lon=${coords.lon}&units=metric&lang=es&appid=${apiKey}`;

  try {
    const response = await axios.get(url);
    const data = response.data;

    const resultado = {
      ciudad,
      temperatura: data.main.temp,
      humedad: data.main.humidity,
      precipitacion: data.rain ? data.rain['1h'] || 0 : 0,
      viento: data.wind.speed,
    };

    res.json(resultado);
  } catch (error) {
    console.error('Error al obtener datos del clima:', error.message);
    res.status(500).json({ error: 'No se pudo obtener el clima' });
  }
});
// ✅ Ruta adicional para obtener alertas completas (con formato para tabla)
router.get('/completas', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, tipo, nivel, ubicacion, fecha, temperatura, humedad, precipitacion, viento
      FROM alertas
      ORDER BY fecha DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('❌ Error al obtener alertas completas:', error.message);
    res.status(500).json({ error: 'Error al obtener alertas completas' });
  }
});


module.exports = router;
