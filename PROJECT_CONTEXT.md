# Contexto técnico de AutomationHub-TEST

La PoC evalúa si un portal empresarial puede ofrecer edición BPMN estándar e intercambiar documentos editables con Bizagi Modeler. El documento de referencia es XML BPMN 2.0 con su información BPMN DI. Bizagi conserva información adicional en sus archivos nativos `.bpm`.

## Arquitectura

| Responsabilidad | Ubicación |
| --- | --- |
| Interfaz Angular, paneles, operaciones de usuario | `frontend/src/app/features/modeler/modeler.component.*` |
| Ciclo de vida de bpmn-js, zoom y acciones nativas | `services/modeler-session.ts` |
| Lectura local, serialización y descargas | `services/diagram-file.ts` |
| Estadísticas del árbol semántico de bpmn-moddle | `services/diagram-inspection.ts` |
| Chequeos básicos del XML | `services/xml-validation.ts` |
| Cambios pendientes respecto a la revisión exportada | `services/change-state.ts` |
| Regla de demostración con historial | `rules/mark-reviewed.ts` |
| Asociación de una figura a un código de catálogo | `automations/automation-associations.ts` |
| Catálogo asíncrono y ficha de automatización | `automations/automation-catalog.ts` y `automations/automation-details.component.*` |
| ZIP/XPDL de solo lectura y comparación de BPMN | `tools/` |
| Casos de navegador y muestras sintéticas | `tests/` |

La aplicación usa Angular 21 con TypeScript 5.9 y el CLI local. El editor es bpmn-js Modeler 18 y el panel estándar de propiedades BPMN 5, con traducción de las etiquetas principales. Las versiones resueltas están en `package-lock.json`. [Compatibilidad de Angular](https://angular.dev/reference/versions) · [Integración de bpmn-js](https://bpmn.io/toolkit/bpmn-js/walkthrough/) · [Panel de propiedades](https://github.com/bpmn-io/bpmn-js-properties-panel)

La importación lee un `File` local, con límite de 16 MiB y soporte UTF-8 y UTF-16 con BOM. Un XML se inspecciona en memoria para comprobar el namespace, BPMN DI, los IDs y referencias seleccionadas. Si pasa, la sesión renderiza el candidato con `importXML` antes de reemplazar el documento activo. Las advertencias de bpmn-js quedan en el inspector. La interfaz admite un documento a la vez y muestra el diagrama inicial de cada archivo.

El árbol de bpmn-moddle y las reglas de edición de bpmn-js conservan el documento como modelo BPMN. La aplicación usa `saveXML` para exportar ese árbol y su DI, y `saveSVG` para la vista gráfica. El historial de cambios conserva la política de deshacer, rehacer y crear una nueva rama al editar tras deshacer. Cada lectura o edición de propiedades trabaja sobre los objetos del modelo activo y las modificaciones usan la API de modelado para participar en su historial.

En modo vista, la sesión carga el XML actual en un `NavigatedViewer` y conserva el `Modeler` con su historial para volver a editar. Las fichas se resuelven desde el catálogo por el ID de la extensión `automation:automationRef`. Los detalles de responsables, tecnología y documentación viven en el catálogo.

Las comprobaciones son locales y se concentran en referencias seleccionadas, IDs duplicados y presencia de estructura gráfica. El comportamiento del modelador y la conservación de extensiones dependen de la semántica BPMN admitida por bpmn-moddle. La comparación Python incluye los elementos desconocidos que existen en el XML antes y después. En el caso real se midió la conservación de IDs, tipos, nombres, referencias, coordenadas, dimensiones y puntos intermedios. [Especificación BPMN 2.0.2](https://www.omg.org/spec/BPMN/2.0.2/)

## Extensión de la PoC

Una regla futura puede recoger los objetos seleccionados o recorrer el árbol semántico con el patrón de `diagram-inspection.ts`, comprobar precondiciones de proceso y usar las APIs de `modeling` para modificar actividades o conexiones. Las reglas de negocio podrían organizarse junto a `mark-reviewed.ts`, con tests sintéticos de los cambios esperados.

Si más adelante se incorpora un backend autorizado para tratar los archivos, el contrato puede transportar BPMN XML junto con diagnósticos estructurados. El cliente puede aplicar cambios por ID mediante comandos del modelador o reimportar un XML validado con BPMN DI. Las opciones de Angular, React y backend están descritas en la [guía de evolución](GUIA_EVOLUCION.md).

## Privacidad y licencia

El servidor local entrega recursos compilados y el navegador lee los archivos mediante el selector o arrastre. La aplicación usa recursos locales, CSP y descargas con URLs temporales revocadas. Las entradas XML con DTD o entidades declaradas se rechazan. El XML importado se procesa como datos y sus nodos no se insertan en el DOM activo. Los documentos y artefactos privados se excluyen de Git y de los recursos del servidor web. [Licencia de bpmn-js](https://github.com/bpmn-io/bpmn-js/blob/develop/LICENSE)
