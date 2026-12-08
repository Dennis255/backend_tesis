// 🔮 Pronóstico de heladas (alerta TEMPRANA)
// Revisa el pronóstico de OpenWeather (próximas 48 h, cada 3 h) para las 4 localidades
// y crea una alerta si se espera una temperatura mínima menor o igual al umbral.
const cron = require('node-cron');
const axios = require('axios');
const pool = require('./db');
const { decidirAlerta } = require('./escalamiento');

const API_KEY = process.env.WEATHER_API_KEY || 'fcbd3d67b7b75489486709e579a99d03';
const HORAS_A_FUTURO = 48;     // cuánto hacia adelante se mira el pronóstico
const UMBRAL_HELADA = 3;       // °C: a esta temperatura del aire ya puede helar a ras del suelo

const LOCALIDADES = {
  Achupallas: { lat: -2.4031, lon: -78.7964 },
  Cebadas: { lat: -2.1951, lon: -78.7750 },
  Palmira: { lat: -2.2113, lon: -78.7095 },
  Riobamba: { lat: -1.6636, lon: -78.6546 },
};

const fmt = new Intl.DateTimeFormat('es-EC', {
  timeZone: 'America/Guayaquil', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
});

// Devuelve el punto más frío del pronóstico de una localidad
async function minimaPronosticada(nombre) {
  const { lat, lon } = LOCALIDADES[nombre];
  const url = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&lang=es&appid=${API_KEY}`;
  const { data } = await axios.get(url, { timeout: 15000 });
  const limite = Date.now() + HORAS_A_FUTURO * 3600 * 1000;
  const puntos = data.list.filter(p => p.dt * 1000 <= limite);
  if (puntos.length === 0) return null;
  const masFrio = puntos.reduce((a, b) => (b.main.temp_min < a.main.temp_min ? b : a));
  return {
    nombre,
    ubicacion: `${lat},${lon}`,
    temperatura: Number(masFrio.main.temp_min.toFixed(1)),
    humedad: masFrio.main.humidity,
    precipitacion: (masFrio.rain && masFrio.rain['3h']) || 0,
    viento: Number((masFrio.wind.speed * 3.6).toFixed(1)), // m/s → km/h
    cuando: new Date(masFrio.dt * 1000),
  };
}

async function revisarPronosticoHeladas() {
  console.log('🔮 Revisando pronóstico de heladas...');
  const resultados = [];
  for (const nombre of Object.keys(LOCALIDADES)) {
    try {
      const p = await minimaPronosticada(nombre);
      if (!p) continue;
      resultados.push({ localidad: nombre, minima: p.temperatura, hora: p.cuando });

      if (p.temperatura > UMBRAL_HELADA) continue;

      // 🔁 No repetir el pronóstico; solo avisar otra vez si ahora se espera una helada PEOR
      const nivel = p.temperatura <= 0 ? 'alto' : 'medio';
      const decision = await decidirAlerta(pool, { tipo: 'Helada', nivel, ubicacion: p.ubicacion, pronostico: true });
      if (!decision.emitir) continue;

      const descripcion = decision.escalada
        ? `🔮 Pronóstico ESCALADO: la helada en ${p.nombre} será más fuerte de lo previsto, el ${fmt.format(p.cuando)} ` +
          `(mínima esperada ${p.temperatura} °C, nivel ${decision.nivelAnterior} → ${nivel}). Reforzar la protección de cultivos y animales.`
        : `🔮 Pronóstico: posible helada en ${p.nombre} el ${fmt.format(p.cuando)} ` +
          `(mínima esperada ${p.temperatura} °C). Proteger cultivos y animales.`;

      await pool.query(
        `INSERT INTO alertas (tipo, nivel, ubicacion, descripcion, fecha, temperatura, humedad, precipitacion, viento)
         VALUES ('Helada', $1, $2, $3, NOW(), $4, $5, $6, $7)`,
        [nivel, p.ubicacion, descripcion, p.temperatura, p.humedad, p.precipitacion, p.viento]
      );
      console.log(`📢 ${descripcion}`);
    } catch (e) {
      console.error(`❌ Error en pronóstico de ${nombre}:`, e.message);
    }
  }
  return resultados;
}

// Al iniciar y luego cada 3 horas (OpenWeather actualiza el pronóstico cada 3 h)
revisarPronosticoHeladas();
cron.schedule('5 */3 * * *', revisarPronosticoHeladas);
console.log('🔮 Pronóstico de heladas cargado correctamente');

module.exports = { revisarPronosticoHeladas, UMBRAL_HELADA, HORAS_A_FUTURO };
