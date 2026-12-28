# Aplicación de Android

Abre https://todohidraulicos.vercel.app/panel a pantalla completa con Chrome (Trusted Web Activity). Los cambios de la página se ven sin instalar otro APK. Solo hace falta otro APK para cambiar el nombre, el icono, los permisos, los accesos directos o la tarjeta de la pantalla (`Tarjeta.java`). El panel manda los renglones de la tarjeta como un aviso con la marca `th-tarjeta`, que `Avisos.java` no muestra.

La llave de firma **no está en el repositorio**: la guarda el dueño. Con otra llave, el celular no deja actualizar la app instalada y hay que cambiar la huella en `todohidraulicos/.well-known/assetlinks.json`.

Para armar otro APK: suba `versionCode` en `app/build.gradle`, ponga en `firma.properties` la ruta (`archivo=`) y la clave (`clave=`) de la llave, y luego:

```bash
gradle testDebugUnitTest   # abre la app con un Chrome simulado: debe pasar antes de publicar
TH_FIRMA=/ruta/firma.properties gradle assembleRelease
cp app/build/outputs/apk/release/app-release.apk ../todohidraulicos/app/TODOHIDRAULICOS.apk
```

En cada publicación hay que subir la versión en `todohidraulicos/panel/index.html` y en `todohidraulicos/panel/version.json` (deben ser iguales). Eso es lo que dispara el aviso al equipo.
