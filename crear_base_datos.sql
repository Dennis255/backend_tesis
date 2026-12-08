-- Base de datos del Sistema de Alertas Tempranas (backend_tesis)
-- Reconstruida a partir de las consultas del código. Ejecutar una sola vez en la base nueva.

CREATE TABLE IF NOT EXISTS usuarios (
  id        SERIAL PRIMARY KEY,
  nombre    VARCHAR(100) NOT NULL,
  email     VARCHAR(150) NOT NULL UNIQUE,
  password  TEXT NOT NULL,
  role      VARCHAR(20) NOT NULL DEFAULT 'usuario'   -- admin, autoridad, usuario, invitado
);

CREATE TABLE IF NOT EXISTS alertas (
  id                 SERIAL PRIMARY KEY,
  tipo               VARCHAR(50),
  nivel              VARCHAR(20),
  ubicacion          VARCHAR(100),
  descripcion        TEXT,
  fecha              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  temperatura        DOUBLE PRECISION,
  humedad            DOUBLE PRECISION,
  precipitacion      DOUBLE PRECISION,
  viento             DOUBLE PRECISION,
  vista_por_usuario  BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS monitoreo_log (
  id             SERIAL PRIMARY KEY,
  ubicacion      VARCHAR(100),
  descripcion    TEXT,
  fecha          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  temperatura    DOUBLE PRECISION,
  humedad        DOUBLE PRECISION,
  precipitacion  DOUBLE PRECISION,
  viento         DOUBLE PRECISION,
  fuente         VARCHAR(30)
);

CREATE TABLE IF NOT EXISTS umbrales_alerta (
  id                SERIAL PRIMARY KEY,
  tipo_dato         VARCHAR(30) NOT NULL,   -- temperatura, humedad, precipitacion, viento
  tipo_alerta       VARCHAR(50) NOT NULL,
  minimo            DOUBLE PRECISION NOT NULL,
  maximo            DOUBLE PRECISION NOT NULL,
  nivel             VARCHAR(20) NOT NULL,
  prioridad         INTEGER NOT NULL DEFAULT 1,
  fecha_creado      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fecha_modificado  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS umbrales_alerta_historial (
  id                SERIAL PRIMARY KEY,
  umbral_id         INTEGER REFERENCES umbrales_alerta(id) ON DELETE CASCADE,
  tipo_dato         VARCHAR(30),
  tipo_alerta       VARCHAR(50),
  minimo            DOUBLE PRECISION,
  maximo            DOUBLE PRECISION,
  nivel             VARCHAR(20),
  prioridad         INTEGER,
  fecha_creado      TIMESTAMPTZ,
  fecha_modificado  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_alertas_fecha ON alertas (fecha DESC);
CREATE INDEX IF NOT EXISTS idx_monitoreo_fecha ON monitoreo_log (fecha DESC);

-- Umbrales iniciales (los mismos criterios que usa el código para los datos manuales).
-- Puedes cambiarlos después desde la pantalla de umbrales de la app.
INSERT INTO umbrales_alerta (tipo_dato, tipo_alerta, minimo, maximo, nivel, prioridad)
SELECT * FROM (VALUES
  ('temperatura',   'Helada',          -50::float8, -0.01::float8, 'alto',  1),
  ('temperatura',   'Helada',            0,   2.99, 'medio', 2),
  ('precipitacion', 'Inundación',    40.01,   1000, 'alto',  3),
  ('precipitacion', 'Inundación',    20.01,     40, 'medio', 4),
  ('viento',        'Vientos fuertes', 60.01,  500, 'alto',  5),
  ('viento',        'Vientos fuertes',    40,   60, 'medio', 6),
  ('humedad',       'Sequía',             0, 24.99, 'alto',  7)
) AS v(tipo_dato, tipo_alerta, minimo, maximo, nivel, prioridad)
WHERE NOT EXISTS (SELECT 1 FROM umbrales_alerta);

-- DESPUÉS de registrarte en la app, conviértete en administrador
-- (cambia el correo por el tuyo y ejecuta solo esta línea):
-- UPDATE usuarios SET role = 'admin' WHERE email = 'tu_correo@ejemplo.com';

-- Datos de DEMOSTRACIÓN para el historial de monitoreo (solo se cargan una vez).
-- Simulan 60 días de lecturas cada 2 horas en Achupallas, con las tres fuentes:
-- 'api' (OpenWeather), 'meteostat' (respaldo) y 'manual'.
SELECT setseed(0.42);
INSERT INTO monitoreo_log (ubicacion, descripcion, fecha, temperatura, humedad, precipitacion, viento, fuente)
SELECT '-2.4031,-78.7964',
       CASE WHEN temp < 3 THEN '⚠️ Alerta automática por helada (dato de demostración)'
            ELSE '🌤️ Condiciones normales, sin alerta (dato de demostración)' END,
       ts, temp, hum, prec, vien,
       CASE WHEN EXTRACT(HOUR FROM ts AT TIME ZONE 'America/Guayaquil') = 12 AND EXTRACT(DOW FROM ts) IN (1, 4) THEN 'manual'
            WHEN EXTRACT(DOY FROM ts)::int % 9 IN (2, 3) THEN 'meteostat'
            ELSE 'api' END
FROM (
  SELECT ts,
         ROUND((10.5 + 6.5 * SIN(2 * PI() * (EXTRACT(HOUR FROM ts AT TIME ZONE 'America/Guayaquil') - 9) / 24)
                + (random() * 4 - 2))::numeric, 1)::float8 AS temp,
         ROUND((75 - 15 * SIN(2 * PI() * (EXTRACT(HOUR FROM ts AT TIME ZONE 'America/Guayaquil') - 9) / 24)
                + random() * 10)::numeric)::float8 AS hum,
         CASE WHEN random() < 0.12 THEN ROUND((random() * 6)::numeric, 1)::float8 ELSE 0 END AS prec,
         ROUND((8 + random() * 14)::numeric, 1)::float8 AS vien
  FROM generate_series(date_trunc('hour', NOW()) - INTERVAL '60 days', date_trunc('hour', NOW()) - INTERVAL '2 hours', INTERVAL '2 hours') AS ts
) d
WHERE NOT EXISTS (SELECT 1 FROM monitoreo_log WHERE descripcion LIKE '%(dato de demostración)%');
