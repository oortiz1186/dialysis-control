# Dialysis Control

Aplicación móvil de control de diálisis peritoneal desarrollada con Expo / React Native y SQLite local.

## Desarrollo

```bash
npm install
npx expo start
```

## Build Android de prueba

Después de traer los cambios de la rama ejecuta primero `npm install` para instalar `expo-image-picker` y actualizar el lockfile local. Después puedes generar el APK:

```bash
eas build -p android --profile preview
```

## Registro de diálisis automática

La app incluye una primera versión del registro para cicladora Pacifica:

- captura manual de resultados;
- toma de fotografías con la cámara;
- selección múltiple de fotos desde la galería;
- hasta 10 pantallas por sesión;
- almacenamiento local de fotografías asociadas al tratamiento;
- drenaje inicial `DREN (0)`;
- drenaje total `DREN TOT`;
- UF total;
- UF individual por ciclo;
- hora de inicio y término;
- `TP EST` conservado tal como aparece en la máquina;
- pantalla obligatoria de revisión antes de guardar.

El reconocimiento automático de valores desde las fotografías queda desacoplado del guardado: cuando se conecte el analizador, únicamente rellenará la pantalla de revisión. El usuario deberá confirmar o corregir los datos antes de persistirlos en SQLite.
