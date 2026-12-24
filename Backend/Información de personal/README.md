# Información de personal

Proyecto independiente de Google Apps Script vinculado a la hoja de cálculo que actualmente se denomina **Directorios telefónicos**.

## Ubicación en el repositorio

`Backend/Información de personal/`

## Rama de trabajo

`feat/backend-informacion-personal`

## Incorporación del código

El código de este proyecto debe descargarse desde su propio Script ID mediante `clasp clone`. No se deben copiar los archivos `DirectoryService.js` ni `DirectoryScripts.html` del proyecto Gestor de intranet SUNARP: pertenecen a otro proyecto Apps Script y tienen dependencias propias.

Una vez incorporado el proyecto, esta carpeta contendrá su `.clasp.json`, `appsscript.json` y los archivos de código originales.

## Integración con el Gestor de intranet

Este proyecto también se expone como biblioteca Apps Script del Gestor de intranet mediante el Script ID registrado en `.clasp.json`.

La función pública de integración es:

```javascript
sincronizarEstructuraDesdeGlobalParameters(request)
```

El Gestor la invoca directamente después de confirmar un cambio en `MASTER_DATA.estructura_org`. El receptor ejecuta `sincronizarDataServidores()`, que abre el libro Directorios telefónicos por su ID y reconstruye las salidas a partir de sus tablas y catálogos disponibles, incluida la pestaña `estructura_org` mantenida mediante `IMPORTRANGE`. No calcula firmas ni espera o sondea el espejo.

La sincronización abre el libro por el ID configurado en `DATA_SERVIDORES_CONFIG.SPREADSHEET_ID`; no depende de `getActiveSpreadsheet()` al ejecutarse como biblioteca.

## Alcance de trabajo previsto

Preparar la publicación de datos para las páginas de cumpleaños y años de servicio del frontend de la intranet, manteniendo la hoja de personal como fuente original y generando las dos hojas de publicación acordadas:

- `data cumpleaños`
- `data años servicio`

Las modificaciones se desarrollarán en la rama `feat/backend-informacion-personal`.
