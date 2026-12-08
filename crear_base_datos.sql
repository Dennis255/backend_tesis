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
