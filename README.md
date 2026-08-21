# Control DP

Aplicación móvil para registrar diálisis peritoneal manual y automática con Expo / React Native y SQLite local.

## Interfaz

La aplicación prioriza un uso diario simple:

- **Inicio:** acceso directo a diálisis automática o manual y resumen del último registro.
- **Automática:** fotos → revisión → confirmación y guardado.
- **Manual:** creación rápida del día y registro de intercambios.
- **Historial y reportes:** consulta de registros guardados.

## Diálisis automática / Pacifica

- Toma de fotografías con cámara.
- Selección múltiple de fotos anteriores.
- Recuperación de fecha EXIF cuando está disponible.
- Fecha del archivo como respaldo.
- Hasta 10 imágenes por sesión.
- Fecha y hora de inicio/término.
- Drenaje inicial `DREN (0)`.
- Drenaje total `DREN TOT`.
- UF total y UF por ciclo.
- TP EST.
- Datos adicionales opcionales: concentración, peso, presión, orina y observaciones.
- Revisión obligatoria antes del guardado.

El reconocimiento automático de valores desde las fotografías se conectará a la pantalla de revisión y no guardará información sin confirmación del usuario.

## Desarrollo

```bash
npm install
npx expo start
```

## APK de prueba

```bash
eas build -p android --profile preview
```

Rama de trabajo: `feat/android-ui-auto-dialysis`
