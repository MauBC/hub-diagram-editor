# Guía de evolución del editor BPMN

El editor se ejecuta en Angular y conserva el BPMN como XML, incluidas sus coordenadas y conexiones BPMN DI. El navegador controla el lienzo y el historial. El catálogo local aporta los datos de las automatizaciones. La referencia persistida en el XML es `automation:automationRef`, con un ID de catálogo por figura.

## Dificultades observadas

| Dificultad | Cómo se resolvió | Qué comprobar al cambiarlo |
| --- | --- | --- |
| Edición y vista comparten un documento, pero solo edición puede mutarlo. | [ModelerSession](frontend/src/app/features/modeler/services/modeler-session.ts) crea un `NavigatedViewer` desde el BPMN actual y conserva el `Modeler` original fuera del lienzo visible. | Que cambiar de modo conserve los cambios pendientes, la selección útil y deshacer/rehacer. Probar también el desmontaje del editor. |
| Editar un atributo puede cambiar la geometría. | La primera asociación con `updateProperties()` redimensionaba etiquetas externas. [automation-associations.ts](frontend/src/app/features/modeler/automations/automation-associations.ts) usa `updateModdleProperties()` para el código. | Comparar XML y BPMN DI antes y después, especialmente nombres, IDs, etiquetas, dimensiones y puntos de conexión. |
| Una figura del lienzo puede representar un objeto o almacén de datos. | `canAssociate()` distingue actividades, eventos, compuertas y referencias de datos. Se comprueba el tipo BPMN en vez de asumir que todas las figuras son tareas. | Agregar un fixture del nuevo tipo y probar su asociación, exportación y selección en el visor. |
| La extensión propia puede tratarse de forma diferente en otro modelador. | El editor registra el mismo descriptor `moddleExtensions` en el modelador y el visor. El comparador verifica la persistencia local del atributo. | Bizagi Desktop requiere su propia prueba de importación, edición y reexportación. |
| Un archivo BPMN correcto puede ser caro de representar. | La importación valida el XML y prepara un candidato antes de sustituir el editor activo. Los límites actuales son básicos. | Medir tiempo de apertura, memoria y rendimiento de zoom o edición con diagramas grandes antes de añadir más recorridos del árbol. |

## Qué archivos cambiar

Las rutas de la tabla son relativas a `frontend/src/app/features/modeler/`, salvo las que empiezan por `tests/` o `tools/`.

| Quiero agregar | Punto de entrada real | Qué implementar |
| --- | --- | --- |
| Un botón o una herramienta de la paleta | `modeler.component.html`, `modeler.component.ts`, `models/palette.ts` | Agregar la acción y delegar su operación en `services/modeler-session.ts`. Las acciones que mutan el proceso pertenecen a modo edición. |
| Una operación sobre figuras y conexiones | `services/modeler-session.ts` | Exponer un método acotado que use operaciones de `modeling` y las reglas de bpmn-js. Evitar escribir directamente sobre `businessObject` o el DI porque el cambio necesita participar en el historial. |
| Una regla de negocio | `rules/mark-reviewed.ts` y `modeler.component.ts` | Usar la regla existente como ejemplo de selección y comando. Para varias reglas, separar evaluación, vista previa por ID y aplicación mediante el modelador. Probar cambios previstos y deshacer/rehacer. |
| Nuevos elementos que puedan asociarse | `automations/automation-associations.ts` | Extender `canAssociate()` y registrar las pruebas del tipo BPMN. Mantener la misma extensión en ambos modos. |
| Campos nuevos de la ficha | `automations/automation-catalog.ts` y `automations/automation-details.component.*` | Ampliar la interfaz `Automation`, el catálogo y el modal. Mantener los campos de detalle fuera del BPMN. |
| Búsqueda o catálogo desde una API | `automations/automation-catalog.ts` y configuración de proveedores Angular | Proveer otra implementación de `AUTOMATION_CATALOG` con `search(query)` y `getById(id)`. Ajustar búsqueda en `automations/automation-association.component.*` si necesita paginación o filtros. |
| Guardar y recuperar desde el portal | `services/diagram-file.ts`, `services/change-state.ts` y `modeler.component.ts` | Reutilizar `serializeBpmn()` y la apertura del modelo. Crear un adaptador de persistencia y actualizar el punto de guardado solo al confirmar una revisión en el servidor. |
| Validación de negocio o comparación de revisiones | `services/xml-validation.ts`, `services/diagram-inspection.ts`, `tools/compare_bpmn.py` | Separar la validación estructural, las reglas de negocio y la comparación semántica y gráfica. Mantener el XML como documento editable de referencia. |
| Pruebas de regresión | `tests/e2e/editor.spec.ts`, `tests/e2e/automation.spec.ts`, `tests/fixtures/` | Añadir escenarios sintéticos públicos de importación, operación y reexportación. Para comparar un cambio esperado usa el comparador y verifica también que el resto del diagrama no cambie. |

El motor gráfico, XML e historial se pueden usar mediante la API de importación/exportación y los servicios expuestos por bpmn-js. Encapsula el acceso a esos servicios, los eventos y los selectores de terceros en el adaptador. Esos detalles pueden cambiar con la versión de las dependencias. [Integración y extensión de bpmn-js](https://bpmn.io/toolkit/bpmn-js/walkthrough/)

## Integrar con Angular o React

### Angular existente

Si el portal ya usa una versión compatible de Angular, reutiliza `ModelerComponent` como componente de una ruta. El portal conserva su propio arranque. Sustituye el arranque independiente de `frontend/src/main.ts` por una ruta o un punto de integración del portal. Define entradas para XML, versión y permisos, y salidas para guardado, selección y cambios pendientes. Ajusta `frontend/src/styles.css` y el CSS del componente para que el editor se adapte al contenedor. Si varios portales van a consumirlo, extrae una biblioteca con una API pública pequeña y Angular como dependencia par. [Crear bibliotecas Angular](https://angular.dev/tools/libraries/creating-libraries)

### React existente

Si quieres conservar la interfaz, puedes empaquetarla con Angular Elements y consumirla como un Web Component desde React. Define propiedades para cargar el modelo y eventos para el guardado, y comprueba carga de fuentes, estilos, foco y desmontaje. Esta vía también carga Angular.

Si el portal necesita una interfaz nativa de React, conserva `ModelerSession`, el descriptor moddle, los comandos y la serialización. Reimplementa barra, inspector y modal con componentes React. Monta y destruye el editor en un efecto con referencias DOM, registra eventos una vez por instancia y migra las señales de Angular que controlan modo, selección y cambios pendientes. `ChangeState` necesita un adaptador o una separación de su lógica respecto de `signal()`. Prueba montajes repetidos y cambios de modo. [Angular Elements](https://angular.dev/guide/elements) · [Ciclo de vida con React](https://react.dev/reference/react/useEffect)

## Integrar con .NET, Python u otro backend

Es una ampliación futura. El editor ya funciona localmente y los scripts Python son herramientas de consola. Puedes usar el backend que tenga el portal. El frontend puede seguir siendo Angular o React en cada opción.

### Contrato HTTP de partida

| Operación | Propuesta |
| --- | --- |
| `GET /api/automations?query=...` | Devuelve códigos y fichas visibles para el usuario. En Angular lo consume el adaptador de `AUTOMATION_CATALOG`. |
| `GET /api/automations/{id}` | Devuelve la ficha completa para el modal. El adaptador trata el 404 como referencia sin ficha y distingue los errores de servicio. |
| `GET /api/models/{id}` | Devuelve BPMN XML y una versión, por ejemplo con `ETag`. El frontend lo importa en la sesión. |
| `PUT /api/models/{id}` | Recibe el XML exportado y la versión base con `If-Match`. El backend valida el documento, guarda la revisión y devuelve su nueva versión. |
| `POST /api/models/{id}/rules/preview` | Evalúa una regla contra una revisión y propone operaciones por ID para que el editor pueda mostrarlas y aplicarlas con historial. |

Añade en el portal un adaptador de catálogo y otro de persistencia. Los mismos contratos sirven si alojas el frontend en un origen estático o junto al backend. Para documentos compartidos, el servidor controla permisos por modelo, valida XML con límites, evita sobrescribir revisiones concurrentes y registra la autoría de cambios. El historial local de deshacer y rehacer no sustituye las revisiones persistidas. Si el servidor devuelve un BPMN completo modificado, reimportarlo reinicia el historial local. Un plan de operaciones aplicado con el modelador permite mantenerlo. [Precondiciones HTTP](https://www.rfc-editor.org/rfc/rfc9110.html#name-if-match)

- **.NET**. Usa controladores o Minimal APIs de ASP.NET Core si ya existen identidad, permisos y almacenamiento allí. Define DTO de catálogo y servicios de autorización, almacenamiento de BPMN y revisión. El frontend conserva su adaptador HTTP. [Minimal APIs](https://learn.microsoft.com/aspnet/core/fundamentals/minimal-apis/overview)
- **Python**. Usa FastAPI si el portal es Python o si las reglas de negocio se ejecutan allí. Usa modelos Pydantic para los metadatos y los planes de operaciones. Guarda el XML original y aplica el comparador a las revisiones. Los scripts de consola pueden aportar lógica al backend tras aislarla de la entrada/salida de archivos. [Request Body de FastAPI](https://fastapi.tiangolo.com/tutorial/body/)
- **Node.js, Java u otro stack**. Reutiliza el contrato de catálogo, XML y revisiones. Los identificadores de automatización y las referencias BPMN siguen siendo los mismos. Cambia la implementación del almacenamiento y la integración con la identidad del portal.

El orden recomendado es integrar primero el catálogo, después abrir y guardar BPMN con versiones y, por último, aplicar reglas del backend como operaciones del editor.
