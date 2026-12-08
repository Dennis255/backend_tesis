const cron = require('node-cron');
const axios = require('axios');
const pool = require('./db');
const { decidirAlerta } = require('./escalamiento');
const fs = require('fs');
const { DateTime } = require('luxon'); // ✅ Luxon para manejar zona horaria

const STATE_FILE = './fuente_actual.json';
const LAT = -2.4031;
const LON = -78.7964;

// ⏱️ Ejecutar al iniciar
ejecutarMonitoreoAutomatico();

// 🔁 Ejecutar cada 15 minutos
cron.schedule('*/15 * * * *', ejecutarMonitoreoAutomatico);

console.log('📡 Cron de alertas cargado correctamente');
// ✅ Función que evalúa los umbrales desde la base de datos
async function evaluarUmbrales(datos) {
  const umbrales = await pool.query('SELECT * FROM umbrales_alerta ORDER BY prioridad ASC');
  const { temperatura, humedad, precipitacion, viento } = datos;

  for (const u of umbrales.rows) {
    const valor = datos[u.tipo_dato];
    if (valor >= u.minimo && valor <= u.maximo) {
      return {
        tipo: u.tipo_alerta,
        nivel: u.nivel
      };
    }
  }

  return null;
}

// Ejecutar cada 15 minutos
async function ejecutarMonitoreoAutomatico() {
  console.log('⏱️ Ejecutando monitoreo automático...');
  
  let estado = { fuente: 'openweather', validos_openweather: 0 };
  try {
    const data = fs.readFileSync(STATE_FILE, 'utf8');
    estado = JSON.parse(data);
  } catch (e) {
    console.warn('⚠️ No se pudo leer fuente_actual.json, se usará OpenWeather por defecto.');
  }

  let fuenteUsada = estado.fuente;
  let datos = null;
  let openweatherValido = false;

  try {
    const response = await axios.get(`https://api.openweathermap.org/data/2.5/weather?lat=${LAT}&lon=${LON}&units=metric&appid=fcbd3d67b7b75489486709e579a99d03`);
    const data = response.data;

    datos = {
      temperatura: parseFloat(data.main.temp),
      humedad: parseFloat(data.main.humidity),
      precipitacion: parseFloat((data.rain && data.rain['1h']) || 0),
      viento: parseFloat(data.wind.speed * 3.6),
    };

    openweatherValido = !isNaN(datos.temperatura) && !isNaN(datos.humedad);

    if (estado.fuente === 'meteostat' && openweatherValido) {
      estado.validos_openweather += 1;
      console.log(`🔁 OpenWeather válido (${estado.validos_openweather}/2)`);

      if (estado.validos_openweather >= 2) {
        estado.fuente = 'openweather';
        estado.validos_openweather = 0;
        console.log('✅ Restaurando OpenWeather como fuente principal.');
      }
    } else if (estado.fuente === 'openweather') {
      estado.validos_openweather = 0;
    }

    fuenteUsada = 'api';

  } catch (error) {
    console.warn('⚠️ OpenWeather falló, intentando con Meteostat...');
    estado.validos_openweather = 0;

    try {
      const resp = await axios.get(`https://meteostat.p.rapidapi.com/point/current?lat=${LAT}&lon=${LON}`, {
        headers: {
          'x-rapidapi-key': '81f6c28385msh39438eb0a62f934p1fa558jsn213357283bda',
          'x-rapidapi-host': 'meteostat.p.rapidapi.com',
        }
      });

      const m = resp.data.data;
      datos = {
        temperatura: parseFloat(m.temperature),
        humedad: parseFloat(m.humidity),
        precipitacion: parseFloat(m.precipitation || 0),
        viento: parseFloat(m.wind_speed || 0),
      };

      estado.fuente = 'meteostat';
      fuenteUsada = 'meteostat';
      console.log('✅ Datos obtenidos desde Meteostat');

    } catch (err2) {
      console.error('❌ Ambas fuentes fallaron.');
      return;
    }
  }

  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(estado, null, 2));
  } catch (e) {
    console.warn('❌ No se pudo guardar fuente_actual.json');
  }

  const { temperatura, humedad, precipitacion, viento } = datos;
  if (
    isNaN(temperatura) || isNaN(humedad) || isNaN(precipitacion) || isNaN(viento)
  ) {
    console.warn('❌ Datos inválidos, no se registra.');
    return;
  }

  const fecha = DateTime.now().setZone('America/Guayaquil').toISO();
  const ubicacion = `${LAT},${LON}`;
  const resultado = await evaluarUmbrales(datos);

  let tipo = resultado?.tipo ?? null;
  let nivel = resultado?.nivel ?? 'bajo';

  const descripcion = tipo
    ? `⚠️ Alerta automática por ${tipo.toLowerCase()}`
    : '🌤️ Condiciones normales, sin alerta.';

  await pool.query(`
    INSERT INTO monitoreo_log (ubicacion, descripcion, fecha, temperatura, humedad, precipitacion, viento, fuente)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
  `, [ubicacion, descripcion, fecha, temperatura, humedad, precipitacion, viento, fuenteUsada]);

  if (tipo) {
    try {
      // 🔁 No repetir la misma alerta; solo avisar de nuevo si la situación EMPEORA de nivel
      const decision = await decidirAlerta(pool, { tipo, nivel, ubicacion });
      if (!decision.emitir) {
        console.log(`🔁 ${tipo} sigue en nivel ${nivel} (ya avisado como ${decision.nivelAnterior}), no se repite la alerta.`);
      } else {
        const textoAlerta = decision.escalada
          ? `🚨 ALERTA ESCALADA: la ${tipo.toLowerCase()} empeoró de nivel ${decision.nivelAnterior} a ${nivel}. Tomar medidas adicionales de inmediato.`
          : descripcion;
        await pool.query(`
          INSERT INTO alertas (tipo, nivel, ubicacion, descripcion, fecha, temperatura, humedad, precipitacion, viento)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `, [tipo, nivel, ubicacion, textoAlerta, fecha, temperatura, humedad, precipitacion, viento]);

        console.log(decision.escalada ? `🚨 Alerta ESCALADA por ${tipo} (${decision.nivelAnterior} → ${nivel})` : `📢 Alerta creada por ${tipo}`);
      }
    } catch (e) {
      console.error('❌ Error al insertar alerta automática:', e.message);
    }
  }

  console.log(`💾 Registro guardado (${fuenteUsada}) - ${tipo || 'sin alerta'}`);

  try {
    const pendientes = await pool.query(`
      SELECT * FROM monitoreo_log
      WHERE fuente = 'manual' AND descripcion IS NULL
      ORDER BY fecha DESC
      LIMIT 10
    `);

    for (const registro of pendientes.rows) {
      const { id, ubicacion, temperatura, humedad, precipitacion, viento, fecha } = registro;

      let tipo = null;
      let nivel = 'bajo';

      if (temperatura < 3) {
        tipo = 'Helada';
        nivel = temperatura < 0 ? 'alto' : 'medio';
      } else if (humedad < 25 && precipitacion < 1) {
        tipo = 'Sequía';
        nivel = 'alto';
      } else if (precipitacion > 20) {
        tipo = 'Inundación';
        nivel = precipitacion > 40 ? 'alto' : 'medio';
      } else if (viento >= 40) {
        tipo = 'Vientos fuertes';
        nivel = viento > 60 ? 'alto' : 'medio';
      }

      if (tipo) {
        const descripcion = `⚠️ Alerta automática por ${tipo.toLowerCase()} (manual)`;

        await pool.query(`
          UPDATE monitoreo_log SET descripcion = $1 WHERE id = $2
        `, [descripcion, id]);

        await pool.query(`
          INSERT INTO alertas (tipo, nivel, ubicacion, descripcion, fecha, temperatura, humedad, precipitacion, viento)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `, [tipo, nivel, ubicacion, descripcion, fecha, temperatura, humedad, precipitacion, viento]);

        console.log(`📢 Alerta generada desde dato manual por ${tipo}`);
      }
    }
  } catch (e) {
    console.error('❌ Error al procesar datos manuales:', e.message);
  }
}

