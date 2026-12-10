# Backend/Agente Sunarp

## Responsabilidad

Este proyecto aplica los valores de **config agentes** a un registro de **data agentes sunarp**. Abre explícitamente el archivo de datos mediante el ID configurado, por lo que no depende de una hoja activa en el proyecto que lo invoca. No administra formularios, vistas ni el CRUD del Gestor de contenidos.

## Funcionamiento

El proyecto que registra un agente debe:

1. Insertar la fila completa con los datos propios del agente en `data agentes sunarp`.
2. Invocar inmediatamente `aplicarConfiguracionAgenteSunarp(id)`, enviando el ID recién insertado.
3. La función lee la única fila de `config agentes` y completa los campos vacíos `template`, `section`, `group`, `subgroup`, `block`, `mode`, `type` y `target`.

La función procesa únicamente el ID recibido. No recorre todos los registros, no sobrescribe valores ya informados y no modifica los demás campos del agente.

La llamada debe efectuarse desde el proyecto emisor mediante la integración entre ambos proyectos. La función abre el archivo de datos por su ID explícito y no depende de getActiveSpreadsheet() del proyecto que la invoca. La inserción y el completado quedan dentro del mismo flujo de guardado del emisor; no existe una revisión cada minuto.

## Hojas utilizadas

- `data agentes sunarp`: destino de los registros y fuente de publicación CSV.
- `config agentes`: contiene una única fila con los valores comunes de publicación.
- `Agentes Sunarp`: hoja histórica. No participa en este flujo.

## Migración histórica

La transferencia de `sede_id` y `distrito_id` desde la antigua hoja `Agentes Sunarp` ya fue ejecutada. No se incluye una función para repetirla.

## Limpieza de disparadores anteriores

Después de publicar este código, ejecutar una sola vez:

```javascript
retirarDisparadoresAgentesSunarpObsoletos()
```

La función elimina los disparadores de edición y el temporizador de un minuto instalados por la versión anterior. No crea disparadores nuevos.

## Contrato de data agentes sunarp

El orden de las 20 columnas que valida este proyecto es:

```
id
template
section
group
subgroup
block
mode
type
sede_id
sede
nombre
departamento
provincia
distrito_id
distrito
direccion
referencia
url_destination
target
active
```

Los códigos territoriales se conservan como texto en la hoja de destino.
